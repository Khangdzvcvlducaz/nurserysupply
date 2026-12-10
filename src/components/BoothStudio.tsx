import {
  ArrowRight,
  Camera,
  Check,
  Copy,
  Download,
  ImagePlus,
  Loader2,
  Printer,
  RefreshCw,
  Share,
  Sparkles,
  Upload,
} from 'lucide-react';
import QRCode from 'qrcode';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useCameraStream } from '../hooks/useCameraStream';
import {
  BoothSettings,
  FilterId,
  FRAME_THEMES,
  FrameId,
  SAMPLE_BOOTH_IMAGES,
  SharedStripRecord,
  VINTAGE_FILTERS,
} from '../types/booth';
import { shareOrDownloadImage, triggerFileDownload } from '../utils/shareActions';
import { playCountdownTick, playShutterSound } from '../utils/sound';
import { ComposedOutput, composePhotoStrip } from '../utils/stripComposer';

type RightStep = 1 | 2 | 3 | 4;

interface BoothStudioProps {
  settings: BoothSettings;
  initialPhotos?: (string | null)[];
  initialFrameId?: FrameId;
  initialStep?: RightStep;
  initialSharedRecord?: SharedStripRecord | null;
  onUpdateSettings: (patch: Partial<BoothSettings>) => void;
  onPrintSheet: (printSrc: string) => void;
}

const TOTAL_SHOTS = 4;

