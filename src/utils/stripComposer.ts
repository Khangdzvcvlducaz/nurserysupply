import {
  BoothSettings,
  FilterId,
  FRAME_THEMES,
  FrameId,
} from '../types/booth';

// Exact 2x6" vertical strip (two side-by-side = 1200 x 1765 px => 10.2 x 15 cm print sheet)
export const STRIP_W = 600;
export const STRIP_H = 1765;
export const PRINT_W = 1200;
export const PRINT_H = 1765;

const SLOT_X = 46;
const SLOT_W = 508;
const SLOT_H = 304;
const SLOT_GAP = 20;
const SLOT_START_Y = 268;
const SLOT_RADIUS = 4;

export interface ComposeStripOptions {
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

interface PaperSliceSpec {
  src?: string;
  fallbackBg: string;
  titleColor: string;
  subtitleColor: string;
  taglineColor: string;
  dateColor: string;
  ruleColor: string;
  slotRimColor: string;
  placeholderBg: string;
  placeholderInk: string;
  cropX?: number;
  cropW?: number;
  topY?: number;
  topH?: number;
  midY?: number;
  midH?: number;
  botY?: number;
  botH?: number;
  topRenderH?: number;
  botRenderH?: number;
}

const PAPER_SLICES: Record<Exclude<FrameId, 'custom'>, PaperSliceSpec> = {
  'bordeaux-santa': {
    src: '/src/assets/images/frame_bordeaux_velvet_1796838459128.jpg',
    fallbackBg: '#5A1120',
    titleColor: '#F5E7CE',
    subtitleColor: '#D9B675',
    taglineColor: '#F2DFBC',
    dateColor: 'rgba(232, 206, 162, 0.72)',
    ruleColor: 'rgba(217, 182, 117, 0.45)',
    slotRimColor: 'rgba(238, 214, 174, 0.28)',
    placeholderBg: 'rgba(30, 5, 10, 0.42)',
    placeholderInk: 'rgba(242, 223, 188, 0.55)',
    cropX: 0.068,
    cropW: 0.864,
    topY: 0.154,
    topH: 0.128,
    midY: 0.34,
    midH: 0.32,
    botY: 0.722,
    botH: 0.126,
    topRenderH: 108,
    botRenderH: 108,
  },
  'parchment-sketch': {
    src: '/src/assets/images/frame_cream_letterpress_1796838458787.jpg',
    fallbackBg: '#F4ECE0',
    titleColor: '#761423',
    subtitleColor: '#8B5A4E',
    taglineColor: '#7C1727',
    dateColor: 'rgba(118, 20, 35, 0.62)',
    ruleColor: 'rgba(138, 32, 48, 0.28)',
    slotRimColor: 'rgba(92, 24, 34, 0.18)',
    placeholderBg: 'rgba(118, 20, 35, 0.06)',
    placeholderInk: 'rgba(118, 20, 35, 0.4)',
    cropX: 0.072,
    cropW: 0.856,
    topY: 0.065,
    topH: 0.145,
    midY: 0.28,
    midH: 0.42,
    botY: 0.79,
    botH: 0.145,
    topRenderH: 112,
    botRenderH: 112,
  },
  'frosted-cabin': {
    src: '/src/assets/images/frame_frosted_linen_1796838459578.jpg',
    fallbackBg: '#E6E2E3',
    titleColor: '#6E1322',
    subtitleColor: '#6F5056',
    taglineColor: '#7A192A',
    dateColor: 'rgba(110, 19, 34, 0.6)',
    ruleColor: 'rgba(110, 19, 34, 0.25)',
    slotRimColor: 'rgba(84, 24, 35, 0.18)',
    placeholderBg: 'rgba(110, 19, 34, 0.06)',
    placeholderInk: 'rgba(110, 19, 34, 0.42)',
    cropX: 0.055,
    cropW: 0.89,
    topY: 0.095,
    topH: 0.115,
    midY: 0.28,
    midH: 0.44,
    botY: 0.79,
    botH: 0.115,
    topRenderH: 98,
    botRenderH: 98,
  },
  'winter-blue': {
    src: '/src/assets/images/frame_midnight_snow_1796838461070.jpg',
    fallbackBg: '#4E7996',
    titleColor: '#FAF6EE',
    subtitleColor: '#F0DAA1',
    taglineColor: '#3C6480',
    dateColor: 'rgba(60, 100, 128, 0.75)',
    ruleColor: 'rgba(240, 218, 161, 0.42)',
    slotRimColor: 'rgba(255, 255, 255, 0.26)',
    placeholderBg: 'rgba(255, 255, 255, 0.14)',
    placeholderInk: 'rgba(255, 255, 255, 0.65)',
    cropX: 0.065,
    cropW: 0.87,
    topY: 0.115,
    topH: 0.13,
    midY: 0.29,
    midH: 0.39,
    botY: 0.755,
    botH: 0.115,
    topRenderH: 114,
    botRenderH: 122,
  },
  'classic-wine': {
    fallbackBg: '#430915',
    titleColor: '#F6E8D2',
    subtitleColor: '#DFBF86',
    taglineColor: '#F2DCB5',
    dateColor: 'rgba(236, 212, 172, 0.7)',
    ruleColor: 'rgba(223, 191, 134, 0.48)',
    slotRimColor: 'rgba(246, 232, 210, 0.3)',
    placeholderBg: 'rgba(24, 4, 9, 0.55)',
    placeholderInk: 'rgba(240, 215, 167, 0.55)',
  },
  'archival-cream': {
    fallbackBg: '#F9F6F0',
    titleColor: '#3A0A13',
    subtitleColor: '#7A434C',
    taglineColor: '#5C1020',
    dateColor: 'rgba(58, 10, 19, 0.55)',
    ruleColor: 'rgba(58, 10, 19, 0.24)',
    slotRimColor: 'rgba(58, 10, 19, 0.16)',
    placeholderBg: '#EFECE6',
    placeholderInk: 'rgba(58, 10, 19, 0.36)',
  },
};

const imageCache = new Map<string, HTMLImageElement>();

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  const cached = imageCache.get(src);
  if (cached && cached.complete && cached.naturalWidth > 0) {
    return Promise.resolve(cached);
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!src.startsWith('data:')) {
        imageCache.set(src, img);
      }
      resolve(img);
    };
    img.onerror = () => reject(new Error(`Failed to load image: ${src.slice(0, 64)}`));
    img.src = src;
  });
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

  const grainAmount = grainEnabled ? (filterId === 'silver-bw' ? 16 : 11) : 0;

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

