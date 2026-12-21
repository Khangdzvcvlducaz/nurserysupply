import { ArrowRight, Camera, ImagePlus, Layers } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import {
  BoothSettings,
  DEFAULT_BOOTH_SETTINGS,
  FRAME_THEMES,
  FrameId,
  SAMPLE_BOOTH_IMAGES,
} from '../types/booth';
import { playCoinClink } from '../utils/sound';
import { composePhotoStrip } from '../utils/stripComposer';

interface WelcomeScreenProps {
  settings: BoothSettings;
  onStartBooth: () => void;
  onStartDemo: (frameId?: FrameId) => void;
  onImportPhotos: (files: FileList) => void;
  onSelectDefaultFrame: (frameId: FrameId) => void;
}

export function WelcomeScreen({
  settings,
  onStartBooth,
  onStartDemo,
  onImportPhotos,
  onSelectDefaultFrame,
}: WelcomeScreenProps) {
  const [stripMap, setStripMap] = useState<Partial<Record<FrameId, string>>>({});
  const [previewFrameId, setPreviewFrameId] = useState<FrameId>(
    settings.defaultFrameId
  );
  const [entering, setEntering] = useState(false);

  useEffect(() => {
    setPreviewFrameId(settings.defaultFrameId);
  }, [settings.defaultFrameId]);

  // Prepare the sample strips for the preview window and frame gallery.
  useEffect(() => {
    let cancelled = false;
    Promise.all(
      FRAME_THEMES.map(async (theme) => {
        try {
          const out = await composePhotoStrip({
            photos: SAMPLE_BOOTH_IMAGES,
            filterId: settings.defaultFilterId,
            frameId: theme.id,
            grainEnabled: settings.grainEnabled,
            settings,
          });
          return [theme.id, out.stripDataUrl] as const;
        } catch {
          return [theme.id, ''] as const;
        }
      })
    ).then((entries) => {
      if (cancelled) return;
      const next: Partial<Record<FrameId, string>> = {};
      for (const [id, url] of entries) {
        if (url) next[id] = url;
      }
      setStripMap(next);
    });

    return () => {
      cancelled = true;
    };
  }, [settings]);

  const activeFrame = FRAME_THEMES.find((frame) => frame.id === previewFrameId) ?? FRAME_THEMES[0];
  const activeStripUrl = stripMap[activeFrame.id] || stripMap['bordeaux-santa'] || '';

  const handleEnterBooth = () => {
    if (entering) return;
    setEntering(true);
    playCoinClink(settings.soundEnabled);
    window.setTimeout(() => {
      onStartBooth();
    }, 650);
  };

  return (
    <div lang="vi" className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 flex-col items-center px-4 pt-2 pb-12 sm:px-6 lg:px-8">
      {/* 1. Centered Sketch-Zine Hero Intro (Monbooth rhythm) */}
      <div className="mb-6 text-center">
        <p className="font-mono text-sm font-medium tracking-[0.18em] text-[#7D182B] uppercase">
          Mùa Giáng sinh · {settings.eventSubtitle || DEFAULT_BOOTH_SETTINGS.eventSubtitle}
        </p>
        <h1
          className="mt-1.5 text-4xl font-extrabold tracking-tight text-[#4A0916] sm:text-5xl"
          style={{ fontFamily: 'var(--font-display)', textWrap: 'balance' }}
        >
          {settings.eventTitle || 'ĐÔNG KHÔNG EM?'}
        </h1>
        <p className="mx-auto mt-2 max-w-lg text-base leading-relaxed text-[#6E444C]">
          Kéo rèm, tạo dáng 4 kiểu rồi quét mã lấy ảnh. Lỡ nhắm mắt thì cứ bảo đang diễn sâu.
        </p>
      </div>

      {/* 2. Centerpiece: Hand-Sketched Red-Wine Photobooth Machine */}
      <div className="zine-shadow w-full max-w-[820px] overflow-hidden rounded-2xl border-[2.5px] border-[#4A0916] bg-[#FCF8F2]">
        {/* Top Booth Marquee Strip */}
        <div className="flex items-center justify-between gap-3 border-b-[2.5px] border-[#4A0916] bg-[#6D1123] px-4 py-2.5 text-[#FAF5EE] sm:px-6">
          <div className="flex shrink-0 items-center gap-2 font-mono text-sm font-semibold tracking-wider uppercase sm:text-base">
            {/* Minimal hand-drawn 4-point Christmas star */}
            <svg
              aria-hidden="true"
              viewBox="0 0 20 20"
              className="h-4 w-4 fill-[#F2D398]"
            >
              <path d="M10 1 L12 8 L19 10 L12 12 L10 19 L8 12 L1 10 L8 8 Z" />
            </svg>
            <span>Phô tô bút</span>
          </div>

          <div className="text-right font-mono">
            <p className="text-base font-bold text-[#F2D398] sm:text-lg">Một bãi - 80k</p>
            <p className="mt-0.5 text-sm leading-snug">Gồm 2 khung, mỗi khung 4 tấm</p>
          </div>
        </div>

        {/* Cabinet Two-Bay Body */}
        <div className="grid grid-cols-1 sm:grid-cols-12">
          {/* Left Bay: Red-Wine Curtain Entryway */}
          <div className="relative flex min-h-[310px] flex-col border-b-[2.5px] border-[#4A0916] bg-[#F3E9DD] p-4 sm:col-span-7 sm:min-h-[370px] sm:border-r-[2.5px] sm:border-b-0 sm:p-5">
            <div className="relative flex flex-1 overflow-hidden rounded-xl border-[2.5px] border-[#4A0916] bg-[#24060C]">
              {/* Inside Booth Preview revealed as curtain opens */}
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#2E0811] p-6 text-center text-[#FAF5EE]">
                <div className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#F2D398] bg-[#6D1123]">
                  <Camera className="h-6 w-6" />
                </div>
                <p
                  className="mt-3 text-xl font-bold"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Tới lượt mình rồi!
                </p>
                <p className="mt-1 font-mono text-sm tracking-widest text-[#F2D398] uppercase">
                  Máy ảnh đang tỉnh ngủ…
                </p>
              </div>

              {/* Sketched Curtain Rod */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-0 right-0 left-0 z-20 flex h-4 items-center justify-around border-b-2 border-[#4A0916] bg-[#E8C889] px-3"
              >
                {Array.from({ length: 7 }).map((_, i) => (
                  <span
                    key={i}
                    className="h-3 w-1.5 rounded-full border border-[#4A0916] bg-[#FCF8F2]"
                  />
                ))}
              </div>

              {/* Parting Red-Wine Sketch Curtain */}
              <motion.button
                type="button"
                onClick={handleEnterBooth}
                animate={entering ? { x: '-80%', scaleX: 0.7 } : { x: 0, scaleX: 1 }}
                transition={{ duration: 0.56, ease: [0.22, 1, 0.36, 1] }}
                className="sketch-curtain group absolute inset-0 top-3.5 z-10 flex cursor-pointer flex-col items-center justify-center border-r-[2.5px] border-[#4A0916] focus-visible:outline-none"
                style={{ transformOrigin: 'left center' }}
              >
                {/* Taped Paper Sign on the Curtain ("enter →") */}
                <div className="zine-shadow-sm relative -rotate-[1.5deg] rounded-lg border-2 border-[#4A0916] bg-[#FAF6F0] px-6 py-3.5 text-center text-[#4A0916] transition-transform duration-150 group-hover:rotate-0 group-hover:scale-[1.03] group-active:scale-[0.97]">
                  {/* Little tape strip at top */}
                  <span
                    aria-hidden="true"
                    className="absolute -top-2.5 left-1/2 h-4 w-12 -translate-x-1/2 rotate-[2deg] border border-[#4A0916]/25 bg-[#F2DFB8]/90"
                  />
                  <span className="block font-mono text-sm font-semibold tracking-[0.2em] text-[#7D182B] uppercase">
                    Chạm vào rèm
                  </span>
                  <span className="mt-0.5 inline-flex items-center gap-1.5 font-mono text-lg font-bold text-[#4A0916]">
                    <span>Vào tạo dáng</span>
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </div>
              </motion.button>
            </div>
          </div>

          {/* Right Bay: Sketch Hardware Panel (Featured Window + Coin Slot + Pickup Tray) */}
          <div className="flex flex-col justify-between gap-4 bg-[#FCF8F2] p-4 sm:col-span-5 sm:p-5">
            {/* Sample Strip Display Window */}
            <div className="flex flex-col items-center rounded-xl border-2 border-[#4A0916] bg-[#F5ECE0] p-3">
              <div className="mb-2 flex w-full items-center justify-between font-mono text-sm font-bold tracking-[0.14em] text-[#6D1123] uppercase">
                <span>Ảnh xem trước</span>
                <span>2×6&quot;</span>
              </div>

              <div className="relative py-1">
                {activeStripUrl ? (
                  <img
                    src={activeStripUrl}
                    alt="Dải ảnh mẫu bốn kiểu Giáng sinh"
                    referrerPolicy="no-referrer"
                    className="print-strip-shadow h-[178px] w-auto rounded-[2px] object-contain"
                  />
                ) : (
                  <div className="flex h-[178px] w-[62px] items-center justify-center rounded-[2px] border border-[#4A0916]/20 bg-[#FCF8F2] font-mono text-sm text-[#7D182B]">
                    ...
                  </div>
                )}
              </div>

              <p className="mt-1 text-center text-base font-bold text-[#4A0916]">{activeFrame.name}</p>
              <div className="mt-1 grid grid-cols-3 gap-1 min-[900px]:grid-cols-6 min-[900px]:gap-0" aria-label="Chọn khung ảnh mẫu" role="group">
                {FRAME_THEMES.map((theme) => {
                  const active = activeFrame.id === theme.id;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      onClick={() => {
                        setPreviewFrameId(theme.id);
                        onSelectDefaultFrame(theme.id);
                      }}
                      title={theme.name}
                      aria-label={`Chọn khung ${theme.name}`}
                      aria-pressed={active}
                      className="grid h-11 w-11 place-items-center rounded-full hover:bg-[#4A0916]/8 focus-visible:outline-2 focus-visible:outline-[#4A0916]"
                    >
                      <span
                        aria-hidden="true"
                        className={`h-7 w-7 rounded-full border-2 border-[#4A0916]/50 ${active ? 'ring-2 ring-[#7D182B] ring-offset-2' : ''}`}
                        style={{ backgroundColor: theme.previewBg }}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Interactive coin slot with a sound effect */}
            <div className="relative rounded-xl border-2 border-[#4A0916] bg-[#F5ECE0] p-3">
              <AnimatePresence>
                {entering && (
                  <motion.span
                    initial={{ opacity: 0, y: 6, scale: 0.75 }}
                    animate={{ opacity: 1, y: -22, scale: 1 }}
                    exit={{ opacity: 0 }}
                    className="pointer-events-none absolute -top-2 left-5 z-20 rounded-md border-2 border-[#4A0916] bg-[#FAF6F0] px-2 py-0.5 font-mono text-sm font-bold text-[#6D1123]"
                  >
                    Keng!
                  </motion.span>
                )}
              </AnimatePresence>

              <div className="flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-11 w-6 items-center justify-center rounded border-2 border-[#4A0916] bg-[#E8C889]">
                    <div className="h-6 w-1 rounded-full bg-[#4A0916]" />
                  </div>
                  <div className="text-left">
                    <span className="block font-mono text-sm font-bold tracking-[0.12em] text-[#4A0916] uppercase">
                      Thả xu
                    </span>
                    <span className="block font-mono text-sm text-[#7D182B]">
                      {entering ? 'Keng! Vào thôi!' : 'Xu ảo, ảnh thật'}
                    </span>
                  </div>
                </div>

                <motion.button
                  type="button"
                  aria-label="Thả xu để vào chụp"
                  onClick={handleEnterBooth}
                  animate={
                    entering
                      ? { x: -58, scale: 0.35, opacity: 0, rotate: 90 }
                      : { x: 0, scale: 1, opacity: 1, rotate: 0 }
                  }
                  transition={{ duration: 0.3, ease: 'easeIn' }}
                  whileHover={{ scale: 1.07, rotate: -6 }}
                  whileTap={{ scale: 0.94 }}
                  className="zine-shadow-sm flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-full border-2 border-[#4A0916] bg-[#F2D398] font-mono text-[#4A0916] focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                  <span className="text-base leading-none font-bold">80k</span>
                  <span className="text-[11px] font-bold tracking-wider uppercase">
                    XU ẢO
                  </span>
                </motion.button>
              </div>
            </div>

            {/* Photo Pickup Slot Graphic */}
            <div className="flex items-center justify-between rounded-lg border-2 border-[#4A0916] bg-[#EFE3D4] px-3 py-2">
              <span className="font-mono text-sm font-bold tracking-[0.16em] text-[#6D1123] uppercase">
                Khe nhận ảnh
              </span>
              <span className="h-2.5 w-24 rounded-full border border-[#4A0916] bg-[#3B0812]" />
            </div>
          </div>
        </div>
      </div>

      {/* 3. Monbooth-Style 3-Card Mode Picker Row */}
      <div className="mt-7 grid w-full max-w-[820px] grid-cols-1 gap-4 sm:grid-cols-3">
        <button
          type="button"
          onClick={handleEnterBooth}
          className="zine-shadow-sm group flex flex-col justify-between rounded-xl border-2 border-[#4A0916] bg-[#6D1123] p-4 text-left text-[#FAF5EE] transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0"
        >
          <div>
            <div className="flex items-center justify-between">
              <Camera className="h-5 w-5 text-[#F2D398]" />
              <span className="font-mono text-sm tracking-widest text-[#F2D398] uppercase">
                Chụp ngay
              </span>
            </div>
            <h2 className="mt-3 text-lg font-bold">Chụp 4 kiểu</h2>
            <p className="mt-1 text-sm leading-relaxed text-[#EBDBD4]">
              Mặt lạnh hay cười tít mắt đều được. Máy ảnh chụp đủ 4 kiểu!
            </p>
          </div>
          <span className="mt-4 inline-flex items-center gap-1 font-mono text-sm font-bold text-[#F2D398]">
            <span>Vào chụp</span>
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </span>
        </button>

        <label className="zine-shadow-sm group flex cursor-pointer flex-col justify-between rounded-xl border-2 border-[#4A0916] bg-[#FCF8F2] p-4 text-left text-[#3D0914] transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0">
          <div>
            <div className="flex items-center justify-between">
              <ImagePlus className="h-5 w-5 text-[#6D1123]" />
              <span className="font-mono text-sm tracking-widest text-[#8B5D65] uppercase">
                Ảnh có sẵn
              </span>
            </div>
            <h2 className="mt-3 text-lg font-bold">Tải 4 ảnh lên</h2>
            <p className="mt-1 text-sm leading-relaxed text-[#6E444C]">
              Có sẵn 4 tấm ưng bụng? Đem qua đây, mình ghép thành một dải.
            </p>
          </div>
          <span className="mt-4 inline-flex items-center gap-1 font-mono text-sm font-bold text-[#6D1123]">
            <span>Chọn ảnh</span>
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </span>
          <input
            type="file"
            accept="image/*"
            multiple
            className="sr-only"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                onImportPhotos(e.target.files);
                e.target.value = '';
              }
            }}
          />
        </label>

        <button
          type="button"
          onClick={() => onStartDemo(previewFrameId)}
          className="zine-shadow-sm group flex flex-col justify-between rounded-xl border-2 border-[#4A0916] bg-[#FCF8F2] p-4 text-left text-[#3D0914] transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0"
        >
          <div>
            <div className="flex items-center justify-between">
              <Layers className="h-5 w-5 text-[#6D1123]" />
              <span className="font-mono text-sm tracking-widest text-[#8B5D65] uppercase">
                Thử trước
              </span>
            </div>
            <h2 className="mt-3 text-lg font-bold">Thử với ảnh mẫu</h2>
            <p className="mt-1 text-sm leading-relaxed text-[#6E444C]">
              Thử khung, màu ảnh, mã QR và bản in. Tha hồ diễn tập!
            </p>
          </div>
          <span className="mt-4 inline-flex items-center gap-1 font-mono text-sm font-bold text-[#6D1123]">
            <span>Thử ngay</span>
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </span>
        </button>
      </div>

      {/* 4. Monbooth-Style "Featured Strips" Taped Gallery Wall */}
      <div className="mt-12 w-full max-w-[820px]">
        <div className="mb-5 flex items-baseline justify-between gap-3 border-b-2 border-[#4A0916]/15 pb-2">
          <h2
            className="text-xl font-bold text-[#4A0916]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Khung ảnh mùa đông
          </h2>
          <span className="text-right font-mono text-sm text-[#7D182B]">
            Chạm khung để thử
          </span>
        </div>

        <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
          {FRAME_THEMES.slice(0, 4).map((theme, idx) => {
            const url = stripMap[theme.id];
            const tiltClass =
              idx % 2 === 0 ? '-rotate-[1.5deg]' : 'rotate-[1.5deg]';
            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => {
                  setPreviewFrameId(theme.id);
                  onSelectDefaultFrame(theme.id);
                  onStartDemo(theme.id);
                }}
                className="group flex flex-col items-center focus-visible:outline-none"
              >
                <div
                  className={`relative pt-2 transition-transform duration-200 group-hover:rotate-0 group-hover:-translate-y-1 ${tiltClass}`}
                >
                  {/* Little sketched masking tape tab */}
                  <span
                    aria-hidden="true"
                    className="absolute top-0 left-1/2 z-10 h-4 w-11 -translate-x-1/2 border border-[#4A0916]/25 bg-[#F2DFB8]/90"
                  />
                  {url ? (
                    <img
                      src={url}
                      alt={`Dải ảnh mẫu khung ${theme.name}`}
                      referrerPolicy="no-referrer"
                      className="print-strip-shadow h-[220px] w-auto rounded-[2px] object-contain sm:h-[248px]"
                    />
                  ) : (
                    <div className="flex h-[220px] w-[76px] items-center justify-center rounded-[2px] border border-[#4A0916]/20 bg-[#EFE4D6] font-mono text-sm text-[#6D1123]">
                      ...
                    </div>
                  )}
                </div>
                <span className="mt-3 text-base font-bold text-[#4A0916] group-hover:text-[#7D182B]">
                  {theme.name}
                </span>
                <span className="mt-0.5 text-center text-sm leading-snug text-[#7A565D]">
                  {theme.defaultTagline}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Quiet Monbooth-style Footer */}
      <footer className="mt-12 w-full max-w-[820px] border-t border-[#4A0916]/15 pt-5 text-center font-mono text-sm text-[#7A565D]">
        Không cần tài khoản · Hỗ trợ iPad và máy ảnh USB · Lấy ảnh qua mã QR hoặc in 10,2 × 15 cm
      </footer>
    </div>
  );
}
