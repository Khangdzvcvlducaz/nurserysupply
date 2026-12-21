import { Images, SlidersHorizontal, Volume2, VolumeX } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import boothLogoUrl from './assets/images/dong-khong-em-logo.png';
import { BoothStudio } from './components/BoothStudio';
import { GuestShareView } from './components/GuestShareView';
import { HostDrawer } from './components/HostDrawer';
import { WelcomeScreen } from './components/WelcomeScreen';
import {
  BoothSettings,
  BoothStage,
  DEFAULT_BOOTH_SETTINGS,
  FrameId,
  localizeEventSubtitle,
  SAMPLE_BOOTH_IMAGES,
  SharedStripRecord,
} from './types/booth';

const STORAGE_KEY = 'noir-noel-booth-settings-v1';

function BoothLogo() {
  return (
    <span className="relative block aspect-[794/540] w-[76px] overflow-hidden sm:w-[106px]">
      {/* Frame the artwork within the PNG's transparent canvas. */}
      <img
        src={boothLogoUrl}
        alt="ĐÔNG KHÔNG EM? · Cà phê và hát hò"
        width={1024}
        height={1024}
        className="absolute top-[-50.2%] left-[-13.7%] h-auto w-[129%] max-w-none"
      />
    </span>
  );
}

function loadSavedSettings(): BoothSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_BOOTH_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<BoothSettings>;
    const settings = { ...DEFAULT_BOOTH_SETTINGS, ...parsed };
    return { ...settings, eventSubtitle: localizeEventSubtitle(settings.eventSubtitle) };
  } catch {
    return DEFAULT_BOOTH_SETTINGS;
  }
}

function getGuestShareIdFromPath(): string | null {
  if (typeof window === 'undefined') return null;
  const match = /^\/share\/([a-zA-Z0-9_-]{6,24})\/?$/.exec(
    window.location.pathname
  );
  return match ? match[1] : null;
}

export default function App() {
  const guestShareId = getGuestShareIdFromPath();
  if (guestShareId) {
    return <GuestShareView stripId={guestShareId} />;
  }

  return <BoothKioskApp />;
}

interface StudioSeed {
  sessionKey: number;
  initialPhotos?: (string | null)[];
  initialFrameId?: FrameId;
  initialStep?: 1 | 2 | 3 | 4;
  initialSharedRecord?: SharedStripRecord | null;
}