async function drawArtisanPaperBase(
  ctx: CanvasRenderingContext2D,
  frameId: Exclude<FrameId, 'custom'>,
  spec: PaperSliceSpec
): Promise<void> {
  ctx.fillStyle = spec.fallbackBg;
  ctx.fillRect(0, 0, STRIP_W, STRIP_H);

  if (
    spec.src &&
    spec.cropX !== undefined &&
    spec.cropW !== undefined &&
    spec.topY !== undefined &&
    spec.topH !== undefined &&
    spec.midY !== undefined &&
    spec.midH !== undefined &&
    spec.botY !== undefined &&
    spec.botH !== undefined &&
    spec.topRenderH !== undefined &&
    spec.botRenderH !== undefined
  ) {
    try {
      const img = await loadImage(spec.src);
      const iw = img.naturalWidth;
      const ih = img.naturalHeight;

      const sx = iw * spec.cropX;
      const sw = iw * spec.cropW;

      const midSy = ih * spec.midY;
      const midSh = ih * spec.midH;
      const tileH = Math.round((midSh / sw) * STRIP_W);
      for (let y = 0; y < STRIP_H; y += Math.max(120, tileH - 8)) {
        ctx.drawImage(img, sx, midSy, sw, midSh, 0, y, STRIP_W, tileH);
      }

      ctx.drawImage(img, sx, ih * spec.topY, sw, ih * spec.topH, 0, 0, STRIP_W, spec.topRenderH);
      ctx.drawImage(
        img,
        sx,
        ih * spec.botY,
        sw,
        ih * spec.botH,
        0,
        STRIP_H - spec.botRenderH,
        STRIP_W,
        spec.botRenderH
      );
    } catch {
      // Fallback fill already applied
    }
  } else if (frameId === 'classic-wine') {
    // Rich cabernet poster gradient + double antique-brass border
    const grad = ctx.createLinearGradient(0, 0, 0, STRIP_H);
    grad.addColorStop(0, '#520B19');
    grad.addColorStop(0.5, '#3E0812');
    grad.addColorStop(1, '#2D050D');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, STRIP_W, STRIP_H);

    ctx.save();
    ctx.strokeStyle = 'rgba(223, 191, 134, 0.42)';
    ctx.lineWidth = 2;
    ctx.strokeRect(22, 22, STRIP_W - 44, STRIP_H - 44);
    ctx.lineWidth = 1;
    ctx.strokeRect(30, 30, STRIP_W - 60, STRIP_H - 60);
    ctx.restore();
    return;
  } else if (frameId === 'archival-cream') {
    // Monbooth "Doodle & Ink" inspired clean cream badge layout
    ctx.save();
    // Pill badge around header title
    roundedRectPath(ctx, 118, 92, 364, 72, 36);
    ctx.strokeStyle = '#3A0A13';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Small crisp minimalist stars near margins
    const drawTinyPlus = (x: number, y: number, s: number) => {
      ctx.beginPath();
      ctx.moveTo(x - s, y);
      ctx.lineTo(x + s, y);
      ctx.moveTo(x, y - s);
      ctx.lineTo(x, y + s);
      ctx.stroke();
    };
    ctx.lineWidth = 2;
    drawTinyPlus(72, 92, 8);
    drawTinyPlus(528, 152, 8);
    drawTinyPlus(32, 888, 6);
    drawTinyPlus(568, 1212, 6);
    ctx.restore();
    return;
  }

  ctx.save();
  ctx.strokeStyle = spec.ruleColor;
  ctx.lineWidth = 1.25;
  ctx.strokeRect(20, 20, STRIP_W - 40, STRIP_H - 40);
  ctx.restore();
}

