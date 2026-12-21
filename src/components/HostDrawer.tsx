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
import { BoothSettings, getStripStyleLabel, SharedStripRecord } from '../types/booth';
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
          label: d.label || `Máy ảnh ${idx + 1} (cấp quyền để xem tên)`,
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
      aria-label="Cài đặt và thư viện ảnh"
    >
      <div className="flex h-full w-full max-w-lg flex-col border-l-[3px] border-[#4A0B18] bg-[#FAF4EC] text-[#2D0A11] shadow-2xl">
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-[#4A0B18]/15 bg-[#660E20] px-6 py-4 text-[#FAF5EE]">
          <h2
            className="text-xl font-bold"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Quản lý buồng chụp
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bảng cài đặt"
            className="inline-flex min-h-12 min-w-12 items-center justify-center rounded-xl border border-[#FAF5EE]/25 text-[#FAF5EE] transition-colors hover:bg-[#7D1328]"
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
              Nhập mã PIN
            </h3>
            <p className="mt-1 text-sm text-[#6A454C]">
              Bảng cài đặt dành cho người phụ trách buồng chụp.
            </p>
            <form
              className="mt-5 flex w-full max-w-xs flex-col gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                if (pinInput.trim() === settings.hostPin.trim()) {
                  setUnlocked(true);
                  setPinError('');
                } else {
                  setPinError('Mã PIN chưa đúng. Thử lại nhé.');
                }
              }}
            >
              <input
                type="password"
                inputMode="numeric"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="Mã PIN"
                className="min-h-12 rounded-xl border-2 border-[#4A0B18]/20 bg-white px-4 text-center font-mono text-lg tracking-[0.25em] text-[#2D0A11] focus:border-[#660E20] focus:outline-none"
              />
              {pinError && <p className="text-sm text-[#8F1D32]">{pinError}</p>}
              <button
                type="submit"
                className="min-h-12 rounded-xl bg-[#660E20] text-sm font-bold text-[#FAF5EE] hover:bg-[#7D1328]"
              >
                Mở khóa cài đặt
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
                className={`min-h-12 border-b-2 text-sm font-bold tracking-[0.12em] whitespace-nowrap uppercase transition-colors ${
                  tab === 'settings'
                    ? 'border-[#660E20] text-[#660E20]'
                    : 'border-transparent text-[#7A565D] hover:text-[#2D0A11]'
                }`}
              >
                Cài đặt buồng chụp
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('gallery');
                  loadGallery();
                }}
                className={`min-h-12 border-b-2 text-sm font-bold tracking-[0.12em] whitespace-nowrap uppercase transition-colors ${
                  tab === 'gallery'
                    ? 'border-[#660E20] text-[#660E20]'
                    : 'border-transparent text-[#7A565D] hover:text-[#2D0A11]'
                }`}
              >
                Thư viện ảnh ({strips.length})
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
                        Máy ảnh rời và camera iPad
                      </h3>
                      <button
                        type="button"
                        onClick={loadCameras}
                        className="inline-flex min-h-12 items-center gap-1.5 rounded-lg border border-[#4A0B18]/18 bg-white px-2.5 text-sm font-semibold text-[#660E20] hover:bg-[#F3E9DD]"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>Làm mới</span>
                      </button>
                    </div>

                    <select
                      value={settings.selectedCameraId}
                      onChange={(e) =>
                        onUpdateSettings({ selectedCameraId: e.target.value })
                      }
                      className="min-h-12 w-full rounded-xl border border-[#4A0B18]/20 bg-white px-3.5 text-base text-[#2D0A11] focus:border-[#660E20] focus:outline-none"
                    >
                      <option value="">
                        Tự chọn (máy ảnh USB hoặc camera trước)
                      </option>
                      {cameras.map((cam) => (
                        <option key={cam.deviceId} value={cam.deviceId}>
                          {cam.label}
                        </option>
                      ))}
                    </select>

                    <p className="text-sm leading-relaxed text-[#6F4D53]">
                      Kết nối máy ảnh với iPad qua bộ thu hình USB-C hỗ trợ UVC/HDMI (iPadOS 17 trở lên), rồi chọn máy ở trên.
                    </p>

                    <div className="grid grid-cols-2 gap-2.5 pt-1">
                      <label className="flex min-h-12 cursor-pointer items-center justify-between rounded-xl border border-[#4A0B18]/15 bg-white px-3.5 text-sm font-medium">
                        <span>Lật gương khi xem</span>
                        <input
                          type="checkbox"
                          checked={settings.mirrorPreview}
                          onChange={(e) =>
                            onUpdateSettings({ mirrorPreview: e.target.checked })
                          }
                          className="h-5 w-5 accent-[#660E20]"
                        />
                      </label>

                      <label className="flex min-h-12 cursor-pointer items-center justify-between rounded-xl border border-[#4A0B18]/15 bg-white px-3.5 text-sm font-medium">
                        <span>Lật gương ảnh đã chụp</span>
                        <input
                          type="checkbox"
                          checked={settings.mirrorCaptured}
                          onChange={(e) =>
                            onUpdateSettings({ mirrorCaptured: e.target.checked })
                          }
                          className="h-5 w-5 accent-[#660E20]"
                        />
                      </label>
                    </div>
                  </section>

                  <hr className="border-[#4A0B18]/12" />

                  {/* Editable Christmas Event Copy */}
                  <section className="space-y-3">
                    <h3 className="text-sm font-bold text-[#660E20]">
                      Chữ trên trang chủ và dải ảnh
                    </h3>

                    <div className="space-y-1.5">
                      <label className="block text-sm font-medium text-[#6A454C]">
                        Tên sự kiện
                      </label>
                      <input
                        type="text"
                        maxLength={60}
                        value={settings.eventTitle}
                        onChange={(e) =>
                          onUpdateSettings({ eventTitle: e.target.value })
                        }
                        placeholder="ĐÔNG KHÔNG EM?"
                        className="min-h-12 w-full rounded-xl border border-[#4A0B18]/20 bg-white px-3.5 text-base text-[#2D0A11] focus:border-[#660E20] focus:outline-none"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-sm font-medium text-[#6A454C]">
                        Dòng chữ bên dưới
                      </label>
                      <input
                        type="text"
                        maxLength={60}
                        value={settings.eventSubtitle}
                        onChange={(e) =>
                          onUpdateSettings({ eventSubtitle: e.target.value })
                        }
                        placeholder="Cà phê & hát hò"
                        className="min-h-12 w-full rounded-xl border border-[#4A0B18]/20 bg-white px-3.5 text-base text-[#2D0A11] focus:border-[#660E20] focus:outline-none"
                      />
                    </div>

                    <label className="flex min-h-12 cursor-pointer items-center justify-between rounded-xl border border-[#4A0B18]/15 bg-white px-3.5 text-sm font-medium">
                      <span>Dùng lời nhắn có sẵn của khung</span>
                      <input
                        type="checkbox"
                        checked={settings.useFrameDefaultTagline}
                        onChange={(e) =>
                          onUpdateSettings({
                            useFrameDefaultTagline: e.target.checked,
                          })
                        }
                        className="h-5 w-5 accent-[#660E20]"
                      />
                    </label>

                    {!settings.useFrameDefaultTagline && (
                      <div className="space-y-1.5">
                        <label className="block text-sm font-medium text-[#6A454C]">
                          Lời nhắn tự viết
                        </label>
                        <input
                          type="text"
                          maxLength={70}
                          value={settings.footerTagline}
                          onChange={(e) =>
                            onUpdateSettings({ footerTagline: e.target.value })
                          }
                          placeholder="Đông lạnh nhưng ấm lòng!"
                          className="min-h-12 w-full rounded-xl border border-[#4A0B18]/20 bg-white px-3.5 text-base text-[#2D0A11] focus:border-[#660E20] focus:outline-none"
                        />
                      </div>
                    )}
                  </section>

                  <hr className="border-[#4A0B18]/12" />

                  {/* Custom Canva PNG Frame Overlay */}
                  <section className="space-y-3">
                    <h3 className="text-sm font-bold text-[#660E20]">
                      Khung ảnh Canva
                    </h3>
                    <p className="text-sm leading-relaxed text-[#6F4D53]">
                      Tải PNG dọc nền trong suốt từ Canva, kích thước 600 × 1765 px.
                    </p>

                    <div className="flex items-center gap-2.5">
                      <label className="inline-flex min-h-12 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#660E20]/40 bg-white px-4 text-sm font-bold text-[#660E20] hover:bg-[#F3E9DD]">
                        <Upload className="h-4 w-4" />
                        <span>
                          {settings.customFrameDataUrl
                            ? 'Thay khung PNG'
                            : 'Tải khung PNG'}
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
                          className="min-h-12 rounded-xl border border-[#660E20]/25 bg-white px-3.5 text-sm font-semibold text-[#8F1D32] hover:bg-[#FBECEF]"
                        >
                          Gỡ khung
                        </button>
                      )}
                    </div>
                  </section>

                  <hr className="border-[#4A0B18]/12" />

                  {/* Optional Host Passcode */}
                  <section className="space-y-2">
                    <h3 className="text-sm font-bold text-[#660E20]">
                      Mã PIN khóa cài đặt (không bắt buộc)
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
                      placeholder="Để trống nếu không cần khóa"
                      className="min-h-12 w-full rounded-xl border border-[#4A0B18]/20 bg-white px-3.5 font-mono text-base text-[#2D0A11] focus:border-[#660E20] focus:outline-none"
                    />
                  </section>
                </div>
              ) : (
                /* Event Gallery Tab */
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-[#6F4D53]">
                      Ảnh của khách đã lưu trong sự kiện.
                    </p>
                    <button
                      type="button"
                      onClick={loadGallery}
                      className="inline-flex min-h-12 items-center gap-1.5 rounded-lg border border-[#4A0B18]/18 bg-white px-2.5 text-sm font-semibold text-[#660E20] hover:bg-[#F3E9DD]"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Làm mới</span>
                    </button>
                  </div>

                  {loadingGallery ? (
                    <p className="py-10 text-center text-sm text-[#6F4D53]">
                      Đang mở thư viện ảnh…
                    </p>
                  ) : strips.length === 0 ? (
                    <div className="flex flex-col items-center gap-2 rounded-2xl border border-[#4A0B18]/12 bg-white py-12 text-center">
                      <Camera className="h-7 w-7 text-[#9B7A80]" />
                      <p className="text-sm font-bold text-[#2D0A11]">
                        Chưa có dải ảnh nào
                      </p>
                      <p className="max-w-xs text-sm text-[#6F4D53]">
                        Ảnh đã lưu sẽ hiện ở đây để chia sẻ lại mã QR hoặc in 4×6.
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
                            alt={`Dải ảnh ${item.id}`}
                            referrerPolicy="no-referrer"
                            className="h-28 w-10 shrink-0 rounded-[2px] border border-black/10 object-cover"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-bold text-[#2D0A11]">
                              {item.eventTitle}
                            </p>
                            <p className="mt-0.5 text-sm text-[#6F4D53]">
                              {getStripStyleLabel(item)}
                            </p>
                            <p className="mt-0.5 font-mono text-sm text-[#8F6B71] tabular-nums">
                              {new Date(item.createdAt).toLocaleTimeString('vi-VN', {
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
                                className="inline-flex min-h-12 items-center gap-1 rounded-lg bg-[#660E20] px-2.5 text-sm font-semibold text-[#FAF5EE] hover:bg-[#7D1328]"
                              >
                                <QrCode className="h-3.5 w-3.5" />
                                <span>QR</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onPrintStripUrl(item.printUrl)}
                                className="inline-flex min-h-12 items-center gap-1 rounded-lg border border-[#4A0B18]/18 bg-[#FAF4EC] px-2.5 text-sm font-semibold text-[#2D0A11] hover:border-[#660E20]"
                              >
                                <Printer className="h-3.5 w-3.5 text-[#660E20]" />
                                <span>In</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  triggerFileDownload(
                                    `${item.stripUrl}?download=1`,
                                    `noir-noel-${item.id}.jpg`
                                  )
                                }
                                className="inline-flex min-h-12 items-center gap-1 rounded-lg border border-[#4A0B18]/18 bg-[#FAF4EC] px-2.5 text-sm text-[#2D0A11] hover:border-[#660E20]"
                              >
                                <Download className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteStrip(item.id)}
                                aria-label="Xóa dải ảnh"
                                className="inline-flex min-h-12 min-w-12 items-center justify-center rounded-lg border border-[#4A0B18]/12 px-2 text-sm text-[#8F6B71] hover:text-[#8F1D32]"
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
