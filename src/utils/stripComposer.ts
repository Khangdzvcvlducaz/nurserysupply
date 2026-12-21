import type { BoothSettings, FilterId, FrameId } from '../types/booth';
import {
  CUSTOM_SLOTS,
  FRAME_TEMPLATES,
  SHEET_HEIGHT,
  SHEET_WIDTH,
  SINGLE_STRIP_WIDTH,
  type PhotoSlot,
} from './frameTemplates';

const STRIP_W = 600;
const STRIP_H = 1765;
const PRINT_W = 1200;
const EXPORT_SCALE = 2;
// Budget for the base64 images together, with room for JSON fields under Vercel's 4.5 MB request limit.
const QR_STRIP_BUDGET = 1_400_000;
const QR_SHEET_BUDGET = 2_850_000;

type BuiltInFrameId = Exclude<FrameId, 'custom'>;

interface ComposeStripOptions {
  photos: (string | null)[];
  filterId: FilterId;
  frameId: FrameId;
  grainEnabled: boolean;
  settings: BoothSettings;
  showEmptyPlaceholders?: boolean;
}

export interface ComposedOutput {
  stripDataUrl: string;
  printSheetDataUrl: string;
}

interface PreparedSlot extends PhotoSlot {
  mask: HTMLCanvasElement;
}

const imageCache = new Map<string, Promise<HTMLImageElement>>();
const maskCache = new Map<string, Promise<PreparedSlot[]>>();
let placeholderReference: Promise<HTMLCanvasElement> | undefined;

function createCanvas(width: number, height: number, readPixels = false) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: readPixels });
  if (!ctx) throw new Error('Không mở được bộ ghép ảnh.');
  return { canvas, ctx };
}

function loadImage(src: string): Promise<HTMLImageElement> {
  const cached = imageCache.get(src);
  if (cached) return cached;

  const pending = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Không tải được ảnh.'));
    img.src = src;
  });
  if (!src.startsWith('data:') && !src.startsWith('blob:')) {
    imageCache.set(src, pending);
    void pending.catch(() => imageCache.delete(src));
  }
  return pending;
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v;
}

function applyVintageGrade(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  filterId: FilterId,
  grainEnabled: boolean
): void {
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  let seed = 13379;
  const nextNoise = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return ((seed & 0xffff) / 0xffff - 0.5) * 2;
  };

  const grainAmount = grainEnabled ? (filterId === 'silver-bw' ? 8 : 6) : 0;

  for (let i = 0; i < d.length; i += 4) {
    let r = d[i];
    let g = d[i + 1];
    let b = d[i + 2];

    if (filterId === 'mulled-wine') {
      r = (r - 128) * 1.1 + 132;
      g = (g - 128) * 1.03 + 123;
      b = (b - 128) * 1.0 + 117;
      const lum = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
      const shadowWeight = Math.max(0, 1 - lum * 1.65);
      r += shadowWeight * 25 + 7;
      g += shadowWeight * 3;
      b += shadowWeight * 9 - 6;
    } else if (filterId === 'kodak-gold') {
      r = (r - 128) * 1.08 + 136;
      g = (g - 128) * 1.05 + 130;
      b = (b - 128) * 0.95 + 113;
      const sr = r * 0.9 + g * 0.12 + b * 0.02;
      const sg = r * 0.06 + g * 0.9 + b * 0.05;
      const sb = r * 0.03 + g * 0.08 + b * 0.82;
      r = sr;
      g = sg;
      b = sb;
    } else if (filterId === 'noel-fade') {
      const lum = r * 0.299 + g * 0.587 + b * 0.114;
      r = lum * 0.22 + r * 0.78;
      g = lum * 0.22 + g * 0.78;
      b = lum * 0.22 + b * 0.78;
      r = r * 0.86 + 28;
      g = g * 0.85 + 24;
      b = b * 0.86 + 25;
    } else if (filterId === 'silver-bw') {
      let lum = r * 0.31 + g * 0.57 + b * 0.12;
      lum = (lum - 128) * 1.2 + 130;
      r = lum + 6;
      g = lum + 2;
      b = lum - 5;
    } else {
      r = (r - 128) * 1.03 + 129;
      g = (g - 128) * 1.03 + 128;
      b = (b - 128) * 1.02 + 127;
    }

    if (grainAmount > 0) {
      const n = nextNoise() * grainAmount;
      r += n;
      g += n;
      b += n;
    }

    d[i] = clampByte(r);
    d[i + 1] = clampByte(g);
    d[i + 2] = clampByte(b);
  }

  ctx.putImageData(imgData, 0, 0);

  const vig = ctx.createRadialGradient(
    w / 2,
    h / 2,
    Math.min(w, h) * 0.36,
    w / 2,
    h / 2,
    Math.max(w, h) * 0.74
  );
  const vigAlpha = filterId === 'natural' ? 0.1 : 0.26;
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, `rgba(22, 5, 9, ${vigAlpha})`);
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);
}

