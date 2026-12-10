import {
  Camera,
  Download,
  Lock,
  Printer,
  QrCode,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { BoothSettings, SharedStripRecord } from '../types/booth';
import { triggerFileDownload } from '../utils/shareActions';

interface HostDrawerProps {
  open: boolean;
  initialTab: 'settings' | 'gallery';
  settings: BoothSettings;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<BoothSettings>) => void;
  onOpenStripQr: (strip: SharedStripRecord) => void;
  onPrintStripUrl: (printUrl: string) => void;
}

interface SimpleCameraOption {
  deviceId: string;
  label: string;
}

export function HostDrawer({
  open,
  initialTab,
  settings,
  onClose,
  onUpdateSettings,
  onOpenStripQr,
  onPrintStripUrl,
}: HostDrawerProps) {
  const [tab, setTab] = useState<'settings' | 'gallery'>(initialTab);
  const [pinInput, setPinInput] = useState('');
  const [unlocked, setUnlocked] = useState(!settings.hostPin);
  const [pinError, setPinError] = useState('');

  const [cameras, setCameras] = useState<SimpleCameraOption[]>([]);
  const [strips, setStrips] = useState<SharedStripRecord[]>([]);
  const [loadingGallery, setLoadingGallery] = useState(false);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setUnlocked(!settings.hostPin);
      setPinInput('');
      setPinError('');
    }
  }, [open, initialTab, settings.hostPin]);

  const loadCameras = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      const vids = all
        .filter((d) => d.kind === 'videoinput')
        .map((d, idx) => ({
          deviceId: d.deviceId,
          label: d.label || `Camera ${idx + 1} (Grant permission for full name)`,
        }));
      setCameras(vids);
    } catch {
      // Ignore camera listing errors
    }
  }, []);

  const loadGallery = useCallback(async () => {
    setLoadingGallery(true);
    try {
      const res = await fetch('/api/strips');
      if (res.ok) {
        const data = (await res.json()) as { strips: SharedStripRecord[] };
        setStrips(data.strips || []);
      }
    } catch {
      // Keep current list
    } finally {
      setLoadingGallery(false);
    }
  }, []);

  useEffect(() => {
    if (!open || !unlocked) return;
    loadCameras();
    loadGallery();
  }, [open, unlocked, loadCameras, loadGallery]);

  const handleDeleteStrip = async (id: string) => {
    try {
      const res = await fetch(`/api/strips/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setStrips((prev) => prev.filter((item) => item.id !== id));
      }
    } catch {
      // Ignore delete error
    }
  };

  const handleUploadCustomFrame = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateSettings({
          customFrameDataUrl: reader.result,
          defaultFrameId: 'custom',
        });
      }
    };
    reader.readAsDataURL(file);
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#24060C]/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Host Controls and Event Gallery"
    >
      <div className="flex h-full w-full max-w-lg flex-col border-l-[3px] border-[#4A0B18] bg-[#FAF4EC] text-[#2D0A11] shadow-2xl">
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-[#4A0B18]/15 bg-[#660E20] px-6 py-4 text-[#FAF5EE]">
          <h2
            className="text-xl font-bold"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Host Studio
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Host Studio"
            className="inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl border border-[#FAF5EE]/25 text-[#FAF5EE] transition-colors hover:bg-[#7D1328]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Optional Host PIN Gate */}
        {!unlocked ? (
          <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
            <Lock className="h-7 w-7 text-[#660E20]" />
            <h3
              className="mt-3 text-xl font-bold text-[#2D0A11]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Enter Host PIN
            </h3>
            <p className="mt-1 text-xs text-[#6A454C]">
              Settings are locked so event guests stay in the booth flow.
            </p>
            <form
              className="mt-5 flex w-full max-w-xs flex-col gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                if (pinInput.trim() === settings.hostPin.trim()) {
                  setUnlocked(true);
                  setPinError('');
                } else {
                  setPinError('Incorrect PIN. Try again.');
                }
              }}
            >
              <input
                type="password"
                inputMode="numeric"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="4-digit PIN"
                className="min-h-[48px] rounded-xl border-2 border-[#4A0B18]/20 bg-white px-4 text-center font-mono text-lg tracking-[0.25em] text-[#2D0A11] focus:border-[#660E20] focus:outline-none"
              />
              {pinError && <p className="text-xs text-[#8F1D32]">{pinError}</p>}
              <button
                type="submit"
                className="min-h-[48px] rounded-xl bg-[#660E20] text-sm font-bold text-[#FAF5EE] hover:bg-[#7D1328]"
              >
                Unlock Host Studio
              </button>
            </form>
          </div>
        ) : (
          <>
            {/* Clean Underline Tab Bar */}
            <div className="flex items-center gap-6 border-b border-[#4A0B18]/12 bg-[#F3E9DD] px-6">
              <button
                type="button"
                onClick={() => setTab('settings')}
                className={`min-h-[46px] border-b-2 text-xs font-bold tracking-[0.12em] whitespace-nowrap uppercase transition-colors ${
                  tab === 'settings'
                    ? 'border-[#660E20] text-[#660E20]'
                    : 'border-transparent text-[#7A565D] hover:text-[#2D0A11]'
                }`}
              >
                Booth Settings
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('gallery');
                  loadGallery();
                }}
                className={`min-h-[46px] border-b-2 text-xs font-bold tracking-[0.12em] whitespace-nowrap uppercase transition-colors ${
                  tab === 'gallery'
                    ? 'border-[#660E20] text-[#660E20]'
                    : 'border-transparent text-[#7A565D] hover:text-[#2D0A11]'
                }`}
              >
                Event Gallery ({strips.length})
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto px-6 py-5">
              {tab === 'settings' ? (
                <div className="space-y-6">
                  {/* External Camera Section */}
                  <section className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-[#660E20]">
                        External &amp; iPad Camera
                      </h3>
                      <button
                        type="button"
                        onClick={loadCameras}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#4A0B18]/18 bg-white px-2.5 text-xs font-semibold text-[#660E20] hover:bg-[#F3E9DD]"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>Refresh</span>
                      </button>
                    </div>

                    <select
                      value={settings.selectedCameraId}
                      onChange={(e) =>
                        onUpdateSettings({ selectedCameraId: e.target.value })
                      }
                      className="min-h-[46px] w-full rounded-xl border border-[#4A0B18]/20 bg-white px-3.5 text-sm text-[#2D0A11] focus:border-[#660E20] focus:outline-none"
                    >
                      <option value="">
                        Auto-detect (External USB or Front Camera)
                      </option>
                      {cameras.map((cam) => (
                        <option key={cam.deviceId} value={cam.deviceId}>
                          {cam.label}
                        </option>
                      ))}
                    </select>

                    <p className="text-xs leading-relaxed text-[#6F4D53]">
                      Connect your DSLR or mirrorless camera to the iPad via a USB-C
                      UVC / HDMI capture card (iPadOS 17+) and select it above.
                    </p>

                    <div className="grid grid-cols-2 gap-2.5 pt-1">
                      <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl border border-[#4A0B18]/15 bg-white px-3.5 text-xs font-medium">
                        <span>Mirror live preview</span>
                        <input
                          type="checkbox"
                          checked={settings.mirrorPreview}
                          onChange={(e) =>
                            onUpdateSettings({ mirrorPreview: e.target.checked })
                          }
                          className="h-4 w-4 accent-[#660E20]"
                        />
                      </label>

                      <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl border border-[#4A0B18]/15 bg-white px-3.5 text-xs font-medium">
                        <span>Mirror saved photo</span>
                        <input
                          type="checkbox"
                          checked={settings.mirrorCaptured}
                          onChange={(e) =>
                            onUpdateSettings({ mirrorCaptured: e.target.checked })
                          }
                          className="h-4 w-4 accent-[#660E20]"
                        />
                      </label>
                    </div>
                  </section>

                  <hr className="border-[#4A0B18]/12" />

                  {/* Editable Christmas Event Copy */}
                  <section className="space-y-3">
                    <h3 className="text-sm font-bold text-[#660E20]">
                      Event Text on Strips &amp; Booth Sign
                    </h3>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-[#6A454C]">
                        Event Headline
                      </label>
                      <input
                        type="text"
                        maxLength={60}
                        value={settings.eventTitle}
                        onChange={(e) =>
                          onUpdateSettings({ eventTitle: e.target.value })
                        }
                        placeholder="ĐÔNG KHÔNG EM?"
                        className="min-h-[44px] w-full rounded-xl border border-[#4A0B18]/20 bg-white px-3.5 text-sm text-[#2D0A11] focus:border-[#660E20] focus:outline-none"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-[#6A454C]">
                        Event Subtitle
                      </label>
                      <input
                        type="text"
                        maxLength={60}
                        value={settings.eventSubtitle}
                        onChange={(e) =>
                          onUpdateSettings({ eventSubtitle: e.target.value })
                        }
                        placeholder="COFFEE & SINGING"
                        className="min-h-[44px] w-full rounded-xl border border-[#4A0B18]/20 bg-white px-3.5 text-sm text-[#2D0A11] focus:border-[#660E20] focus:outline-none"
                      />
                    </div>

                    <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl border border-[#4A0B18]/15 bg-white px-3.5 text-xs font-medium">
                      <span>Use each frame&apos;s built-in holiday quote</span>
                      <input
                        type="checkbox"
                        checked={settings.useFrameDefaultTagline}
                        onChange={(e) =>
                          onUpdateSettings({
                            useFrameDefaultTagline: e.target.checked,
                          })
                        }
                        className="h-4 w-4 accent-[#660E20]"
                      />
                    </label>

                    {!settings.useFrameDefaultTagline && (
                      <div className="space-y-1.5">
                        <label className="block text-xs font-medium text-[#6A454C]">
                          Custom Footer Tagline
                        </label>
                        <input
                          type="text"
                          maxLength={70}
                          value={settings.footerTagline}
                          onChange={(e) =>
                            onUpdateSettings({ footerTagline: e.target.value })
                          }
                          placeholder="Đông lạnh nhưng ấm lòng!"
                          className="min-h-[44px] w-full rounded-xl border border-[#4A0B18]/20 bg-white px-3.5 text-sm text-[#2D0A11] focus:border-[#660E20] focus:outline-none"
                        />
                      </div>
                    )}
                  </section>

                  <hr className="border-[#4A0B18]/12" />

                  {/* Custom Canva PNG Frame Overlay */}
                  <section className="space-y-3">
                    <h3 className="text-sm font-bold text-[#660E20]">
                      Custom Canva Frame PNG
                    </h3>
                    <p className="text-xs leading-relaxed text-[#6F4D53]">
                      Drop in a transparent 2×6&quot; vertical PNG (600 × 1765 px ratio)
                      exported directly from Canva to use your exact custom artwork.
                    </p>

                    <div className="flex items-center gap-2.5">
                      <label className="inline-flex min-h-[46px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#660E20]/40 bg-white px-4 text-xs font-bold text-[#660E20] hover:bg-[#F3E9DD]">
                        <Upload className="h-4 w-4" />
                        <span>
                          {settings.customFrameDataUrl
                            ? 'Replace Custom PNG Frame'
                            : 'Upload Transparent PNG Frame'}
                        </span>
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

                      {settings.customFrameDataUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateSettings({
                              customFrameDataUrl: null,
                              defaultFrameId: 'bordeaux-santa',
                            })
                          }
                          className="min-h-[46px] rounded-xl border border-[#660E20]/25 bg-white px-3.5 text-xs font-semibold text-[#8F1D32] hover:bg-[#FBECEF]"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </section>

                  <hr className="border-[#4A0B18]/12" />

                  {/* Optional Host Passcode */}
                  <section className="space-y-2">
                    <h3 className="text-sm font-bold text-[#660E20]">
                      Kiosk Lock PIN (Optional)
                    </h3>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={8}
                      value={settings.hostPin}
                      onChange={(e) =>
                        onUpdateSettings({
                          hostPin: e.target.value.replace(/\D/g, ''),
                        })
                      }
                      placeholder="Leave blank for open access"
                      className="min-h-[44px] w-full rounded-xl border border-[#4A0B18]/20 bg-white px-3.5 font-mono text-sm text-[#2D0A11] focus:border-[#660E20] focus:outline-none"
                    />
                  </section>
                </div>
              ) : (
                /* Event Gallery Tab */
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-[#6F4D53]">
                      Every captured guest strip from this event.
                    </p>
                    <button
                      type="button"
                      onClick={loadGallery}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#4A0B18]/18 bg-white px-2.5 text-xs font-semibold text-[#660E20] hover:bg-[#F3E9DD]"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Refresh</span>
                    </button>
                  </div>

                  {loadingGallery ? (
                    <p className="py-10 text-center text-sm text-[#6F4D53]">
                      Loading gallery...
                    </p>
                  ) : strips.length === 0 ? (
                    <div className="flex flex-col items-center gap-2 rounded-2xl border border-[#4A0B18]/12 bg-white py-12 text-center">
                      <Camera className="h-7 w-7 text-[#9B7A80]" />
                      <p className="text-sm font-bold text-[#2D0A11]">
                        No strips captured yet
                      </p>
                      <p className="max-w-xs text-xs text-[#6F4D53]">
                        Finished guest strips appear here for instant QR re-sharing
                        and 4×6 reprinting.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {strips.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center gap-4 rounded-xl border border-[#4A0B18]/15 bg-white p-3"
                        >
                          <img
                            src={item.stripUrl}
                            alt={`Event strip ${item.id}`}
                            referrerPolicy="no-referrer"
                            className="h-28 w-10 shrink-0 rounded-[2px] border border-black/10 object-cover"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-bold text-[#2D0A11]">
                              {item.eventTitle}
                            </p>
                            <p className="mt-0.5 text-xs text-[#6F4D53]">
                              {item.frameName} · {item.filterName}
                            </p>
                            <p className="mt-0.5 font-mono text-[11px] text-[#8F6B71] tabular-nums">
                              {new Date(item.createdAt).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </p>
                            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  onOpenStripQr(item);
                                  onClose();
                                }}
                                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[#660E20] px-2.5 text-xs font-semibold text-[#FAF5EE] hover:bg-[#7D1328]"
                              >
                                <QrCode className="h-3.5 w-3.5" />
                                <span>QR</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onPrintStripUrl(item.printUrl)}
                                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#4A0B18]/18 bg-[#FAF4EC] px-2.5 text-xs font-semibold text-[#2D0A11] hover:border-[#660E20]"
                              >
                                <Printer className="h-3.5 w-3.5 text-[#660E20]" />
                                <span>Print</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  triggerFileDownload(
                                    `${item.stripUrl}?download=1`,
                                    `noir-noel-${item.id}.jpg`
                                  )
                                }
                                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#4A0B18]/18 bg-[#FAF4EC] px-2.5 text-xs text-[#2D0A11] hover:border-[#660E20]"
                              >
                                <Download className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteStrip(item.id)}
                                aria-label="Delete strip"
                                className="inline-flex min-h-[34px] items-center justify-center rounded-lg border border-[#4A0B18]/12 px-2 text-xs text-[#8F6B71] hover:text-[#8F1D32]"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
