import { Download, Loader2, Printer, Share } from 'lucide-react';
import { useEffect, useState } from 'react';
import { SharedStripRecord } from '../types/booth';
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
          throw new Error('This photo strip could not be found or has expired.');
        }
        const data = (await res.json()) as { strip: SharedStripRecord };
        if (!cancelled) {
          setStrip(data.strip);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load strip.');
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
      setToast('Tap Save Image to add to Photos.');
    } else if (res === 'downloaded') {
      setToast('Photo strip saved.');
    }
    window.setTimeout(() => setToast(''), 3000);
  };

  return (
    <div className="booth-paper-canvas flex min-h-dvh flex-col items-center justify-between px-5 py-6 text-[#2D0A11]">
      <header className="relative z-10 w-full max-w-md text-center">
        <p className="font-mono text-[10px] font-semibold tracking-[0.22em] text-[#7D182B] uppercase">
          {strip?.eventSubtitle || 'Christmas Photo Strip'}
        </p>
        <h1
          className="mt-1 text-2xl font-bold text-[#660E20]"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          {strip?.eventTitle || 'Noir & Noël'}
        </h1>
        {strip && (
          <p className="mt-0.5 font-mono text-[10px] text-[#7A565D]">
            {strip.frameName} · {strip.filterName}
          </p>
        )}
      </header>

      <main className="relative z-10 my-5 flex w-full max-w-md flex-1 flex-col items-center justify-center">
        {loading ? (
          <div className="flex flex-col items-center gap-3 py-12">
            <Loader2 className="h-6 w-6 animate-spin text-[#660E20]" />
            <p className="text-sm font-medium text-[#6A454C]">
              Loading your photo strip...
            </p>
          </div>
        ) : error || !strip ? (
          <div className="w-full rounded-2xl border-2 border-[#4A0B18]/18 bg-[#FCF8F2] p-6 text-center">
            <p
              className="text-lg font-bold text-[#660E20]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Strip Unavailable
            </p>
            <p className="mt-2 text-xs text-[#6A454C]">
              {error || 'Ask the photobooth host to re-share your strip from the gallery.'}
            </p>
          </div>
        ) : (
          <div className="flex w-full flex-col items-center gap-5">
            <img
              src={strip.stripUrl}
              alt={`${strip.eventTitle} 4-photo Christmas strip`}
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
                <span>Save to Photos / Share</span>
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <a
                  href={`${strip.stripUrl}?download=1`}
                  download={`noir-noel-${strip.id}.jpg`}
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border-2 border-[#4A0B18]/18 bg-[#FCF8F2] px-4 text-xs font-semibold whitespace-nowrap text-[#2D0A11]"
                >
                  <Download className="h-3.5 w-3.5 text-[#660E20]" />
                  <span>2×6 Strip</span>
                </a>

                <a
                  href={`${strip.printUrl}?download=1`}
                  download={`noir-noel-${strip.id}-4x6-print.jpg`}
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border-2 border-[#4A0B18]/18 bg-[#FCF8F2] px-4 text-xs font-semibold whitespace-nowrap text-[#2D0A11]"
                >
                  <Printer className="h-3.5 w-3.5 text-[#660E20]" />
                  <span>4×6 Sheet</span>
                </a>
              </div>

              {toast && (
                <p className="text-center text-xs font-semibold text-[#660E20]">
                  {toast}
                </p>
              )}
            </div>
          </div>
        )}
      </main>

      <footer className="relative z-10 text-center text-xs text-[#7A565D]">
        Tip: On iPhone, you can also press and hold the strip to Save to Photos.
      </footer>
    </div>
  );
}