function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function getPlaceholderReference(): Promise<HTMLCanvasElement> {
  if (!placeholderReference) {
    const template = FRAME_TEMPLATES['winter-blue'];
    placeholderReference = loadImage(template.src).then((image) => {
      const [first, second] = template.left;
      const { canvas, ctx } = createCanvas(first.width, first.height);
      // The upper half of the second window and lower half of the first are free of stickers.
      const split = Math.floor(first.height / 2);
      ctx.drawImage(image, second.x, second.y, second.width, split, 0, 0, first.width, split);
      ctx.drawImage(image, first.x, first.y + split, first.width, first.height - split,
        0, split, first.width, first.height - split);
      return canvas;
    });
    void placeholderReference.catch(() => { placeholderReference = undefined; });
  }
  return placeholderReference;
}

function colorDistance(first: Uint8ClampedArray, firstIndex: number, second: Uint8ClampedArray, secondIndex: number) {
  return Math.max(
    Math.abs(first[firstIndex] - second[secondIndex]),
    Math.abs(first[firstIndex + 1] - second[secondIndex + 1]),
    Math.abs(first[firstIndex + 2] - second[secondIndex + 2]),
  );
}

function fillPlaceholderFringes(mask: ImageData, original: Uint8ClampedArray) {
  const { width, height, data } = mask;
  const base = data.slice();
  const rowOffset = width * 4;

  for (let y = 2; y < height - 2; y++) {
    for (let x = 2; x < width - 2; x++) {
      const i = y * rowOffset + x * 4;
      if (base[i + 3] === 255) continue;

      const red = original[i];
      const green = original[i + 1];
      const blue = original[i + 2];
      const sky = green >= 224 && blue >= 236 && red <= green + 5;
      const hills = green >= 155 && red >= 120 && red + 6 <= green && blue + 8 <= green;
      if (!sky && !hills) continue;

      // Close thin seams in the sky and hills while retaining larger decoration shapes.
      const betweenRows = base[i + 3 - 2 * rowOffset] >= 240 && base[i + 3 + 2 * rowOffset] >= 240;
      const betweenColumns = base[i + 3 - 8] >= 240 && base[i + 3 + 8] >= 240;
      if (betweenRows || betweenColumns) data[i + 3] = 255;
    }
  }
}

function createSlotMask(image: HTMLImageElement, reference: HTMLCanvasElement, slot: PhotoSlot): PreparedSlot {
  const { x, y, width, height, radius } = slot;
  const { canvas: mask, ctx } = createCanvas(width, height, true);
  ctx.drawImage(image, x, y, width, height, 0, 0, width, height);
  const original = ctx.getImageData(0, 0, width, height).data;
  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(reference, 0, 0, width, height);
  const expected = ctx.getImageData(0, 0, width, height).data;
  const pixels = ctx.createImageData(width, height);

  // Match the repeated Canva placeholder, leaving the decorations in front of each photo.
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      const cornerX = Math.max(radius - col - 0.5, col + 0.5 - (width - radius), 0);
      const cornerY = Math.max(radius - row - 0.5, row + 0.5 - (height - radius), 0);
      if (cornerX * cornerX + cornerY * cornerY > radius * radius) continue;

      const index = (row * width + col) * 4;
      let difference = colorDistance(original, index, expected, index);
      if (difference > 12) {
        // Resizing the same placeholder between templates can shift cloud and hill edges.
        for (let offsetY = Math.max(0, row - 2); offsetY <= Math.min(height - 1, row + 2) && difference > 12; offsetY++) {
          for (let offsetX = Math.max(0, col - 2); offsetX <= Math.min(width - 1, col + 2) && difference > 12; offsetX++) {
            difference = Math.min(difference, colorDistance(original, index, expected, (offsetY * width + offsetX) * 4));
          }
        }
      }
      pixels.data[index + 3] = difference <= 12 ? 255 : Math.round(255 * Math.max(0, (25 - difference) / 13));
    }
  }
  fillPlaceholderFringes(pixels, original);
  ctx.putImageData(pixels, 0, 0);
  return { ...slot, mask };
}