export function BoothStudio({
  settings,
  initialPhotos,
  initialFrameId,
  initialStep = 1,
  initialSharedRecord = null,
  onUpdateSettings,
  onPrintSheet,
}: BoothStudioProps) {
  const [inputMode, setInputMode] = useState<'camera' | 'upload'>('camera');
  const [rightStep, setRightStep] = useState<RightStep>(initialStep);
  const [previewFormat, setPreviewFormat] = useState<'strip' | 'print'>('strip');

  const [shots, setShots] = useState<(string | null)[]>(
    initialPhotos && initialPhotos.length === 4
      ? initialPhotos
      : [null, null, null, null]
  );
  const [selectedSlot, setSelectedSlot] = useState<number>(0);

  const [filterId, setFilterId] = useState<FilterId>(settings.defaultFilterId);
  const [frameId, setFrameId] = useState<FrameId>(
    initialFrameId || settings.defaultFrameId
  );
  const [grainEnabled, setGrainEnabled] = useState<boolean>(settings.grainEnabled);

  const [isShooting, setIsShooting] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [flashVisible, setFlashVisible] = useState(false);

  const [livePreview, setLivePreview] = useState<ComposedOutput | null>(null);
  const [templateThumbs, setTemplateThumbs] = useState<Partial<Record<FrameId, string>>>({});

  // Step 4 QR / Share state
  const [sharedRecord, setSharedRecord] = useState<SharedStripRecord | null>(
    initialSharedRecord
  );
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishError, setPublishError] = useState('');
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState('');

  const timersRef = useRef<number[]>([]);
  const mountedRef = useRef(true);
  const slotFileInputRef = useRef<HTMLInputElement | null>(null);

  const {
    videoRef,
    devices,
    activeDeviceId,
    status: cameraStatus,
    errorMessage: cameraError,
    startCamera,
    captureFrame,
  } = useCameraStream({
    active: inputMode === 'camera',
    selectedCameraId: settings.selectedCameraId,
    onSelectCamera: (deviceId) => onUpdateSettings({ selectedCameraId: deviceId }),
  });

  const clearAllTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearAllTimers();
    };
  }, [clearAllTimers]);

  // Sync if gallery opens an existing strip into Step 4
  useEffect(() => {
    if (initialSharedRecord) {
      setSharedRecord(initialSharedRecord);
      setRightStep(4);
    }
  }, [initialSharedRecord]);

  const activeFilterSpec =
    VINTAGE_FILTERS.find((f) => f.id === filterId) || VINTAGE_FILTERS[0];

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      if (mountedRef.current) setToast('');
    }, 2600);
  }, []);

  // Re-compose the center LIVE PRINT PREVIEW whenever shots, filter, frame, grain, or event copy change
  useEffect(() => {
    let cancelled = false;
    composePhotoStrip({
      photos: shots,
      filterId,
      frameId,
      grainEnabled,
      settings,
      showEmptyPlaceholders: true,
    })
      .then((out) => {
        if (!cancelled) {
          setLivePreview(out);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [shots, filterId, frameId, grainEnabled, settings]);

  // Pre-render crisp miniature template thumbnails for the Step 1 grid once
  useEffect(() => {
    let cancelled = false;
    Promise.all(
      FRAME_THEMES.map(async (theme) => {
        try {
          const out = await composePhotoStrip({
            photos: SAMPLE_BOOTH_IMAGES,
            filterId: 'mulled-wine',
            frameId: theme.id,
            grainEnabled: false,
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
      setTemplateThumbs(next);
    });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Invalidate published QR whenever photos/style change after publishing
  useEffect(() => {
    if (!initialSharedRecord) {
      setSharedRecord(null);
      setQrDataUrl('');
    }
  }, [shots, filterId, frameId, grainEnabled, settings.eventTitle, settings.eventSubtitle, settings.footerTagline, settings.showDateStamp, initialSharedRecord]);

  // Generate QR code image whenever sharedRecord updates
  useEffect(() => {
    if (!sharedRecord) {
      setQrDataUrl('');
      return;
    }
    const shareUrl = `${window.location.origin}${sharedRecord.sharePath}`;
    let cancelled = false;
    QRCode.toDataURL(shareUrl, {
      width: 300,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#3A1111',
        light: '#FAF3E8',
      },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [sharedRecord]);

  const triggerShutterFlash = useCallback(() => {
    setFlashVisible(true);
    const id = window.setTimeout(() => {
      if (mountedRef.current) setFlashVisible(false);
    }, 170);
    timersRef.current.push(id);
  }, []);

  const captureSlotWithCountdown = useCallback(
    (slotIdx: number, onDone: (frame: string | null) => void) => {
      setSelectedSlot(slotIdx);
      const totalSec = settings.countdownSeconds;

      const tick = (rem: number) => {
        if (!mountedRef.current) return;
        if (rem > 0) {
          setCountdown(rem);
          playCountdownTick(settings.soundEnabled, rem === 1);
          const id = window.setTimeout(() => tick(rem - 1), 1000);
          timersRef.current.push(id);
        } else {
          setCountdown(null);
          playShutterSound(settings.soundEnabled);
          triggerShutterFlash();
          const frame = captureFrame(settings.mirrorCaptured);
          if (frame) {
            setShots((prev) => {
              const copy = [...prev];
              copy[slotIdx] = frame;
              return copy;
            });
          }
          onDone(frame);
        }
      };

      tick(totalSec);
    },
    [
      captureFrame,
      settings.countdownSeconds,
      settings.mirrorCaptured,
      settings.soundEnabled,
      triggerShutterFlash,
    ]
  );

  const handleSnapFourStrip = useCallback(() => {
    if (isShooting) {
      clearAllTimers();
      setIsShooting(false);
      setCountdown(null);
      return;
    }
    if (cameraStatus !== 'ready') {
      showToast('Camera is not ready — switch to Upload or Demo poses.');
      return;
    }

    clearAllTimers();
    setShots([null, null, null, null]);
    setIsShooting(true);

    const runIndex = (idx: number) => {
      if (!mountedRef.current) return;
      captureSlotWithCountdown(idx, () => {
        if (idx + 1 < TOTAL_SHOTS) {
          const id = window.setTimeout(() => runIndex(idx + 1), 900);
          timersRef.current.push(id);
        } else {
          setIsShooting(false);
        }
      });
    };

    runIndex(0);
  }, [cameraStatus, captureSlotWithCountdown, clearAllTimers, isShooting, showToast]);

  const handleSnapOne = useCallback(() => {
    if (isShooting || cameraStatus !== 'ready') return;
    clearAllTimers();
    setIsShooting(true);
    const target = selectedSlot;
    captureSlotWithCountdown(target, () => {
      setIsShooting(false);
      setSelectedSlot((prev) => (prev + 1) % TOTAL_SHOTS);
    });
  }, [cameraStatus, captureSlotWithCountdown, clearAllTimers, isShooting, selectedSlot]);

  const handleCycleTimer = () => {
    const order: Array<3 | 5 | 8> = [3, 5, 8];
    const next = order[(order.indexOf(settings.countdownSeconds) + 1) % order.length];
    onUpdateSettings({ countdownSeconds: next });
  };

  const handleFlipCamera = () => {
    if (devices.length <= 1) {
      startCamera(settings.selectedCameraId);
      showToast(devices[0]?.label || 'Refreshed camera');
      return;
    }
    const currentId = settings.selectedCameraId || activeDeviceId;
    const currentIndex = devices.findIndex((d) => d.deviceId === currentId);
    const nextCam = devices[(currentIndex + 1) % devices.length];
    onUpdateSettings({ selectedCameraId: nextCam.deviceId });
    showToast(`Camera: ${nextCam.label}`);
  };

  const handleLoadDemoPoses = () => {
    clearAllTimers();
    setIsShooting(false);
    setCountdown(null);
    setShots([...SAMPLE_BOOTH_IMAGES]);
    setSelectedSlot(0);
    showToast('Loaded 4 Christmas demo poses.');
  };

  const handleClearShots = () => {
    clearAllTimers();
    setIsShooting(false);
    setCountdown(null);
    setShots([null, null, null, null]);
    setSelectedSlot(0);
    setSharedRecord(null);
    setQrDataUrl('');
  };

  const handleUploadFiles = (files: FileList, targetSlot?: number) => {
    const list = Array.from(files);
    if (list.length === 0) return;

    Promise.all(
      list.slice(0, 4).map(
        (file) =>
          new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () =>
              typeof reader.result === 'string'
                ? resolve(reader.result)
                : reject(new Error('Read error'));
            reader.onerror = () => reject(new Error('Read error'));
            reader.readAsDataURL(file);
          })
      )
    )
      .then((urls) => {
        setShots((prev) => {
          const next = [...prev];
          if (targetSlot !== undefined && urls.length === 1) {
            next[targetSlot] = urls[0];
          } else {
            let cursor = targetSlot ?? 0;
            for (const url of urls) {
              next[cursor % 4] = url;
              cursor++;
            }
          }
          return next;
        });
      })
      .catch(() => {});
  };

  const handleUploadCustomFrame = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateSettings({
          customFrameDataUrl: reader.result,
          defaultFrameId: 'custom',
        });
        setFrameId('custom');
        showToast('Custom Canva PNG frame applied!');
      }
    };
    reader.readAsDataURL(file);
  };

  const publishStripForQr = useCallback(async () => {
    const filled = shots.filter(Boolean);
    if (filled.length === 0) {
      setPublishError('Snap or upload at least 1 photo before generating a QR code.');
      return;
    }

    setIsPublishing(true);
    setPublishError('');
    try {
      const output =
        shots.every(Boolean) && livePreview
          ? livePreview
          : await composePhotoStrip({
              photos: shots,
              filterId,
              frameId,
              grainEnabled,
              settings,
              showEmptyPlaceholders: false,
            });

      const filterName = activeFilterSpec.name;
      const frameName =
        frameId === 'custom'
          ? 'Custom Frame'
          : FRAME_THEMES.find((t) => t.id === frameId)?.name || 'Bordeaux Foil';

      const res = await fetch('/api/strips', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          stripDataUrl: output.stripDataUrl,
          printSheetDataUrl: output.printSheetDataUrl,
          eventTitle: settings.eventTitle,
          eventSubtitle: settings.eventSubtitle,
          filterName,
          frameName,
        }),
      });

      if (!res.ok) {
        throw new Error('Could not generate live QR link. You can still AirDrop or Save.');
      }

      const data = (await res.json()) as { strip: SharedStripRecord };
      setSharedRecord(data.strip);
    } catch (err) {
      setPublishError(
        err instanceof Error ? err.message : 'Unable to reach sharing server.'
      );
    } finally {
      setIsPublishing(false);
    }
  }, [activeFilterSpec.name, filterId, frameId, grainEnabled, livePreview, settings, shots]);

  const goToStep = (next: RightStep) => {
    setRightStep(next);
    if (next === 4 && !sharedRecord && shots.some(Boolean)) {
      publishStripForQr();
    }
  };

  const filledCount = shots.filter(Boolean).length;
  const shareUrl = sharedRecord
    ? `${window.location.origin}${sharedRecord.sharePath}`
    : '';
  const activeStripSrc = sharedRecord?.stripUrl || livePreview?.stripDataUrl || '';
  const activePrintSrc = sharedRecord?.printUrl || livePreview?.printSheetDataUrl || activeStripSrc;

  return (
    <section className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col px-4 pb-5 sm:px-6">
      {/* Exact 3-Column Monbooth Studio Grid (Landscape iPad / Desktop) -> Stacks smoothly on Portrait */}
      <div className="grid flex-1 grid-cols-1 gap-4 lg:grid-cols-12 lg:items-stretch">
        {/* ============================================================
            COLUMN 1 (Left ~42%): Camera / Upload Monitor + Shutter + Strip Frames
           ============================================================ */}
        <div className="flex flex-col justify-between gap-3.5 rounded-[24px] border border-[#F6E9D7]/24 bg-[#340E0F]/80 p-4 lg:col-span-5">
          {/* Top Bar: Camera | Upload toggle + Demo poses / Clear */}
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex rounded-full border border-[#F6E9D7]/35 bg-[#2A0A0B] p-0.5 font-mono text-xs">
              <button
                type="button"
                onClick={() => setInputMode('camera')}
                className={`min-h-[34px] rounded-full px-4 font-semibold transition-colors ${
                  inputMode === 'camera'
                    ? 'bg-[#F6E9D7] text-[#3A1111]'
                    : 'text-[#DFC4B8] hover:text-[#F6E9D7]'
                }`}
              >
                Camera
              </button>
              <button
                type="button"
                onClick={() => setInputMode('upload')}
                className={`min-h-[34px] rounded-full px-4 font-semibold transition-colors ${
                  inputMode === 'upload'
                    ? 'bg-[#F6E9D7] text-[#3A1111]'
                    : 'text-[#DFC4B8] hover:text-[#F6E9D7]'
                }`}
              >
                Upload
              </button>
            </div>

            <div className="flex items-center gap-4 font-mono text-xs text-[#DFC4B8]">
              <button
                type="button"
                onClick={handleLoadDemoPoses}
                className="min-h-[36px] transition-colors hover:text-[#F6E9D7]"
              >
                Demo poses
              </button>
              <button
                type="button"
                onClick={handleClearShots}
                className="min-h-[36px] transition-colors hover:text-[#F6E9D7]"
              >
                Clear
              </button>
            </div>
          </div>

          {/* Main Viewfinder or Upload Dropzone */}
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-[#F6E9D7]/30 bg-[#1E0708]">
            {inputMode === 'camera' ? (
              <>
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="h-full w-full object-cover transition-[filter] duration-150"
                  style={{
                    filter: activeFilterSpec.cssFilter,
                    transform: settings.mirrorPreview ? 'scaleX(-1)' : 'none',
                  }}
                />

                {/* Top-Left SHOT tag & Top-Right FILTER tag matching screenshot */}
                <div className="pointer-events-none absolute top-3 left-3 rounded bg-black/55 px-2.5 py-1 font-mono text-[11px] font-semibold tracking-wider text-[#F6E9D7] backdrop-blur-xs tabular-nums">
                  SHOT {selectedSlot + 1} / 4
                </div>
                <div className="pointer-events-none absolute top-3 right-3 rounded bg-black/55 px-2.5 py-1 font-mono text-[11px] font-semibold tracking-wider text-[#F6E9D7] uppercase backdrop-blur-xs">
                  {activeFilterSpec.name}
                </div>

                {/* Crisp thin viewfinder corner L-brackets */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-3"
                >
                  <span className="absolute top-0 left-0 h-4 w-4 border-t border-l border-[#F6E9D7]/70" />
                  <span className="absolute top-0 right-0 h-4 w-4 border-t border-r border-[#F6E9D7]/70" />
                  <span className="absolute bottom-0 left-0 h-4 w-4 border-b border-l border-[#F6E9D7]/70" />
                  <span className="absolute bottom-0 right-0 h-4 w-4 border-b border-r border-[#F6E9D7]/70" />
                </div>

                {/* Countdown Overlay */}
                {countdown !== null && (
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-black/30">
                    <span className="font-mono text-8xl font-bold text-[#F6E9D7] drop-shadow-[0_6px_24px_rgba(0,0,0,0.85)] tabular-nums">
                      {countdown}
                    </span>
                  </div>
                )}

                {/* Warm Shutter Flash */}
                {flashVisible && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-[#FFF8EE]/95"
                  />
                )}

                {/* Camera Loading / Error Overlay */}
                {cameraStatus === 'loading' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-[#24090A]/92 p-4 text-center">
                    <RefreshCw className="h-6 w-6 animate-spin text-[#F6E9D7]" />
                    <span className="font-mono text-xs text-[#DFC4B8]">
                      Connecting camera...
                    </span>
                  </div>
                )}

                {cameraStatus === 'error' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3.5 bg-[#24090A]/95 p-6 text-center">
                    <Camera className="h-8 w-8 text-[#F6E9D7]/70" />
                    <p className="max-w-sm font-mono text-xs leading-relaxed text-[#DFC4B8]">
                      {cameraError}
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => startCamera(settings.selectedCameraId)}
                        className="min-h-[40px] rounded-full bg-[#F6E9D7] px-4 font-mono text-xs font-bold text-[#3A1111]"
                      >
                        Retry Camera
                      </button>
                      <button
                        type="button"
                        onClick={() => setInputMode('upload')}
                        className="min-h-[40px] rounded-full border border-[#F6E9D7]/40 px-4 font-mono text-xs text-[#F6E9D7]"
                      >
                        Switch to Upload
                      </button>
                    </div>
                  </div>
                )}
              </>
            ) : (
              /* Upload Mode View inside Monitor */
              <label className="flex h-full w-full cursor-pointer flex-col items-center justify-center gap-3 p-6 text-center transition-colors hover:bg-[#2B0B0C]">
                <div className="flex h-14 w-14 items-center justify-center rounded-full border border-dashed border-[#F6E9D7]/45 text-[#F6E9D7]">
                  <ImagePlus className="h-6 w-6" />
                </div>
                <div>
                  <p className="font-mono text-sm font-bold text-[#F6E9D7]">
                    Tap to upload 1–4 photos
                  </p>
                  <p className="mt-1 font-mono text-xs text-[#C9A89B]">
                    From iPad Photos or external camera SD card
                  </p>
                </div>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="sr-only"
                  onChange={(e) => {
                    if (e.target.files) handleUploadFiles(e.target.files);
                    e.target.value = '';
                  }}
                />
              </label>
            )}
          </div>

          {/* 3 Pill Control Buttons: Timer | Flip Cam | Mirror */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              disabled={isShooting}
              onClick={handleCycleTimer}
              className="min-h-[40px] rounded-full border border-[#F6E9D7]/30 bg-transparent px-3 font-mono text-xs text-[#F6E9D7] transition-colors hover:border-[#F6E9D7]/70 disabled:opacity-45"
            >
              Timer: <strong className="font-bold">{settings.countdownSeconds}s</strong>
            </button>

            <button
              type="button"
              disabled={isShooting}
              onClick={handleFlipCamera}
              title={
                devices.find((d) => d.deviceId === (settings.selectedCameraId || activeDeviceId))
                  ?.label || 'Switch connected camera'
              }
              className="min-h-[40px] truncate rounded-full border border-[#F6E9D7]/30 bg-transparent px-3 font-mono text-xs text-[#F6E9D7] transition-colors hover:border-[#F6E9D7]/70 disabled:opacity-45"
            >
              Flip Cam
            </button>

            <button
              type="button"
              onClick={() =>
                onUpdateSettings({ mirrorPreview: !settings.mirrorPreview })
              }
              className={`min-h-[40px] rounded-full border px-3 font-mono text-xs font-semibold transition-colors ${
                settings.mirrorPreview
                  ? 'border-2 border-[#F6E9D7] bg-[#24090A] text-[#F6E9D7]'
                  : 'border-[#F6E9D7]/30 text-[#C9A89B] hover:border-[#F6E9D7]/60'
              }`}
            >
              Mirror: {settings.mirrorPreview ? 'On' : 'Off'}
            </button>
          </div>

          {/* Primary Cream Shutter Pill Row: [ ● SNAP 4-SHOT STRIP ] [ SNAP 1 ] */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleSnapFourStrip}
              className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2.5 rounded-full bg-[#F6E9D7] px-5 font-mono text-xs font-bold tracking-[0.1em] whitespace-nowrap text-[#3A1111] uppercase shadow-md transition-transform duration-150 hover:bg-[#FFF5E8] active:scale-[0.98]"
            >
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#B93A32]"
              />
              <span>{isShooting ? 'STOP SEQUENCE' : 'SNAP 4-SHOT STRIP'}</span>
            </button>

            <button
              type="button"
              disabled={isShooting || cameraStatus !== 'ready'}
              onClick={handleSnapOne}
              className="min-h-[48px] shrink-0 rounded-full border border-[#F6E9D7]/45 bg-transparent px-5 font-mono text-xs font-bold tracking-[0.1em] whitespace-nowrap text-[#F6E9D7] uppercase transition-colors hover:border-[#F6E9D7] hover:bg-[#F6E9D7]/10 disabled:opacity-40"
            >
              SNAP 1
            </button>
          </div>

          {/* Bottom Strip Frames Selector (+ 1, + 2, + 3, + 4) */}
          <div className="pt-1">
            <div className="mb-2 flex items-center justify-between gap-2 font-mono text-[11px]">
              <span className="font-bold tracking-[0.12em] text-[#F6E9D7] uppercase">
                STRIP FRAMES
              </span>
              <span className="truncate text-[#C9A89B]">
                Tap any slot to retake or replace
              </span>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {shots.map((shot, idx) => {
                const isSelected = selectedSlot === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setSelectedSlot(idx);
                      if (inputMode === 'upload') {
                        slotFileInputRef.current?.click();
                      }
                    }}
                    onDoubleClick={() => {
                      setSelectedSlot(idx);
                      slotFileInputRef.current?.click();
                    }}
                    className={`group relative aspect-[4/3] overflow-hidden rounded-xl transition-all ${
                      isSelected
                        ? 'border-2 border-[#F6E9D7] bg-[#280A0B]'
                        : shot
                          ? 'border border-[#F6E9D7]/35 bg-[#280A0B] hover:border-[#F6E9D7]/70'
                          : 'border border-dashed border-[#F6E9D7]/28 bg-transparent hover:border-[#F6E9D7]/60'
                    }`}
                  >
                    {shot ? (
                      <>
                        <img
                          src={shot}
                          alt={`Slot ${idx + 1}`}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                          style={{ filter: activeFilterSpec.cssFilter }}
                        />
                        <span className="absolute right-1 bottom-1 rounded bg-black/65 px-1.5 py-0.5 font-mono text-[10px] text-[#F6E9D7]">
                          {idx + 1}
                        </span>
                      </>
                    ) : (
                      <div className="flex h-full w-full items-center justify-center font-mono text-xs text-[#DFC4B8]">
                        + {idx + 1}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            <input
              ref={slotFileInputRef}
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => {
                if (e.target.files) handleUploadFiles(e.target.files, selectedSlot);
                e.target.value = '';
              }}
            />

            {toast && (
              <p className="mt-2 font-mono text-[11px] text-[#F2D398]">{toast}</p>
            )}
          </div>
        </div>

        {/* ============================================================
            COLUMN 2 (Center ~24%): Live Vertical Print Preview Chamber
           ============================================================ */}
        <div className="flex flex-col items-center justify-between rounded-[24px] border border-[#F6E9D7]/24 bg-[#340E0F]/80 p-4 lg:col-span-3">
          <div className="relative flex w-full flex-1 items-center justify-center py-1">
            {(filledCount === 0 && sharedRecord) || livePreview ? (
              <div className="relative inline-block">
                <img
                  src={
                    filledCount === 0 && sharedRecord
                      ? previewFormat === 'strip'
                        ? sharedRecord.stripUrl
                        : sharedRecord.printUrl
                      : previewFormat === 'strip'
                        ? livePreview!.stripDataUrl
                        : livePreview!.printSheetDataUrl
                  }
                  alt="Live 4-photo Christmas strip preview"
                  referrerPolicy="no-referrer"
                  className="max-h-[68vh] w-auto rounded-[4px] shadow-[0_18px_40px_rgba(0,0,0,0.55)]"
                />

                {/* Clickable transparent slot overlays on Single Strip Preview */}
                {previewFormat === 'strip' && !(filledCount === 0 && sharedRecord) && (
                  <div className="absolute inset-x-[7.5%] top-[15.2%] bottom-[12%] grid grid-rows-4 gap-[1.2%]">
                    {[0, 1, 2, 3].map((slotIdx) => (
                      <button
                        key={slotIdx}
                        type="button"
                        onClick={() => {
                          setSelectedSlot(slotIdx);
                          showToast(`Selected slot 0${slotIdx + 1} — tap SNAP 1 or upload`);
                        }}
                        aria-label={`Select strip slot ${slotIdx + 1}`}
                        className={`rounded transition-all ${
                          selectedSlot === slotIdx
                            ? 'ring-2 ring-[#F6E9D7]/80'
                            : 'hover:bg-white/10'
                        }`}
                      />
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="flex h-[460px] w-[160px] items-center justify-center rounded border border-[#F6E9D7]/20 font-mono text-xs text-[#DFC4B8]">
                Loading strip...
              </div>
            )}
          </div>

          <p className="mt-3 text-center font-mono text-[11px] leading-relaxed text-[#C9A89B]">
            Live print preview · Click a photo slot on the strip to edit
          </p>
        </div>

        {/* ============================================================
            COLUMN 3 (Right ~34%): 4-Step Studio Panel (TEMPLATE / LOOK / TEXT / SAVE)
           ============================================================ */}
        <div className="flex flex-col justify-between rounded-[24px] border border-[#F6E9D7]/24 bg-[#340E0F]/80 p-5 lg:col-span-4">
          {/* Top 4-Step Numbered Stepper */}
          <div>
            <div className="mb-5 flex items-center justify-between px-1">
              {(
                [
                  { num: 1 as RightStep, label: 'TEMPLATE' },
                  { num: 2 as RightStep, label: 'LOOK' },
                  { num: 3 as RightStep, label: 'TEXT' },
                  { num: 4 as RightStep, label: 'SAVE' },
                ]
              ).map((step, idx) => {
                const active = rightStep === step.num;
                const done = rightStep > step.num;
                return (
                  <div key={step.num} className="flex flex-1 items-center last:flex-none">
                    <button
                      type="button"
                      onClick={() => goToStep(step.num)}
                      className="flex flex-col items-center gap-1.5 focus-visible:outline-none"
                    >
                      <span
                        className={`flex h-9 w-9 items-center justify-center rounded-full border font-mono text-xs font-bold transition-colors ${
                          active
                            ? 'border-[#F6E9D7] bg-[#F6E9D7] text-[#3A1111]'
                            : done
                              ? 'border-[#F6E9D7]/70 bg-[#54181A] text-[#F6E9D7]'
                              : 'border-[#F6E9D7]/28 text-[#C9A89B] hover:border-[#F6E9D7]/60'
                        }`}
                      >
                        {step.num}
                      </span>
                      <span
                        className={`font-mono text-[10px] tracking-[0.14em] ${
                          active ? 'font-bold text-[#F6E9D7]' : 'text-[#C9A89B]'
                        }`}
                      >
                        {step.label}
                      </span>
                    </button>
                    {idx < 3 && (
                      <span
                        aria-hidden="true"
                        className="mx-1.5 mb-5 h-px flex-1 bg-[#F6E9D7]/20"
                      />
                    )}
                  </div>
                );
              })}
            </div>

            {/* STEP 1: TEMPLATE (Matches screenshot's Custom Strip box + 3-col strip cards) */}
            {rightStep === 1 && (
              <div className="space-y-4">
                {/* Dashed Custom Canva Strip Box */}
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-dashed border-[#F6E9D7]/32 bg-[#2B0A0B]/70 px-3.5 py-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#C82841] text-[#FFF5EA]">
                      <Sparkles className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[#F6E9D7]">
                        Custom Canva Strip
                      </p>
                      <p className="truncate text-[11px] text-[#C9A89B]">
                        {settings.customFrameDataUrl
                          ? 'Transparent 2×6 PNG frame loaded'
                          : 'Upload transparent 2×6 PNG overlay'}
                      </p>
                    </div>
                  </div>

                  {settings.customFrameDataUrl ? (
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setFrameId('custom')}
                        className={`min-h-[34px] rounded-full border px-3 font-mono text-[10px] font-bold uppercase ${
                          frameId === 'custom'
                            ? 'border-[#F6E9D7] bg-[#F6E9D7] text-[#3A1111]'
                            : 'border-[#F6E9D7]/40 text-[#F6E9D7]'
                        }`}
                      >
                        USE
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateSettings({
                            customFrameDataUrl: null,
                            defaultFrameId: 'bordeaux-santa',
                          });
                          if (frameId === 'custom') setFrameId('bordeaux-santa');
                        }}
                        className="min-h-[34px] rounded-full border border-[#F6E9D7]/25 px-2.5 font-mono text-[10px] text-[#DFC4B8] hover:text-white"
                      >
                        ×
                      </button>
                    </div>
                  ) : (
                    <label className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1 rounded-full border border-[#F6E9D7]/45 px-3.5 font-mono text-[10px] font-bold tracking-wider text-[#F6E9D7] uppercase transition-colors hover:bg-[#F6E9D7]/10">
                      <Upload className="h-3 w-3" />
                      <span>OPEN</span>
                      <input
                        type="file"
                        accept="image/png"
                        className="sr-only"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleUploadCustomFrame(file);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  )}
                </div>

                {/* CHOOSE A STRIP header + 2x6 / 4x6 pill switch */}
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold tracking-[0.12em] text-[#F6E9D7] uppercase">
                    CHOOSE A STRIP
                  </span>

                  <div className="inline-flex rounded-full border border-[#F6E9D7]/30 bg-[#29090A] p-0.5 font-mono text-[11px]">
                    <button
                      type="button"
                      onClick={() => setPreviewFormat('strip')}
                      className={`min-h-[28px] rounded-full px-3 font-semibold transition-colors ${
                        previewFormat === 'strip'
                          ? 'bg-[#F6E9D7] text-[#3A1111]'
                          : 'text-[#C9A89B] hover:text-[#F6E9D7]'
                      }`}
                    >
                      2×6 Strip
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewFormat('print')}
                      className={`min-h-[28px] rounded-full px-3 font-semibold transition-colors ${
                        previewFormat === 'print'
                          ? 'bg-[#F6E9D7] text-[#3A1111]'
                          : 'text-[#C9A89B] hover:text-[#F6E9D7]'
                      }`}
                    >
                      4×6 Pair
                    </button>
                  </div>
                </div>

                {/* 3-Column Scrollable Strip Template Cards Grid (matching screenshot!) */}
                <div className="studio-scrollbar grid max-h-[46vh] grid-cols-2 gap-2.5 overflow-y-auto pr-1.5 sm:grid-cols-3">
                  {FRAME_THEMES.map((theme) => {
                    const selected = frameId === theme.id;
                    const thumbUrl = templateThumbs[theme.id];
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        onClick={() => {
                          setFrameId(theme.id);
                          onUpdateSettings({ defaultFrameId: theme.id });
                        }}
                        className={`relative flex flex-col items-center rounded-2xl border p-2.5 text-center transition-all ${
                          selected
                            ? 'border-2 border-[#F6E9D7] bg-[#4C1719]'
                            : 'border-[#F6E9D7]/20 bg-[#2B0A0B]/70 hover:border-[#F6E9D7]/50'
                        }`}
                      >
                        {theme.isNew && (
                          <span className="absolute top-1.5 right-1.5 rounded bg-[#D42E4C] px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-wider text-white uppercase">
                            NEW
                          </span>
                        )}

                        <div className="my-1 flex h-24 items-center justify-center">
                          {thumbUrl ? (
                            <img
                              src={thumbUrl}
                              alt={theme.name}
                              referrerPolicy="no-referrer"
                              className="h-24 w-auto rounded-[2px] shadow-md"
                            />
                          ) : (
                            <div
                              className="h-24 w-9 rounded-[2px] border border-white/15"
                              style={{ backgroundColor: theme.previewBg }}
                            />
                          )}
                        </div>

                        <span className="mt-1.5 line-clamp-1 text-xs font-bold text-[#F6E9D7]">
                          {theme.name}
                        </span>
                        <span className="mt-0.5 line-clamp-2 text-[10px] leading-tight text-[#C9A89B]">
                          {theme.subtitle}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* STEP 2: LOOK (Vintage Film Filters + 35mm Grain) */}
            {rightStep === 2 && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold tracking-[0.12em] text-[#F6E9D7] uppercase">
                    VINTAGE FILM LOOK
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !grainEnabled;
                      setGrainEnabled(next);
                      onUpdateSettings({ grainEnabled: next });
                    }}
                    className={`min-h-[32px] rounded-full border px-3 font-mono text-[11px] font-semibold transition-colors ${
                      grainEnabled
                        ? 'border-[#F6E9D7] bg-[#F6E9D7] text-[#3A1111]'
                        : 'border-[#F6E9D7]/30 text-[#DFC4B8]'
                    }`}
                  >
                    Film Grain: {grainEnabled ? 'On' : 'Off'}
                  </button>
                </div>

                <div className="space-y-2">
                  {VINTAGE_FILTERS.map((f) => {
                    const selected = filterId === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => {
                          setFilterId(f.id);
                          onUpdateSettings({ defaultFilterId: f.id });
                        }}
                        className={`flex min-h-[54px] w-full items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition-all ${
                          selected
                            ? 'border-2 border-[#F6E9D7] bg-[#4C1719]'
                            : 'border-[#F6E9D7]/20 bg-[#2B0A0B]/70 hover:border-[#F6E9D7]/45'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            aria-hidden="true"
                            className="h-6 w-6 shrink-0 rounded-full border border-white/30"
                            style={{ backgroundColor: f.swatchColor }}
                          />
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-[#F6E9D7]">
                              {f.name}
                            </p>
                            <p className="truncate text-[11px] text-[#C9A89B]">
                              {f.shortNote}
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 font-mono text-[10px] text-[#E6C896]">
                          {f.code}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* STEP 3: TEXT & EXTERNAL CAMERA */}
            {rightStep === 3 && (
              <div className="space-y-3.5">
                <span className="block font-mono text-xs font-bold tracking-[0.12em] text-[#F6E9D7] uppercase">
                  EVENT BRANDING &amp; CAMERA
                </span>

                <div className="space-y-1">
                  <label className="block font-mono text-[11px] text-[#C9A89B]">
                    Event Title (Header)
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={settings.eventTitle}
                    onChange={(e) => onUpdateSettings({ eventTitle: e.target.value })}
                    className="min-h-[42px] w-full rounded-xl border border-[#F6E9D7]/25 bg-[#25090A] px-3 text-sm text-[#F6E9D7] focus:border-[#F6E9D7] focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block font-mono text-[11px] text-[#C9A89B]">
                    Subtitle
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={settings.eventSubtitle}
                    onChange={(e) =>
                      onUpdateSettings({ eventSubtitle: e.target.value })
                    }
                    className="min-h-[42px] w-full rounded-xl border border-[#F6E9D7]/25 bg-[#25090A] px-3 text-sm text-[#F6E9D7] focus:border-[#F6E9D7] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({ showDateStamp: !settings.showDateStamp })
                    }
                    className={`min-h-[40px] rounded-xl border px-3 font-mono text-[11px] font-semibold ${
                      settings.showDateStamp
                        ? 'border-[#F6E9D7] bg-[#4C1719] text-[#F6E9D7]'
                        : 'border-[#F6E9D7]/25 text-[#C9A89B]'
                    }`}
                  >
                    Date: {settings.showDateStamp ? 'On' : 'Off'}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({
                        useFrameDefaultTagline: !settings.useFrameDefaultTagline,
                      })
                    }
                    className={`min-h-[40px] rounded-xl border px-3 font-mono text-[11px] font-semibold ${
                      !settings.useFrameDefaultTagline
                        ? 'border-[#F6E9D7] bg-[#4C1719] text-[#F6E9D7]'
                        : 'border-[#F6E9D7]/25 text-[#C9A89B]'
                    }`}
                  >
                    {settings.useFrameDefaultTagline ? 'Frame Quote' : 'Custom Quote'}
                  </button>
                </div>

                {!settings.useFrameDefaultTagline && (
                  <div className="space-y-1">
                    <label className="block font-mono text-[11px] text-[#C9A89B]">
                      Custom Footer Text
                    </label>
                    <input
                      type="text"
                      maxLength={70}
                      value={settings.footerTagline}
                      onChange={(e) =>
                        onUpdateSettings({ footerTagline: e.target.value })
                      }
                      className="min-h-[42px] w-full rounded-xl border border-[#F6E9D7]/25 bg-[#25090A] px-3 text-sm text-[#F6E9D7] focus:border-[#F6E9D7] focus:outline-none"
                    />
                  </div>
                )}

                {devices.length > 0 && (
                  <div className="space-y-1 pt-1">
                    <label className="block font-mono text-[11px] text-[#C9A89B]">
                      Connected Camera Source
                    </label>
                    <select
                      value={settings.selectedCameraId || activeDeviceId}
                      onChange={(e) =>
                        onUpdateSettings({ selectedCameraId: e.target.value })
                      }
                      className="min-h-[42px] w-full rounded-xl border border-[#F6E9D7]/25 bg-[#25090A] px-3 font-mono text-xs text-[#F6E9D7] focus:border-[#F6E9D7] focus:outline-none"
                    >
                      {devices.map((cam) => (
                        <option key={cam.deviceId} value={cam.deviceId}>
                          {cam.isExternal ? `External · ${cam.label}` : cam.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            )}

            {/* STEP 4: SAVE & INSTANT QR SHARE */}
            {rightStep === 4 && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold tracking-[0.12em] text-[#F6E9D7] uppercase">
                    INSTANT QR &amp; PRINT
                  </span>
                  <span className="font-mono text-[11px] text-[#E6C896] tabular-nums">
                    {filledCount}/4 shots
                  </span>
                </div>

                {/* High-Contrast Cream QR Code Card */}
                <div className="flex flex-col items-center rounded-2xl bg-[#FAF3E8] p-4 text-center text-[#3A1111]">
                  {isPublishing ? (
                    <div className="flex h-40 flex-col items-center justify-center gap-2">
                      <Loader2 className="h-6 w-6 animate-spin text-[#6D1123]" />
                      <span className="font-mono text-xs font-semibold">
                        Creating live QR link...
                      </span>
                    </div>
                  ) : qrDataUrl ? (
                    <>
                      <img
                        src={qrDataUrl}
                        alt="Scan QR code to download photo strip on phone"
                        referrerPolicy="no-referrer"
                        className="h-40 w-40 object-contain"
                      />
                      <p className="mt-2 font-mono text-[11px] font-bold tracking-wide text-[#5C1020]">
                        SCAN WITH PHONE CAMERA TO SAVE
                      </p>
                      {shareUrl && (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(shareUrl);
                              setCopied(true);
                              window.setTimeout(() => setCopied(false), 1800);
                            } catch {
                              showToast('Clipboard unavailable');
                            }
                          }}
                          className="mt-2 inline-flex min-h-[32px] items-center gap-1.5 rounded-full border border-[#3A1111]/20 px-3 font-mono text-[10px] font-bold text-[#3A1111] hover:bg-[#3A1111]/10"
                        >
                          {copied ? (
                            <>
                              <Check className="h-3 w-3" />
                              <span>COPIED</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              <span>COPY LINK</span>
                            </>
                          )}
                        </button>
                      )}
                    </>
                  ) : (
                    <div className="flex h-36 flex-col items-center justify-center gap-3 px-2">
                      <p className="font-mono text-xs text-[#6B3B40]">
                        {filledCount === 0
                          ? 'Snap 4 photos or tap Demo poses first.'
                          : 'Generate a scannable QR link for guests.'}
                      </p>
                      <button
                        type="button"
                        disabled={filledCount === 0}
                        onClick={publishStripForQr}
                        className="min-h-[38px] rounded-full bg-[#6D1123] px-4 font-mono text-xs font-bold text-[#FAF3E8] disabled:opacity-40"
                      >
                        GENERATE QR CODE
                      </button>
                    </div>
                  )}
                </div>

                {publishError && (
                  <p className="font-mono text-[11px] text-[#F5B7B1]">{publishError}</p>
                )}

                {/* Direct iPad Share / Save / 4x6 Print Buttons */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={!activeStripSrc}
                    onClick={async () => {
                      if (!activeStripSrc) return;
                      const res = await shareOrDownloadImage(
                        activeStripSrc,
                        `noir-noel-${sharedRecord?.id || 'strip'}.jpg`,
                        settings.eventTitle
                      );
                      if (res === 'shared') showToast('Shared via iPad AirDrop.');
                      else if (res === 'downloaded') showToast('Strip saved.');
                    }}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#F6E9D7] px-3 font-mono text-xs font-bold text-[#3A1111] hover:bg-white disabled:opacity-40"
                  >
                    <Share className="h-3.5 w-3.5" />
                    <span>AirDrop</span>
                  </button>

                  <button
                    type="button"
                    disabled={!activePrintSrc}
                    onClick={() => activePrintSrc && onPrintSheet(activePrintSrc)}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[#F6E9D7]/45 px-3 font-mono text-xs font-bold text-[#F6E9D7] hover:bg-[#F6E9D7]/10 disabled:opacity-40"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    <span>Print 4×6</span>
                  </button>

                  <button
                    type="button"
                    disabled={!activeStripSrc}
                    onClick={() =>
                      activeStripSrc &&
                      triggerFileDownload(
                        activeStripSrc,
                        `noir-noel-${sharedRecord?.id || 'strip'}.jpg`
                      )
                    }
                    className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full border border-[#F6E9D7]/28 px-3 font-mono text-[11px] text-[#DFC4B8] hover:border-[#F6E9D7] hover:text-[#F6E9D7] disabled:opacity-40"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Save 2×6</span>
                  </button>

                  <button
                    type="button"
                    disabled={!activePrintSrc}
                    onClick={() =>
                      activePrintSrc &&
                      triggerFileDownload(
                        activePrintSrc,
                        `noir-noel-${sharedRecord?.id || 'print'}-10x15cm.jpg`
                      )
                    }
                    className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full border border-[#F6E9D7]/28 px-3 font-mono text-[11px] text-[#DFC4B8] hover:border-[#F6E9D7] hover:text-[#F6E9D7] disabled:opacity-40"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Save 4×6</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Bottom Pinned Cream Pill CTA (exact match to screenshot's NEXT: LOOK) */}
          <div className="mt-5 pt-3 border-t border-[#F6E9D7]/12 flex items-center justify-between gap-3">
            {rightStep > 1 ? (
              <button
                type="button"
                onClick={() => setRightStep((s) => (s > 1 ? ((s - 1) as RightStep) : 1))}
                className="min-h-[44px] px-2 font-mono text-xs text-[#DFC4B8] hover:text-[#F6E9D7]"
              >
                ← Back
              </button>
            ) : (
              <span className="font-mono text-[10px] text-[#C9A89B]">
                {filledCount}/4 ready
              </span>
            )}

            {rightStep < 4 ? (
              <button
                type="button"
                onClick={() => goToStep((rightStep + 1) as RightStep)}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full bg-[#F6E9D7] px-6 font-mono text-xs font-bold tracking-[0.12em] whitespace-nowrap text-[#3A1111] uppercase shadow-md transition-transform duration-150 hover:bg-[#FFF5E8] active:scale-[0.98]"
              >
                <span>
                  {rightStep === 1
                    ? 'NEXT: LOOK'
                    : rightStep === 2
                      ? 'NEXT: TEXT'
                      : 'NEXT: SAVE & QR'}
                </span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  handleClearShots();
                  setRightStep(1);
                }}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full bg-[#F6E9D7] px-6 font-mono text-xs font-bold tracking-[0.12em] whitespace-nowrap text-[#3A1111] uppercase shadow-md hover:bg-[#FFF5E8]"
              >
                <span>NEW GUEST</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