function BoothKioskApp() {
  const [settings, setSettings] = useState<BoothSettings>(loadSavedSettings);
  const [stage, setStage] = useState<BoothStage>('welcome');
  const [studioSeed, setStudioSeed] = useState<StudioSeed>({
    sessionKey: 1,
    initialStep: 1,
  });

  const [hostOpen, setHostOpen] = useState(false);
  const [hostTab, setHostTab] = useState<'settings' | 'gallery'>('settings');
  const [printImageSrc, setPrintImageSrc] = useState<string>('');

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [stage]);

  const updateSettings = useCallback((patch: Partial<BoothSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  }, []);

  const handlePrintSheet = useCallback((src: string) => {
    setPrintImageSrc(src);
  }, []);

  useEffect(() => {
    if (!printImageSrc) return;
    const id = window.setTimeout(() => {
      window.print();
    }, 180);
    return () => window.clearTimeout(id);
  }, [printImageSrc]);

  const openStudio = useCallback((seed: Omit<StudioSeed, 'sessionKey'>) => {
    setStudioSeed((prev) => ({
      ...seed,
      sessionKey: prev.sessionKey + 1,
    }));
    setStage('studio');
  }, []);

  const handleStartBooth = useCallback(() => {
    openStudio({
      initialPhotos: [null, null, null, null],
      initialFrameId: settings.defaultFrameId,
      initialStep: 1,
      initialSharedRecord: null,
    });
  }, [openStudio, settings.defaultFrameId]);

  const handleStartDemo = useCallback(
    (frameId?: FrameId) => {
      openStudio({
        initialPhotos: [...SAMPLE_BOOTH_IMAGES],
        initialFrameId: frameId || settings.defaultFrameId,
        initialStep: 1,
        initialSharedRecord: null,
      });
    },
    [openStudio, settings.defaultFrameId]
  );

  const handleImportPhotos = useCallback(
    (files: FileList) => {
      const selected = Array.from(files).slice(0, 4);
      if (selected.length === 0) return;

      Promise.all(
        selected.map(
          (file) =>
            new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () =>
                typeof reader.result === 'string'
                  ? resolve(reader.result)
                  : reject(new Error('Read failed'));
              reader.onerror = () => reject(new Error('Read failed'));
              reader.readAsDataURL(file);
            })
        )
      )
        .then((urls) => {
          const padded: string[] = [];
          for (let i = 0; i < 4; i++) {
            padded.push(urls[i % urls.length]);
          }
          openStudio({
            initialPhotos: padded,
            initialFrameId: settings.defaultFrameId,
            initialStep: 1,
            initialSharedRecord: null,
          });
        })
        .catch(() => {});
    },
    [openStudio, settings.defaultFrameId]
  );

  const handleOpenGalleryStripQr = useCallback(
    (strip: SharedStripRecord) => {
      setHostOpen(false);
      openStudio({
        initialPhotos: [null, null, null, null],
        initialFrameId: settings.defaultFrameId,
        initialStep: 4,
        initialSharedRecord: strip,
      });
    },
    [openStudio, settings.defaultFrameId]
  );

  const isStudio = stage === 'studio';

  return (
    <div
      className={`flex min-h-dvh flex-col transition-colors duration-200 ${
        isStudio
          ? 'studio-wine-canvas'
          : 'booth-paper-canvas text-[#3D0914]'
      }`}
    >
      {/* Top Bar: Cream Sketch-Zine on Landing, Exact Espresso-Wine Pill Header inside Studio */}
      {isStudio ? (
        <header className="relative z-30 mx-auto flex w-full max-w-[1440px] items-center justify-between gap-2 px-4 py-3.5 sm:gap-4 sm:px-6">
          <button
            type="button"
            onClick={() => setStage('welcome')}
            title="Về trang chủ"
            className="shrink-0 rounded-lg border border-[#F6E9D7] bg-[#F6EFE6] px-1.5 py-1 transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F6E9D7]"
          >
            <BoothLogo />
          </button>

          <div className="flex flex-wrap items-center justify-end gap-2 font-mono text-sm text-[#DFC4B8] sm:gap-3">
            <button
              type="button"
              onClick={() =>
                updateSettings({ soundEnabled: !settings.soundEnabled })
              }
              className="min-h-12 whitespace-nowrap px-2 transition-colors hover:text-[#F6E9D7]"
            >
              {settings.soundEnabled ? 'Tắt tiếng' : 'Bật tiếng'}
            </button>

            <button
              type="button"
              onClick={() => {
                setHostTab('gallery');
                setHostOpen(true);
              }}
              className="inline-flex min-h-12 items-center gap-1.5 rounded-full border border-[#F6E9D7]/35 px-3.5 whitespace-nowrap text-[#F6E9D7] transition-colors hover:border-[#F6E9D7] hover:bg-[#F6E9D7]/10"
            >
              <Images className="h-3.5 w-3.5" />
              <span>Thư viện</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setHostTab('settings');
                setHostOpen(true);
              }}
              className="inline-flex min-h-12 items-center gap-1.5 rounded-full border border-[#F6E9D7]/35 px-3.5 whitespace-nowrap text-[#F6E9D7] transition-colors hover:border-[#F6E9D7] hover:bg-[#F6E9D7]/10"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Cài đặt</span>
            </button>
          </div>
        </header>
      ) : (
        <header lang="vi" className="relative z-30 mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => setStage('welcome')}
            title="Về trang chủ"
            className="shrink-0 rounded-sm transition-opacity hover:opacity-75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4A0916]"
          >
            <BoothLogo />
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                updateSettings({ soundEnabled: !settings.soundEnabled })
              }
              aria-label="Âm thanh"
              aria-pressed={settings.soundEnabled}
              title={settings.soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
              className="inline-flex min-h-12 min-w-12 items-center justify-center rounded-lg border-2 border-[#4A0916]/25 bg-[#FCF8F2] text-[#4A0916] transition-colors hover:border-[#4A0916]"
            >
              {settings.soundEnabled ? (
                <Volume2 className="h-4 w-4 text-[#6D1123]" />
              ) : (
                <VolumeX className="h-4 w-4 text-[#9B7E83]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setHostTab('gallery');
                setHostOpen(true);
              }}
              aria-label="Thư viện ảnh"
              className="inline-flex min-h-12 min-w-12 items-center justify-center gap-1.5 rounded-lg border-2 border-[#4A0916]/25 bg-[#FCF8F2] px-3 font-mono text-sm font-bold whitespace-nowrap text-[#4A0916] transition-colors hover:border-[#4A0916]"
            >
              <Images className="h-3.5 w-3.5 text-[#6D1123]" />
              <span className="hidden sm:inline">Thư viện ảnh</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setHostTab('settings');
                setHostOpen(true);
              }}
              className="inline-flex min-h-12 items-center gap-1.5 rounded-lg border-2 border-[#4A0916] bg-[#FCF8F2] px-3 font-mono text-sm font-bold whitespace-nowrap text-[#4A0916] transition-colors hover:bg-[#F3E9DD]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#6D1123]" />
              <span>Cài đặt</span>
            </button>
          </div>
        </header>
      )}

      {/* Main Active Booth Stage */}
      <main className="relative z-10 flex flex-1 flex-col">
        {stage === 'welcome' && (
          <WelcomeScreen
            settings={settings}
            onStartBooth={handleStartBooth}
            onStartDemo={handleStartDemo}
            onImportPhotos={handleImportPhotos}
            onSelectDefaultFrame={(frameId) => {
              updateSettings({ defaultFrameId: frameId });
            }}
          />
        )}

        {stage === 'studio' && (
          <BoothStudio
            key={studioSeed.sessionKey}
            settings={settings}
            initialPhotos={studioSeed.initialPhotos}
            initialFrameId={studioSeed.initialFrameId}
            initialStep={studioSeed.initialStep}
            initialSharedRecord={studioSeed.initialSharedRecord}
            onUpdateSettings={updateSettings}
            onPrintSheet={handlePrintSheet}
          />
        )}
      </main>

      {/* Host Settings & Event Gallery Slide-Over Drawer */}
      <HostDrawer
        open={hostOpen}
        initialTab={hostTab}
        settings={settings}
        onClose={() => setHostOpen(false)}
        onUpdateSettings={updateSettings}
        onOpenStripQr={handleOpenGalleryStripQr}
        onPrintStripUrl={handlePrintSheet}
      />

      {/* Dedicated Hidden 10.2 x 15 cm Print Container */}
      {printImageSrc && (
        <div id="print-sheet-root" className="hidden print:flex">
          <img src={printImageSrc} alt="Bản in ảnh 10,2 × 15 cm" />
        </div>
      )}
    </div>
  );
}