function drawEditorialHeaderAndFooter(
  ctx: CanvasRenderingContext2D,
  frameId: Exclude<FrameId, 'custom'>,
  spec: PaperSliceSpec,
  settings: BoothSettings
): void {
  const theme = FRAME_THEMES.find((f) => f.id === frameId);
  const tagline = settings.useFrameDefaultTagline
    ? theme?.defaultTagline || settings.footerTagline
    : settings.footerTagline;

  const cleanTitle = settings.eventTitle.trim() || 'ĐÔNG KHÔNG EM?';
  const cleanSubtitle = settings.eventSubtitle.trim();

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (frameId === 'archival-cream') {
    ctx.fillStyle = spec.titleColor;
    ctx.font = 'italic 700 32px "Playfair Display", Georgia, serif';
    ctx.fillText(cleanTitle, STRIP_W / 2, 128, 320);

    if (cleanSubtitle) {
      ctx.fillStyle = spec.subtitleColor;
      ctx.font = '600 13px "JetBrains Mono", monospace';
      ctx.fillText(cleanSubtitle.toUpperCase(), STRIP_W / 2, 204, STRIP_W - 96);
    }

    ctx.fillStyle = spec.taglineColor;
    ctx.font = 'italic 600 24px "Playfair Display", Georgia, serif';
    ctx.fillText(tagline, STRIP_W / 2, STRIP_H - 118, STRIP_W - 96);

    if (settings.showDateStamp) {
      const dateText = new Date()
        .toLocaleDateString('en-US', {
          month: 'short',
          day: '2-digit',
          year: 'numeric',
        })
        .toUpperCase();
      ctx.fillStyle = spec.dateColor;
      ctx.font = '500 12px "JetBrains Mono", monospace';
      ctx.fillText(`NOIR & NOËL · ${dateText}`, STRIP_W / 2, STRIP_H - 72);
    }
    ctx.restore();
    return;
  }

  const titleY = frameId === 'classic-wine' ? 132 : 166;
  const subY = frameId === 'classic-wine' ? 186 : 214;

  ctx.fillStyle = spec.titleColor;
  ctx.font = '700 40px "Playfair Display", Georgia, serif';
  ctx.fillText(cleanTitle, STRIP_W / 2, titleY, STRIP_W - 92);

  if (cleanSubtitle) {
    ctx.fillStyle = spec.subtitleColor;
    ctx.font = '600 14px "Plus Jakarta Sans", sans-serif';
    const spaced = cleanSubtitle.toUpperCase().split('').join(' ');
    ctx.fillText(spaced, STRIP_W / 2, subY, STRIP_W - 96);
  }

  ctx.strokeStyle = spec.ruleColor;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(140, 240);
  ctx.lineTo(STRIP_W - 140, 240);
  ctx.stroke();

  const isSnowHill = frameId === 'winter-blue';
  const taglineY = isSnowHill
    ? STRIP_H - 64
    : frameId === 'classic-wine'
      ? STRIP_H - 120
      : STRIP_H - 156;
  const dateY = isSnowHill
    ? STRIP_H - 30
    : frameId === 'classic-wine'
      ? STRIP_H - 76
      : STRIP_H - 122;

  ctx.fillStyle = spec.taglineColor;
  ctx.font = 'italic 600 24px "Playfair Display", Georgia, serif';
  ctx.fillText(tagline, STRIP_W / 2, taglineY, STRIP_W - 96);

  if (settings.showDateStamp) {
    const dateText = new Date()
      .toLocaleDateString('en-US', {
        month: 'short',
        day: '2-digit',
        year: 'numeric',
      })
      .toUpperCase();
    ctx.fillStyle = spec.dateColor;
    ctx.font = '500 12px "JetBrains Mono", monospace';
    ctx.fillText(`NOIR & NOËL · ${dateText}`, STRIP_W / 2, dateY);
  }

  ctx.restore();
}