function getPreparedSlots(frameId: BuiltInFrameId, side: 'left' | 'right', artwork: HTMLImageElement) {
  const key = `${frameId}/${side}`;
  const cached = maskCache.get(key);
  if (cached) return cached;

  const pending = getPlaceholderReference().then((reference) =>
    FRAME_TEMPLATES[frameId][side].map((slot) => createSlotMask(artwork, reference, slot))
  );
  maskCache.set(key, pending);
  void pending.catch(() => maskCache.delete(key));
  return pending;
}

function drawCover(ctx: CanvasRenderingContext2D, photo: HTMLImageElement, width: number, height: number) {
  const scale = Math.max(width / photo.naturalWidth, height / photo.naturalHeight);
  const drawWidth = photo.naturalWidth * scale;
  const drawHeight = photo.naturalHeight * scale;
  ctx.drawImage(photo, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight);
}

function drawSlot(
  target: CanvasRenderingContext2D,
  buffer: ReturnType<typeof createCanvas>,
  slot: PhotoSlot & { mask?: HTMLCanvasElement },
  photo: HTMLImageElement | null | undefined,
  index: number,
  options: ComposeStripOptions,
  resolution: number,
) {
  const { x, y, width, height, radius, mask } = slot;
  const { canvas, ctx } = buffer;
  // Resizing the shared buffer also resets its drawing state between slots.
  canvas.width = width * resolution;
  canvas.height = height * resolution;
  ctx.imageSmoothingQuality = 'high';

  if (photo) {
    drawCover(ctx, photo, canvas.width, canvas.height);
    applyVintageGrade(ctx, canvas.width, canvas.height, options.filterId, options.grainEnabled);
  } else {
    ctx.scale(resolution, resolution);
    ctx.fillStyle = '#29191d';
    ctx.fillRect(0, 0, width, height);
    if (options.showEmptyPlaceholders) {
      ctx.fillStyle = '#f6e9d7';
      ctx.font = '600 22px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`+ ${index + 1}`, width / 2, height / 2);
    }
    ctx.resetTransform();
  }

  if (mask) {
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(mask, 0, 0, canvas.width, canvas.height);
    target.drawImage(canvas, x, y, width, height);
  } else {
    target.save();
    roundedRectPath(target, x, y, width, height, radius);
    target.clip();
    target.drawImage(canvas, x, y, width, height);
    target.restore();
  }
}

export function getPreviewPhotoSlots(frameId: FrameId) {
  const slots = frameId === 'custom' ? CUSTOM_SLOTS : FRAME_TEMPLATES[frameId].left;
  const sourceHeight = frameId === 'custom' ? STRIP_H : SHEET_HEIGHT;
  return slots.map(({ x, y, width, height }) => ({
    left: `${100 * x / SINGLE_STRIP_WIDTH}%`,
    top: `${100 * y / sourceHeight}%`,
    width: `${100 * width / SINGLE_STRIP_WIDTH}%`,
    height: `${100 * height / sourceHeight}%`,
  }));
}

export async function composeStripPreview(options: ComposeStripOptions): Promise<string> {
  return (await renderFrames(options, false, 1)).stripDataUrl;
}

export async function composeBoothPreview(options: ComposeStripOptions): Promise<ComposedOutput> {
  return renderFrames(options, true, 1);
}

export async function composePhotoStrip(options: ComposeStripOptions, destination: 'download' | 'qr' = 'download'): Promise<ComposedOutput> {
  return renderFrames(options, true, EXPORT_SCALE, destination === 'qr');
}

function releaseCanvas(canvas: HTMLCanvasElement) {
  canvas.width = 0;
  canvas.height = 0;
}

function encodeJpeg(canvas: HTMLCanvasElement, quality: number, maxLength = Infinity) {
  const initial = canvas.toDataURL('image/jpeg', quality);
  if (initial.length <= maxLength) return initial;

  for (const reducedQuality of [0.94, 0.91, 0.88, 0.84, 0.78, 0.68, 0.54, 0.4, 0.25, 0.12]) {
    if (reducedQuality >= quality) continue;
    const compact = canvas.toDataURL('image/jpeg', reducedQuality);
    if (compact.length <= maxLength) return compact;
  }
  throw new Error('Ảnh quá lớn để tạo mã QR.');
}

