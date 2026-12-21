import { Download, Loader2, Printer, Share } from 'lucide-react';
import { useEffect, useState } from 'react';
import { getStripStyleLabel, localizeEventSubtitle, SharedStripRecord } from '../types/booth';
import { shareOrDownloadImage } from '../utils/shareActions';

interface GuestShareViewProps {
  stripId: string;
}

export function GuestShareView({ stripId }: GuestShareViewProps) {
  const [strip, setStrip] = useState<SharedStripRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');

    fetch(`/api/strips/${encodeURIComponent(stripId)}`)
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data = (await res.json()) as { strip: SharedStripRecord };
        if (!cancelled) {
          setStrip(data.strip);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError('Không mở được dải ảnh. Nhờ quầy gửi lại mã QR nhé.');
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [stripId]);

  const handleSaveToPhone = async () => {
    if (!strip) return;
    const res = await shareOrDownloadImage(
      strip.stripUrl,
      `noir-noel-${strip.id}.jpg`,
      strip.eventTitle
    );
    if (res === 'shared') {
      setToast('Chọn Lưu hình ảnh để thêm vào thư viện.');
    } else if (res === 'downloaded') {
      setToast('Đã tải dải ảnh về.');
    }
    window.setTimeout(() => setToast(''), 3000);
  };

  return (
    <div className="booth-paper-canvas flex min-h-dvh flex-col items-center justify-between px-5 py-6 text-[#2D0A11]">
      <header className="relative z-10 w-full max-w-md text-center">
        <p className="font-mono text-sm font-semibold tracking-[0.22em] text-[#7D182B] uppercase">
          {localizeEventSubtitle(strip?.eventSubtitle || 'Dải ảnh Giáng sinh')}
        </p>
        <h1
          className="mt-1 text-2xl font-bold text-[#660E20]"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          {strip?.eventTitle || 'ĐÔNG KHÔNG EM?'}
        </h1>
        {strip && (
          <p className="mt-0.5 font-mono text-sm text-[#7A565D]">
            {getStripStyleLabel(strip)}
          </p>
        )}
      </header>

      <main className="relative z-10 my-5 flex w-full max-w-md flex-1 flex-col items-center justify-center">
        {loading ? (
          <div className="flex flex-col items-center gap-3 py-12">
            <Loader2 className="h-6 w-6 animate-spin text-[#660E20]" />
            <p className="text-sm font-medium text-[#6A454C]">
              Đang lấy ảnh của bạn…
            </p>
          </div>
        ) : error || !strip ? (
          <div className="w-full rounded-2xl border-2 border-[#4A0B18]/18 bg-[#FCF8F2] p-6 text-center">
            <p
              className="text-lg font-bold text-[#660E20]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Chưa mở được ảnh
            </p>
            <p className="mt-2 text-sm text-[#6A454C]">
              {error || 'Nhờ quầy mở thư viện và gửi lại mã QR nhé.'}
            </p>
          </div>
        ) : (
          <div className="flex w-full flex-col items-center gap-5">
            <img
              src={strip.stripUrl}
              alt={`Dải ảnh Giáng sinh của ${strip.eventTitle}`}
              referrerPolicy="no-referrer"
              className="print-strip-shadow max-h-[60dvh] rounded-[3px]"
            />

            <div className="flex w-full flex-col gap-2.5">
              <button
                type="button"
                onClick={handleSaveToPhone}
                className="inline-flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-xl bg-[#660E20] px-6 text-sm font-bold whitespace-nowrap text-[#FAF5EE] shadow-lg shadow-[#660E20]/25 active:scale-[0.98]"
              >
                <Share className="h-4 w-4" />
                <span>Lưu hoặc chia sẻ</span>
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <a
                  href={`${strip.stripUrl}?download=1`}
                  download={`noir-noel-${strip.id}.jpg`}
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 border-[#4A0B18]/18 bg-[#FCF8F2] px-4 text-sm font-semibold whitespace-nowrap text-[#2D0A11]"
                >
                  <Download className="h-3.5 w-3.5 text-[#660E20]" />
                  <span>Dải ảnh 2×6</span>
                </a>

                <a
                  href={`${strip.printUrl}?download=1`}
                  download={`noir-noel-${strip.id}-4x6-print.jpg`}
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 border-[#4A0B18]/18 bg-[#FCF8F2] px-4 text-sm font-semibold whitespace-nowrap text-[#2D0A11]"
                >
                  <Printer className="h-3.5 w-3.5 text-[#660E20]" />
                  <span>Bản in 4×6</span>
                </a>
              </div>

              {toast && (
                <p className="text-center text-sm font-semibold text-[#660E20]">
                  {toast}
                </p>
              )}
            </div>
          </div>
        )}
      </main>

      <footer className="relative z-10 text-center text-sm text-[#7A565D]">
        Dùng iPhone? Nhấn giữ dải ảnh để lưu vào thư viện.
      </footer>
    </div>
  );
}
