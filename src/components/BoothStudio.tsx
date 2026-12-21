import {
  ArrowDown,
  ArrowRight,
  Camera,
  Check,
  Copy,
  Download,
  ImagePlus,
  Loader2,
  Maximize2,
  Printer,
  RefreshCw,
  Share,
  Sparkles,
  Upload,
} from 'lucide-react';
import QRCode from 'qrcode';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useCameraStream } from '../hooks/useCameraStream';
import {
  BoothSettings,
  CUSTOM_FRAME_NAME,
  FilterId,
  FRAME_THEMES,
  FrameId,
  SAMPLE_BOOTH_IMAGES,
  SharedStripRecord,
  VINTAGE_FILTERS,
} from '../types/booth';
import { shareOrDownloadImage, triggerFileDownload } from '../utils/shareActions';
import { playCountdownTick, playShutterSound } from '../utils/sound';
import { ComposedOutput, composeBoothPreview, composePhotoStrip, composeStripPreview, getPreviewPhotoSlots } from '../utils/stripComposer';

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
const CAMERA_STATUS_TEXT = {
  idle: 'Máy ảnh đang tắt',
  loading: 'Đang mở máy ảnh',
  waiting: 'Đã mở thiết bị, đang đợi hình',
  ready: 'Đã nhận hình trực tiếp',
  error: 'Chưa nhận được hình',
};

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
  const [cameraCheckOpen, setCameraCheckOpen] = useState(false);
  const [cameraTestShot, setCameraTestShot] = useState<string | null>(null);

  const [livePreview, setLivePreview] = useState<ComposedOutput | null>(null);
  const [largePreviewSrc, setLargePreviewSrc] = useState('');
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
  const editorRef = useRef<HTMLDivElement | null>(null);
  const previewDialogRef = useRef<HTMLDialogElement | null>(null);
  const publishRequest = useRef<AbortController | null>(null);

  const {
    videoRef,
    devices,
    cameraSignal,
    status: cameraStatus,
    errorMessage: cameraError,
    startCamera,
    refreshDevices,
    captureFrame,
  } = useCameraStream({
    active: inputMode === 'camera',
    selectedCameraId: settings.selectedCameraId,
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
      publishRequest.current?.abort();
      publishRequest.current = null;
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

  useEffect(() => {
    setCameraTestShot(null);
  }, [cameraStatus, settings.selectedCameraId]);

  useEffect(() => {
    if (cameraStatus === 'ready' || !isShooting) return;
    clearAllTimers();
    setIsShooting(false);
    setCountdown(null);
    showToast('Đã dừng lượt chụp vì mất hình từ máy ảnh.');
  }, [cameraStatus, clearAllTimers, isShooting, showToast]);

  // Re-compose the center LIVE PRINT PREVIEW whenever shots, filter, frame, grain, or event copy change
  useEffect(() => {
    let cancelled = false;
    composeBoothPreview({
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

  const getExport = useMemo(() => {
    let pending: Promise<ComposedOutput> | undefined;
    return () => {
      pending ??= composePhotoStrip({ photos: shots, filterId, frameId, grainEnabled, settings })
        .catch((error: unknown) => {
          pending = undefined;
          throw error;
        });
      return pending;
    };
  }, [shots, filterId, frameId, grainEnabled, settings]);

  // Pre-render crisp miniature template thumbnails for the Step 1 grid once
  useEffect(() => {
    let cancelled = false;
    Promise.all(
      FRAME_THEMES.map(async (theme) => {
        try {
          const url = await composeStripPreview({
            photos: SAMPLE_BOOTH_IMAGES,
            filterId: 'mulled-wine',
            frameId: theme.id,
            grainEnabled: false,
            settings,
          });
          return [theme.id, url] as const;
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
      publishRequest.current?.abort();
      publishRequest.current = null;
      setIsPublishing(false);
      setSharedRecord(null);
      setQrDataUrl('');
    }
  }, [shots, filterId, frameId, grainEnabled, settings.eventTitle, settings.eventSubtitle, settings.customFrameDataUrl, initialSharedRecord]);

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
      showToast('Máy ảnh chưa sẵn sàng. Thử tải ảnh lên hoặc dùng ảnh mẫu.');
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

  const cameraIsReady = cameraStatus === 'ready' && cameraSignal !== null;
  const selectedCameraMissing = Boolean(settings.selectedCameraId) &&
    !devices.some((device) => device.deviceId === settings.selectedCameraId);

  const handleLoadDemoPoses = () => {
    clearAllTimers();
    setIsShooting(false);
    setCountdown(null);
    setShots([...SAMPLE_BOOTH_IMAGES]);
    setSelectedSlot(0);
    showToast('4 ảnh mẫu đã lên sóng.');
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
                : reject(new Error('Không đọc được ảnh.'));
            reader.onerror = () => reject(new Error('Không đọc được ảnh.'));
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
        showToast('Đã lên khung Canva của bạn.');
      }
    };
    reader.readAsDataURL(file);
  };

  const publishStripForQr = useCallback(async () => {
    if (publishRequest.current) return;
    const filled = shots.filter(Boolean);
    if (filled.length === 0) {
      setPublishError('Cần ít nhất 1 ảnh để tạo mã QR.');
      return;
    }

    const controller = new AbortController();
    publishRequest.current = controller;
    setIsPublishing(true);
    setPublishError('');
    try {
      const output = await composePhotoStrip({ photos: shots, filterId, frameId, grainEnabled, settings }, 'qr');
      if (controller.signal.aborted) return;

      const filterName = activeFilterSpec.name;
      const frameName =
        frameId === 'custom'
          ? CUSTOM_FRAME_NAME
          : FRAME_THEMES.find((t) => t.id === frameId)?.name || FRAME_THEMES[0].name;

      const res = await fetch('/api/strips', {
        method: 'POST',
        signal: controller.signal,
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
        throw new Error(`HTTP ${res.status}`);
      }

      const data = (await res.json()) as { strip: SharedStripRecord };
      if (!controller.signal.aborted) setSharedRecord(data.strip);
    } catch {
      if (!controller.signal.aborted) {
        setPublishError('Không tạo được mã QR. Bạn vẫn có thể chia sẻ hoặc lưu ảnh.');
      }
    } finally {
      if (publishRequest.current === controller) {
        publishRequest.current = null;
        setIsPublishing(false);
      }
    }
  }, [activeFilterSpec.name, filterId, frameId, grainEnabled, settings, shots]);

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
  const hasPhotos = Boolean(sharedRecord) || filledCount > 0;

  const withExportSource = async (format: 'strip' | 'print', action: (src: string) => void | Promise<void>) => {
    try {
      if (sharedRecord && !filledCount) {
        await action(format === 'strip' ? sharedRecord.stripUrl : sharedRecord.printUrl);
      } else {
        const { stripDataUrl, printSheetDataUrl } = await getExport();
        await action(format === 'strip' ? stripDataUrl : printSheetDataUrl);
      }
      return true;
    } catch {
      showToast('Chưa xuất được ảnh. Thử lại nhé.');
      return false;
    }
  };

  const openLargePreview = () => {
    const dialog = previewDialogRef.current;
    if (!dialog) return;
    setLargePreviewSrc('');
    dialog.showModal();
    if (!hasPhotos) {
      setLargePreviewSrc(previewFormat === 'strip' ? livePreview?.stripDataUrl ?? '' : livePreview?.printSheetDataUrl ?? '');
      return;
    }
    void withExportSource(previewFormat, (src) => {
      if (dialog.open) setLargePreviewSrc(src);
    }).then((opened) => {
      if (!opened && dialog.open) dialog.close();
    });
  };

  return (
    <section className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-6">
      <div className="studio-layout grid flex-1 items-start gap-4">
        {/* ============================================================
            COLUMN 1 (Left ~42%): Camera / Upload Monitor + Shutter + Strip Frames
           ============================================================ */}
        <div className="studio-capture flex min-w-0 flex-col gap-4 rounded-[24px] border border-[#F6E9D7]/24 bg-[#340E0F]/80 p-4">
          {/* Top Bar: Camera | Upload toggle + Demo poses / Clear */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-full border border-[#F6E9D7]/35 bg-[#2A0A0B] p-0.5 font-mono text-sm">
              <button
                type="button"
                onClick={() => setInputMode('camera')}
                className={`min-h-12 rounded-full px-3 font-semibold transition-colors ${
                  inputMode === 'camera'
                    ? 'bg-[#F6E9D7] text-[#3A1111]'
                    : 'text-[#DFC4B8] hover:text-[#F6E9D7]'
                }`}
              >
                Chụp ảnh
              </button>
              <button
                type="button"
                onClick={() => setInputMode('upload')}
                className={`min-h-12 rounded-full px-3 font-semibold transition-colors ${
                  inputMode === 'upload'
                    ? 'bg-[#F6E9D7] text-[#3A1111]'
                    : 'text-[#DFC4B8] hover:text-[#F6E9D7]'
                }`}
              >
                Tải ảnh
              </button>
            </div>

            <div className="flex items-center gap-1 font-mono text-sm text-[#DFC4B8]">
              <button
                type="button"
                onClick={handleLoadDemoPoses}
                className="min-h-12 min-w-12 rounded-lg px-1.5 transition-colors hover:bg-[#F6E9D7]/10 hover:text-[#F6E9D7]"
              >
                Ảnh mẫu
              </button>
              <button
                type="button"
                onClick={handleClearShots}
                className="min-h-12 min-w-12 rounded-lg px-1.5 transition-colors hover:bg-[#F6E9D7]/10 hover:text-[#F6E9D7]"
              >
                Xóa ảnh
              </button>
            </div>
          </div>

          {/* Main Viewfinder or Upload Dropzone */}
          <div className="relative aspect-[5/3] w-full overflow-hidden rounded-2xl border border-[#F6E9D7]/30 bg-[#1E0708]">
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
                <div className="pointer-events-none absolute top-3 left-3 rounded bg-black/55 px-2.5 py-1 font-mono text-sm font-semibold tracking-wider text-[#F6E9D7] backdrop-blur-xs tabular-nums">
                  ẢNH {selectedSlot + 1} / 4
                </div>
                <div className="pointer-events-none absolute top-3 right-3 rounded bg-black/55 px-2.5 py-1 font-mono text-sm font-semibold tracking-wider text-[#F6E9D7] uppercase backdrop-blur-xs">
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
                {(cameraStatus === 'loading' || cameraStatus === 'waiting') && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-[#24090A]/92 p-4 text-center">
                    <RefreshCw className="h-6 w-6 animate-spin text-[#F6E9D7]" />
                    <span className="font-mono text-sm text-[#DFC4B8]">
                      {CAMERA_STATUS_TEXT[cameraStatus]}…
                    </span>
                    {cameraStatus === 'loading' && (
                      <p className="text-sm text-[#DFC4B8]">Nếu trình duyệt hỏi, bấm Cho phép Camera.</p>
                    )}
                  </div>
                )}

                {cameraStatus === 'error' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center-safe gap-2.5 overflow-y-auto bg-[#24090A]/95 p-3 text-center sm:p-4">
                    <Camera className="h-7 w-7 shrink-0 text-[#F6E9D7]/70" />
                    <p className="max-w-sm font-mono text-sm leading-relaxed text-[#DFC4B8]">
                      {cameraError}
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2.5">
                      <button
                        type="button"
                        onClick={startCamera}
                        className="min-h-12 rounded-full bg-[#F6E9D7] px-4 font-mono text-sm font-bold text-[#3A1111]"
                      >
                        Thử lại
                      </button>
                      <button
                        type="button"
                        onClick={() => setInputMode('upload')}
                        className="min-h-12 rounded-full border border-[#F6E9D7]/40 px-4 font-mono text-sm text-[#F6E9D7]"
                      >
                        Tải ảnh lên
                      </button>
                    </div>
                  </div>
                )}
                {cameraIsReady && (
                  <div className="pointer-events-none absolute inset-x-3 bottom-3 rounded-md bg-black/70 px-2.5 py-1.5 text-sm font-medium text-[#F6E9D7]">
                    <span className="block truncate">{cameraSignal.label}</span>
                    <span>{cameraSignal.width} × {cameraSignal.height} px</span>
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
                    Chọn 1–4 tấm ưng ý
                  </p>
                  <p className="mt-1 font-mono text-sm text-[#C9A89B]">
                    Lấy từ thư viện ảnh hoặc thẻ nhớ.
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
              className="min-h-12 rounded-full border border-[#F6E9D7]/30 bg-transparent px-3 font-mono text-sm text-[#F6E9D7] transition-colors hover:border-[#F6E9D7]/70 disabled:opacity-45"
            >
              Hẹn giờ <strong className="font-bold">{settings.countdownSeconds}s</strong>
            </button>

            <button
              type="button"
              disabled={isShooting}
              onClick={() => {
                setInputMode('camera');
                setCameraCheckOpen(inputMode === 'upload' || !cameraCheckOpen);
              }}
              aria-expanded={cameraCheckOpen && inputMode === 'camera'}
              aria-controls="camera-check-panel"
              className="min-h-12 rounded-full border border-[#F6E9D7]/30 bg-transparent px-2 font-mono text-sm leading-tight text-[#F6E9D7] transition-colors hover:border-[#F6E9D7]/70 disabled:opacity-45"
            >
              Kiểm tra máy ảnh
            </button>

            <button
              type="button"
              onClick={() =>
                onUpdateSettings({ mirrorPreview: !settings.mirrorPreview })
              }
              className={`min-h-12 rounded-full border px-3 font-mono text-sm font-semibold transition-colors ${
                settings.mirrorPreview
                  ? 'border-2 border-[#F6E9D7] bg-[#24090A] text-[#F6E9D7]'
                  : 'border-[#F6E9D7]/30 text-[#C9A89B] hover:border-[#F6E9D7]/60'
              }`}
            >
              Lật gương · {settings.mirrorPreview ? 'Bật' : 'Tắt'}
            </button>
          </div>

          {cameraCheckOpen && inputMode === 'camera' && (
            <section id="camera-check-panel" aria-label="Kết quả kiểm tra máy ảnh" className="space-y-3 rounded-xl border border-[#F6E9D7]/30 bg-[#25090A] p-3 text-sm text-[#F6E9D7]">
              <div role="status" className="space-y-1">
                <p className="font-bold">{CAMERA_STATUS_TEXT[cameraStatus]}</p>
                {cameraIsReady && (
                  <p className="break-words text-[#DFC4B8]">
                    {cameraSignal.label} · {cameraSignal.width} × {cameraSignal.height} px
                    {cameraSignal.frameRate ? ` · ${Math.round(cameraSignal.frameRate)} hình/giây` : ''}
                  </p>
                )}
                {cameraIsReady && settings.selectedCameraId && (
                  <p className="text-[#F2D398]">
                    {cameraSignal.deviceId === settings.selectedCameraId ? 'Đúng thiết bị đã chọn.' : 'Trình duyệt chưa cung cấp ID nguồn. Hãy đối chiếu hình trực tiếp.'}
                  </p>
                )}
                {cameraError && <p className="text-[#F5B7B1]">{cameraError}</p>}
              </div>
              <label className="block space-y-1.5">
                <span className="block font-medium">Nguồn máy ảnh</span>
                <select
                  value={settings.selectedCameraId}
                  disabled={isShooting}
                  onChange={(event) => onUpdateSettings({ selectedCameraId: event.target.value })}
                  className="min-h-12 w-full rounded-lg border border-[#F6E9D7]/30 bg-[#340E0F] px-3 text-base"
                >
                  <option value="">Tự chọn</option>
                  {selectedCameraMissing && <option value={settings.selectedCameraId}>Máy ảnh đã lưu</option>}
                  {devices.map((device) => <option key={device.deviceId} value={device.deviceId}>{device.label}</option>)}
                </select>
              </label>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={refreshDevices} className="min-h-12 rounded-lg border border-[#F6E9D7]/35 px-3 font-medium">
                  Dò thiết bị
                </button>
                <button type="button" disabled={isShooting} onClick={startCamera} className="min-h-12 rounded-lg border border-[#F6E9D7]/35 px-3 font-medium disabled:opacity-40">
                  Kết nối lại
                </button>
                <button
                  type="button"
                  disabled={!cameraIsReady || isShooting}
                  onClick={() => {
                    const photo = captureFrame(settings.mirrorCaptured);
                    if (photo) setCameraTestShot(photo);
                    else showToast('Chưa đọc được khung hình để chụp thử.');
                  }}
                  className="min-h-12 rounded-lg bg-[#F6E9D7] px-3 font-bold text-[#3A1111] disabled:opacity-40"
                >
                  Chụp thử
                </button>
              </div>
              {cameraTestShot ? (
                <img src={cameraTestShot} alt="Ảnh thử từ nguồn máy ảnh đang dùng" className="max-h-48 w-full rounded-lg object-contain" />
              ) : (
                <p className="text-[#DFC4B8]">Đưa tay trước ống kính bạn muốn dùng, xem hình có đổi rồi bấm Chụp thử.</p>
              )}
            </section>
          )}

          {/* Primary Cream Shutter Pill Row: [ ● SNAP 4-SHOT STRIP ] [ SNAP 1 ] */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleSnapFourStrip}
              disabled={!isShooting && !cameraIsReady}
              className="inline-flex min-h-14 flex-1 items-center justify-center gap-2.5 rounded-full bg-[#F6E9D7] px-3 font-mono text-base font-bold text-[#3A1111] shadow-md transition-transform duration-150 hover:bg-[#FFF5E8] active:scale-[0.98] disabled:opacity-40"
            >
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#B93A32]"
              />
              <span>{isShooting ? 'Dừng chụp' : 'Chụp 4 kiểu'}</span>
            </button>

            <button
              type="button"
              disabled={isShooting || cameraStatus !== 'ready'}
              onClick={handleSnapOne}
              className="min-h-14 shrink-0 rounded-full border border-[#F6E9D7]/45 bg-transparent px-4 font-mono text-base font-bold whitespace-nowrap text-[#F6E9D7] transition-colors hover:border-[#F6E9D7] hover:bg-[#F6E9D7]/10 disabled:opacity-40"
            >
              Chụp 1
            </button>
          </div>

          {/* Bottom Strip Frames Selector (+ 1, + 2, + 3, + 4) */}
          <div className="pt-1">
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 font-mono text-sm">
              <span className="font-bold tracking-[0.12em] text-[#F6E9D7] uppercase">
                4 ô ảnh
              </span>
              <span className="text-[#DFC4B8]">
                Chạm một ô để chụp lại hoặc thay ảnh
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
                    aria-label={`Chọn ảnh ${idx + 1}`}
                    aria-pressed={isSelected}
                    className={`group relative aspect-[4/3] min-h-12 overflow-hidden rounded-xl transition-all ${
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
                          alt={`Ảnh ${idx + 1}`}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                          style={{ filter: activeFilterSpec.cssFilter }}
                        />
                        <span className="absolute right-1 bottom-1 rounded bg-black/65 px-1.5 py-0.5 font-mono text-sm text-[#F6E9D7]">
                          {idx + 1}
                        </span>
                      </>
                    ) : (
                      <div className="flex h-full w-full items-center justify-center font-mono text-sm text-[#DFC4B8]">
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
              <p className="mt-2 font-mono text-sm text-[#F2D398]">{toast}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              editorRef.current?.focus({ preventScroll: true });
              editorRef.current?.scrollIntoView({ block: 'start' });
            }}
            className="studio-edit-jump inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-[#F6E9D7]/45 px-4 text-base font-bold text-[#F6E9D7] hover:bg-[#F6E9D7]/10"
          >
            Chỉnh và lưu ảnh <ArrowDown className="h-4 w-4" />
          </button>
        </div>

        {/* ============================================================
            COLUMN 2 (Center ~24%): Live Vertical Print Preview Chamber
           ============================================================ */}
        <div className="studio-preview flex min-w-0 flex-col items-center rounded-[24px] border border-[#F6E9D7]/24 bg-[#340E0F]/80 p-4">
          <div className="relative flex w-full flex-1 items-center justify-center py-1">
            {(filledCount === 0 && sharedRecord) || livePreview ? (
              <div className="relative max-w-full">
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
                  alt={previewFormat === 'strip' ? 'Dải ảnh xem trước' : 'Bản in xem trước, hai dải ảnh'}
                  referrerPolicy="no-referrer"
                  className="max-h-[min(64dvh,640px)] w-auto rounded-[4px] shadow-[0_18px_40px_rgba(0,0,0,0.55)]"
                />

                {/* Clickable transparent slot overlays on Single Strip Preview */}
                {previewFormat === 'strip' && !(filledCount === 0 && sharedRecord) && (
                  <div className="absolute inset-0">
                    {getPreviewPhotoSlots(frameId).map((bounds, slotIdx) => (
                      <button
                        key={slotIdx}
                        type="button"
                        onClick={() => {
                          setSelectedSlot(slotIdx);
                          showToast(`Đã chọn ô ${slotIdx + 1}. Bấm Chụp 1 hoặc tải ảnh lên.`);
                        }}
                        aria-label={`Chọn ô ảnh ${slotIdx + 1}`}
                        style={bounds}
                        className={`absolute rounded transition-all ${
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
              <div className="flex h-[min(64dvh,640px)] w-full max-w-44 items-center justify-center rounded border border-[#F6E9D7]/20 px-3 text-center font-mono text-sm text-[#DFC4B8]">
                Đang ráp dải ảnh…
              </div>
            )}
          </div>

          <p className="mt-3 text-center font-mono text-sm leading-relaxed text-[#C9A89B]">
            {previewFormat === 'strip'
              ? 'Chạm vào một ô trên dải ảnh để chỉnh.'
              : 'Bản in 4×6 · Hai dải, mỗi dải 4 tấm'}
          </p>
          <button
            type="button"
            disabled={!livePreview && !sharedRecord}
            onClick={openLargePreview}
            className="mt-2 inline-flex min-h-12 items-center gap-2 rounded-full border border-[#F6E9D7]/40 px-4 text-sm font-bold text-[#F6E9D7] hover:bg-[#F6E9D7]/10 disabled:opacity-40"
          >
            <Maximize2 className="h-4 w-4" /> Xem lớn
          </button>
        </div>

        {/* ============================================================
            COLUMN 3 (Right ~34%): 4-Step Studio Panel (TEMPLATE / LOOK / TEXT / SAVE)
           ============================================================ */}
        <div ref={editorRef} tabIndex={-1} aria-label="Chỉnh và lưu ảnh" className="studio-editor flex min-w-0 scroll-mt-4 flex-col rounded-[24px] border border-[#F6E9D7]/24 bg-[#340E0F]/80 p-4 focus:outline-none sm:p-5">
          {/* Top 4-Step Numbered Stepper */}
          <div>
            <div className="mb-5 flex items-center justify-between px-1">
              {(
                [
                  { num: 1 as RightStep, label: 'Khung' },
                  { num: 2 as RightStep, label: 'Màu' },
                  { num: 3 as RightStep, label: 'Chữ' },
                  { num: 4 as RightStep, label: 'Lưu' },
                ]
              ).map((step, idx) => {
                const active = rightStep === step.num;
                const done = rightStep > step.num;
                return (
                  <div key={step.num} className="flex flex-1 items-center last:flex-none">
                    <button
                      type="button"
                      onClick={() => goToStep(step.num)}
                      aria-current={active ? 'step' : undefined}
                      className="flex min-h-12 min-w-12 flex-col items-center gap-1.5 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2"
                    >
                      <span
                        className={`flex h-12 w-12 items-center justify-center rounded-full border font-mono text-base font-bold transition-colors ${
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
                        className={`font-mono text-sm tracking-[0.14em] ${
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
                {/* Dashed Khung Canva riêng Box */}
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-dashed border-[#F6E9D7]/32 bg-[#2B0A0B]/70 px-3.5 py-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#C82841] text-[#FFF5EA]">
                      <Sparkles className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold leading-snug text-[#F6E9D7]">
                        Khung Canva
                      </p>
                      <p className="text-sm leading-snug text-[#DFC4B8]">
                        {settings.customFrameDataUrl
                          ? 'Đã tải khung PNG'
                          : 'PNG trong suốt 2×6'}
                      </p>
                    </div>
                  </div>

                  {settings.customFrameDataUrl ? (
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setFrameId('custom')}
                        className={`min-h-12 rounded-full border px-3 font-mono text-sm font-bold uppercase ${
                          frameId === 'custom'
                            ? 'border-[#F6E9D7] bg-[#F6E9D7] text-[#3A1111]'
                            : 'border-[#F6E9D7]/40 text-[#F6E9D7]'
                        }`}
                      >
                        Dùng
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
                        className="min-h-12 rounded-full border border-[#F6E9D7]/25 px-2.5 font-mono text-sm text-[#DFC4B8] hover:text-white"
                      >
                        ×
                      </button>
                    </div>
                  ) : (
                    <label className="inline-flex min-h-12 shrink-0 cursor-pointer items-center gap-1 rounded-full border border-[#F6E9D7]/45 px-3.5 font-mono text-sm font-bold tracking-wider text-[#F6E9D7] uppercase transition-colors hover:bg-[#F6E9D7]/10">
                      <Upload className="h-3 w-3" />
                      <span>Tải lên</span>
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
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-sm font-bold tracking-[0.12em] text-[#F6E9D7] uppercase">
                    Chọn khung ảnh
                  </span>

                  <div className="inline-flex rounded-full border border-[#F6E9D7]/30 bg-[#29090A] p-0.5 font-mono text-sm">
                    <button
                      type="button"
                      onClick={() => setPreviewFormat('strip')}
                      className={`min-h-12 rounded-full px-3 font-semibold transition-colors ${
                        previewFormat === 'strip'
                          ? 'bg-[#F6E9D7] text-[#3A1111]'
                          : 'text-[#C9A89B] hover:text-[#F6E9D7]'
                      }`}
                    >
                      Dải 2×6
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewFormat('print')}
                      className={`min-h-12 rounded-full px-3 font-semibold transition-colors ${
                        previewFormat === 'print'
                          ? 'bg-[#F6E9D7] text-[#3A1111]'
                          : 'text-[#C9A89B] hover:text-[#F6E9D7]'
                      }`}
                    >
                      Bản in 4×6
                    </button>
                  </div>
                </div>

                {/* 3-Column Scrollable Strip Template Cards Grid (matching screenshot!) */}
                <div className="studio-templates grid grid-cols-[repeat(auto-fit,minmax(120px,1fr))] gap-2.5">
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

                        <span className="mt-1.5 text-sm font-bold leading-snug text-[#F6E9D7]">
                          {theme.name}
                        </span>
                        <span className="mt-0.5 line-clamp-2 text-sm leading-tight text-[#C9A89B]">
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
                  <span className="font-mono text-sm font-bold tracking-[0.12em] text-[#F6E9D7] uppercase">
                    Màu phim
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !grainEnabled;
                      setGrainEnabled(next);
                      onUpdateSettings({ grainEnabled: next });
                    }}
                    className={`min-h-12 rounded-full border px-3 font-mono text-sm font-semibold transition-colors ${
                      grainEnabled
                        ? 'border-[#F6E9D7] bg-[#F6E9D7] text-[#3A1111]'
                        : 'border-[#F6E9D7]/30 text-[#DFC4B8]'
                    }`}
                  >
                    Hạt phim · {grainEnabled ? 'Bật' : 'Tắt'}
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
                            <p className="truncate text-sm font-bold text-[#F6E9D7]">
                              {f.name}
                            </p>
                            <p className="text-sm leading-snug text-[#DFC4B8]">
                              {f.shortNote}
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 font-mono text-sm text-[#E6C896]">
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
                <span className="block font-mono text-sm font-bold tracking-[0.12em] text-[#F6E9D7] uppercase">
                  Tên sự kiện
                </span>

                <div className="space-y-1">
                  <label className="block font-mono text-sm text-[#C9A89B]">
                    Tên sự kiện
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={settings.eventTitle}
                    onChange={(e) => onUpdateSettings({ eventTitle: e.target.value })}
                    className="min-h-12 w-full rounded-xl border border-[#F6E9D7]/25 bg-[#25090A] px-3 text-base text-[#F6E9D7] focus:border-[#F6E9D7] focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block font-mono text-sm text-[#C9A89B]">
                    Dòng chữ bên dưới
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={settings.eventSubtitle}
                    onChange={(e) =>
                      onUpdateSettings({ eventSubtitle: e.target.value })
                    }
                    className="min-h-12 w-full rounded-xl border border-[#F6E9D7]/25 bg-[#25090A] px-3 text-base text-[#F6E9D7] focus:border-[#F6E9D7] focus:outline-none"
                  />
                </div>

                <p className="text-sm leading-relaxed text-[#DFC4B8]">
                  Tên sự kiện và dòng chữ bên dưới hiện ở trang chủ và trang nhận ảnh. Chữ in trên khung theo thiết kế gốc.
                </p>

              </div>
            )}

            {/* STEP 4: SAVE & INSTANT QR SHARE */}
            {rightStep === 4 && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-sm font-bold tracking-[0.12em] text-[#F6E9D7] uppercase">
                    Mã QR và bản in
                  </span>
                  <span className="font-mono text-sm text-[#E6C896] tabular-nums">
                    {filledCount}/4 ảnh
                  </span>
                </div>

                {/* High-Contrast Cream QR Code Card */}
                <div className="flex flex-col items-center rounded-2xl bg-[#FAF3E8] p-4 text-center text-[#3A1111]">
                  {isPublishing ? (
                    <div className="flex h-40 flex-col items-center justify-center gap-2">
                      <Loader2 className="h-6 w-6 animate-spin text-[#6D1123]" />
                      <span className="font-mono text-sm font-semibold">
                        Đang tạo mã QR…
                      </span>
                    </div>
                  ) : qrDataUrl ? (
                    <>
                      <img
                        src={qrDataUrl}
                        alt="Mã QR để tải ảnh về điện thoại"
                        referrerPolicy="no-referrer"
                        className="aspect-square w-44 max-w-full object-contain"
                      />
                      <p className="mt-2 font-mono text-sm font-bold tracking-wide text-[#5C1020]">
                        Quét mã lấy ảnh. Gửi nhóm chấm độ bá khí.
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
                              showToast('Không sao chép được đường dẫn.');
                            }
                          }}
                          className="mt-2 inline-flex min-h-12 items-center gap-1.5 rounded-full border border-[#3A1111]/20 px-3 font-mono text-sm font-bold text-[#3A1111] hover:bg-[#3A1111]/10"
                        >
                          {copied ? (
                            <>
                              <Check className="h-3 w-3" />
                              <span>Đã sao chép</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              <span>Sao chép đường dẫn</span>
                            </>
                          )}
                        </button>
                      )}
                    </>
                  ) : (
                    <div className="flex min-h-40 flex-col items-center justify-center gap-3 px-2">
                      <p className="font-mono text-sm text-[#6B3B40]">
                        {filledCount === 0
                          ? 'Chưa có ảnh. Chụp, tải ảnh lên hoặc thử với ảnh mẫu.'
                          : 'Tạo mã QR để khách lấy ảnh về điện thoại.'}
                      </p>
                      <button
                        type="button"
                        disabled={filledCount === 0}
                        onClick={publishStripForQr}
                        className="min-h-12 rounded-full bg-[#6D1123] px-4 font-mono text-sm font-bold text-[#FAF3E8] disabled:opacity-40"
                      >
                        Tạo mã QR
                      </button>
                    </div>
                  )}
                </div>

                {publishError && (
                  <p className="font-mono text-sm text-[#F5B7B1]">{publishError}</p>
                )}

                {/* Direct iPad Share / Save / 4x6 Print Buttons */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={!hasPhotos}
                    onClick={() => withExportSource('strip', async (src) => {
                      const res = await shareOrDownloadImage(
                        src,
                        `noir-noel-${sharedRecord?.id || 'strip'}.jpg`,
                        settings.eventTitle
                      );
                      if (res === 'shared') showToast('Đã chia sẻ ảnh.');
                      else if (res === 'downloaded') showToast('Đã tải dải ảnh về.');
                    })}
                    className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#F6E9D7] px-3 font-mono text-sm font-bold text-[#3A1111] hover:bg-white disabled:opacity-40"
                  >
                    <Share className="h-3.5 w-3.5" />
                    <span>Chia sẻ</span>
                  </button>

                  <button
                    type="button"
                    disabled={!hasPhotos}
                    onClick={() => withExportSource('print', onPrintSheet)}
                    className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-[#F6E9D7]/45 px-3 font-mono text-sm font-bold text-[#F6E9D7] hover:bg-[#F6E9D7]/10 disabled:opacity-40"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    <span>In 4×6</span>
                  </button>

                  <button
                    type="button"
                    disabled={!hasPhotos}
                    onClick={() => withExportSource('strip', (src) =>
                      triggerFileDownload(src, `noir-noel-${sharedRecord?.id || 'strip'}.jpg`)
                    )}
                    className="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-full border border-[#F6E9D7]/28 px-3 font-mono text-sm text-[#DFC4B8] hover:border-[#F6E9D7] hover:text-[#F6E9D7] disabled:opacity-40"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Lưu 2×6</span>
                  </button>

                  <button
                    type="button"
                    disabled={!hasPhotos}
                    onClick={() => withExportSource('print', (src) =>
                      triggerFileDownload(src, `noir-noel-${sharedRecord?.id || 'print'}-10x15cm.jpg`)
                    )}
                    className="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-full border border-[#F6E9D7]/28 px-3 font-mono text-sm text-[#DFC4B8] hover:border-[#F6E9D7] hover:text-[#F6E9D7] disabled:opacity-40"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Lưu 4×6</span>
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
                className="min-h-12 px-2 font-mono text-sm text-[#DFC4B8] hover:text-[#F6E9D7]"
              >
                ← Quay lại
              </button>
            ) : (
              <span className="font-mono text-sm text-[#C9A89B]">
                {filledCount}/4 ảnh
              </span>
            )}

            {rightStep < 4 ? (
              <button
                type="button"
                onClick={() => goToStep((rightStep + 1) as RightStep)}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#F6E9D7] px-6 font-mono text-sm font-bold tracking-[0.12em] whitespace-nowrap text-[#3A1111] uppercase shadow-md transition-transform duration-150 hover:bg-[#FFF5E8] active:scale-[0.98]"
              >
                <span>
                  {rightStep === 1
                    ? 'Chọn màu'
                    : rightStep === 2
                      ? 'Chỉnh chữ'
                      : 'Lưu ảnh'}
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
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#F6E9D7] px-6 font-mono text-sm font-bold tracking-[0.12em] whitespace-nowrap text-[#3A1111] uppercase shadow-md hover:bg-[#FFF5E8]"
              >
                <span>Khách tiếp theo</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
      <dialog
        ref={previewDialogRef}
        aria-labelledby="large-photo-preview-title"
        onClose={() => setLargePreviewSrc('')}
        className="m-auto max-h-[94dvh] w-[min(94vw,56rem)] overflow-y-auto rounded-2xl border border-[#F6E9D7]/35 bg-[#340E0F] text-[#F6E9D7] backdrop:bg-black/75"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-[#F6E9D7]/20 bg-[#340E0F] px-4 py-2">
          <h2 id="large-photo-preview-title" className="text-base font-bold">
            {previewFormat === 'strip' ? 'Dải ảnh 2×6' : 'Bản in 4×6'}
          </h2>
          <button type="button" onClick={() => previewDialogRef.current?.close()} className="min-h-12 rounded-full border border-[#F6E9D7]/45 px-4 text-sm font-bold">
            Đóng
          </button>
        </div>
        <div className="p-4">
          {largePreviewSrc ? (
            <img src={largePreviewSrc} alt="Ảnh xem ở kích thước lớn" className={`mx-auto w-full rounded-sm ${previewFormat === 'strip' ? 'max-w-lg' : ''}`} />
          ) : (
            <p role="status" className="p-8 text-center">Đang ghép ảnh rõ nét…</p>
          )}
        </div>
      </dialog>
    </section>
  );
}