async function renderFrames(options: ComposeStripOptions, includePrint: boolean, resolution: number, forQr = false): Promise<ComposedOutput> {
  const photos = await Promise.all(options.photos.slice(0, 4).map((src) =>
    src ? loadImage(src).catch(() => null) : null
  ));
  const buffer = createCanvas(1, 1, true);
  const strip = createCanvas(STRIP_W * resolution, STRIP_H * resolution);
  const quality = resolution === 1 ? 0.96 : 0.97;
  const stripBudget = forQr ? QR_STRIP_BUDGET : Infinity;
  const printBudget = forQr ? QR_SHEET_BUDGET : Infinity;
  strip.ctx.imageSmoothingQuality = 'high';

  if (options.frameId === 'custom' && options.settings.customFrameDataUrl) {
    const overlay = await loadImage(options.settings.customFrameDataUrl).catch(() => null);
    if (overlay) {
      strip.ctx.scale(resolution, resolution);
      strip.ctx.fillStyle = '#24070d';
      strip.ctx.fillRect(0, 0, STRIP_W, STRIP_H);
      CUSTOM_SLOTS.forEach((slot, index) => drawSlot(strip.ctx, buffer, slot, photos[index], index, options, resolution));
      strip.ctx.drawImage(overlay, 0, 0, STRIP_W, STRIP_H);
      const stripDataUrl = encodeJpeg(strip.canvas, quality, stripBudget);
      releaseCanvas(buffer.canvas);
      if (!includePrint) {
        releaseCanvas(strip.canvas);
        return { stripDataUrl, printSheetDataUrl: '' };
      }

      const print = createCanvas(PRINT_W * resolution, STRIP_H * resolution);
      print.ctx.drawImage(strip.canvas, 0, 0);
      print.ctx.drawImage(strip.canvas, STRIP_W * resolution, 0);
      print.ctx.scale(resolution, resolution);
      print.ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      print.ctx.lineWidth = 1.5;
      print.ctx.setLineDash([8, 10]);
      print.ctx.beginPath();
      print.ctx.moveTo(STRIP_W, 0);
      print.ctx.lineTo(STRIP_W, STRIP_H);
      print.ctx.stroke();
      const printSheetDataUrl = encodeJpeg(print.canvas, quality, printBudget);
      releaseCanvas(strip.canvas);
      releaseCanvas(print.canvas);
      return { stripDataUrl, printSheetDataUrl };
    }
  }

  const frameId = options.frameId === 'custom' ? 'bordeaux-santa' : options.frameId;
  const artwork = await loadImage(FRAME_TEMPLATES[frameId].src);
  const sourceWidth = includePrint ? SHEET_WIDTH : SINGLE_STRIP_WIDTH;
  const sheet = createCanvas(sourceWidth * resolution, SHEET_HEIGHT * resolution);
  sheet.ctx.scale(resolution, resolution);
  sheet.ctx.imageSmoothingQuality = 'high';
  sheet.ctx.drawImage(artwork, 0, 0);
  const leftSlots = await getPreparedSlots(frameId, 'left', artwork);
  leftSlots.forEach((slot, index) => drawSlot(sheet.ctx, buffer, slot, photos[index], index, options, resolution));
  strip.ctx.drawImage(sheet.canvas, 0, 0, SINGLE_STRIP_WIDTH * resolution, sheet.canvas.height,
    0, 0, strip.canvas.width, strip.canvas.height);
  const stripDataUrl = encodeJpeg(strip.canvas, quality, stripBudget);
  releaseCanvas(strip.canvas);
  if (!includePrint) {
    releaseCanvas(buffer.canvas);
    releaseCanvas(sheet.canvas);
    return { stripDataUrl, printSheetDataUrl: '' };
  }

  const rightSlots = await getPreparedSlots(frameId, 'right', artwork);
  rightSlots.forEach((slot, index) => drawSlot(sheet.ctx, buffer, slot, photos[index], index, options, resolution));
  releaseCanvas(buffer.canvas);
  const print = createCanvas(PRINT_W * resolution, STRIP_H * resolution);
  print.ctx.imageSmoothingQuality = 'high';
  print.ctx.drawImage(sheet.canvas, 0, 0, print.canvas.width, print.canvas.height);
  releaseCanvas(sheet.canvas);
  const printSheetDataUrl = encodeJpeg(print.canvas, quality, printBudget);
  releaseCanvas(print.canvas);
  return { stripDataUrl, printSheetDataUrl };
}