export async function composePhotoStrip(
  options: ComposeStripOptions
): Promise<ComposedOutput> {
  const {
    photos,
    filterId,
    frameId,
    grainEnabled,
    settings,
    showEmptyPlaceholders = false,
  } = options;

  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await Promise.race([
        document.fonts.ready,
        new Promise((r) => setTimeout(r, 300)),
      ]);
    } catch {
      // Ignore font readiness errors
    }
  }

  const stripCanvas = document.createElement('canvas');
  stripCanvas.width = STRIP_W;
  stripCanvas.height = STRIP_H;
  const ctx = stripCanvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable.');
  }

  const activeSpec =
    frameId === 'custom' ? PAPER_SLICES['bordeaux-santa'] : PAPER_SLICES[frameId];

  if (frameId === 'custom') {
    ctx.fillStyle = '#24070D';
    ctx.fillRect(0, 0, STRIP_W, STRIP_H);
  } else {
    await drawArtisanPaperBase(ctx, frameId, activeSpec);
  }

  const slotCanvas = document.createElement('canvas');
  slotCanvas.width = SLOT_W;
  slotCanvas.height = SLOT_H;
  const slotCtx = slotCanvas.getContext('2d');

  for (let i = 0; i < 4; i++) {
    const slotY = SLOT_START_Y + i * (SLOT_H + SLOT_GAP);
    const photoSrc = photos[i];

    ctx.save();
    roundedRectPath(ctx, SLOT_X, slotY, SLOT_W, SLOT_H, SLOT_RADIUS);

    if (photoSrc && slotCtx) {
      try {
        const img = await loadImage(photoSrc);
        const targetRatio = SLOT_W / SLOT_H;
        const imgRatio = img.width / img.height;
        let sx = 0;
        let sy = 0;
        let sw = img.width;
        let sh = img.height;

        if (imgRatio > targetRatio) {
          sw = img.height * targetRatio;
          sx = (img.width - sw) / 2;
        } else {
          sh = img.width / targetRatio;
          sy = (img.height - sh) / 2;
        }

        slotCtx.clearRect(0, 0, SLOT_W, SLOT_H);
        slotCtx.drawImage(img, sx, sy, sw, sh, 0, 0, SLOT_W, SLOT_H);
        applyVintageGrade(slotCtx, SLOT_W, SLOT_H, filterId, grainEnabled);

        ctx.clip();
        ctx.drawImage(slotCanvas, SLOT_X, slotY);
      } catch {
        ctx.fillStyle = activeSpec.placeholderBg;
        ctx.fill();
      }
    } else if (showEmptyPlaceholders) {
      // Clean Monbooth-style "+ 01" placeholder slot in live preview
      ctx.fillStyle = activeSpec.placeholderBg;
      ctx.fill();
      ctx.strokeStyle = activeSpec.slotRimColor;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = activeSpec.placeholderInk;
      ctx.strokeStyle = activeSpec.placeholderInk;
      const cx = SLOT_X + SLOT_W / 2;
      const cy = slotY + SLOT_H / 2 - 12;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - 14, cy);
      ctx.lineTo(cx + 14, cy);
      ctx.moveTo(cx, cy - 14);
      ctx.lineTo(cx, cy + 14);
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '600 18px "JetBrains Mono", monospace';
      ctx.fillText(`0${i + 1}`, cx, cy + 34);
    } else {
      ctx.fillStyle = '#2B0C14';
      ctx.fill();
    }

    ctx.restore();

    if (photoSrc) {
      ctx.save();
      roundedRectPath(ctx, SLOT_X, slotY, SLOT_W, SLOT_H, SLOT_RADIUS);
      ctx.strokeStyle = activeSpec.slotRimColor;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }
  }

  if (frameId === 'custom' && settings.customFrameDataUrl) {
    try {
      const overlayImg = await loadImage(settings.customFrameDataUrl);
      ctx.drawImage(overlayImg, 0, 0, STRIP_W, STRIP_H);
    } catch {
      drawEditorialHeaderAndFooter(ctx, 'bordeaux-santa', activeSpec, settings);
    }
  } else if (frameId !== 'custom') {
    drawEditorialHeaderAndFooter(ctx, frameId, activeSpec, settings);
  }

  const stripDataUrl = stripCanvas.toDataURL('image/jpeg', 0.92);

  const printCanvas = document.createElement('canvas');
  printCanvas.width = PRINT_W;
  printCanvas.height = PRINT_H;
  const pCtx = printCanvas.getContext('2d');
  if (!pCtx) {
    return { stripDataUrl, printSheetDataUrl: stripDataUrl };
  }

  pCtx.fillStyle = '#FFFFFF';
  pCtx.fillRect(0, 0, PRINT_W, PRINT_H);
  pCtx.drawImage(stripCanvas, 0, 0, STRIP_W, STRIP_H);
  pCtx.drawImage(stripCanvas, STRIP_W, 0, STRIP_W, STRIP_H);

  pCtx.save();
  pCtx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  pCtx.lineWidth = 1.5;
  pCtx.setLineDash([8, 10]);
  pCtx.beginPath();
  pCtx.moveTo(STRIP_W, 0);
  pCtx.lineTo(STRIP_W, PRINT_H);
  pCtx.stroke();
  pCtx.restore();

  const printSheetDataUrl = printCanvas.toDataURL('image/jpeg', 0.92);

  return { stripDataUrl, printSheetDataUrl };
}
