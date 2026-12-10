export type FilterId =
  | 'mulled-wine'
  | 'kodak-gold'
  | 'silver-bw'
  | 'noel-fade'
  | 'natural';

export type FrameId =
  | 'bordeaux-santa'
  | 'parchment-sketch'
  | 'frosted-cabin'
  | 'winter-blue'
  | 'classic-wine'
  | 'archival-cream'
  | 'custom';

export type BoothStage = 'welcome' | 'studio';

export interface VintageFilterSpec {
  id: FilterId;
  name: string;
  code: string;
  shortNote: string;
  cssFilter: string;
  swatchColor: string;
}

export interface FrameThemeSpec {
  id: Exclude<FrameId, 'custom'>;
  name: string;
  subtitle: string;
  defaultTagline: string;
  paperImage?: string;
  previewBg: string;
  previewAccent: string;
  previewText: string;
  isNew?: boolean;
}

export interface BoothSettings {
  eventTitle: string;
  eventSubtitle: string;
  footerTagline: string;
  useFrameDefaultTagline: boolean;
  showDateStamp: boolean;
  selectedCameraId: string;
  mirrorPreview: boolean;
  mirrorCaptured: boolean;
  countdownSeconds: 3 | 5 | 8;
  soundEnabled: boolean;
  defaultFilterId: FilterId;
  defaultFrameId: FrameId;
  grainEnabled: boolean;
  customFrameDataUrl: string | null;
  hostPin: string;
}

export interface SharedStripRecord {
  id: string;
  createdAt: string;
  eventTitle: string;
  eventSubtitle: string;
  filterName: string;
  frameName: string;
  hasPrintSheet: boolean;
  stripUrl: string;
  printUrl: string;
  sharePath: string;
}

export const VINTAGE_FILTERS: VintageFilterSpec[] = [
  {
    id: 'mulled-wine',
    name: 'Mulled Wine',
    code: 'MW-400',
    shortNote: 'Warm ruby shadows & soft candlelight',
    cssFilter: 'contrast(1.09) saturate(0.9) sepia(0.24) brightness(0.97) hue-rotate(-8deg)',
    swatchColor: '#75182B',
  },
  {
    id: 'kodak-gold',
    name: 'Gold 1978',
    code: 'KG-200',
    shortNote: 'Nostalgic amber tungsten film',
    cssFilter: 'contrast(1.07) saturate(1.12) sepia(0.22) brightness(1.02)',
    swatchColor: '#B87B3E',
  },
  {
    id: 'noel-fade',
    name: 'Noel Matte',
    code: 'NF-160',
    shortNote: 'Lifted matte blacks & winter haze',
    cssFilter: 'contrast(0.88) saturate(0.82) sepia(0.14) brightness(1.06)',
    swatchColor: '#8A6C70',
  },
  {
    id: 'silver-bw',
    name: 'Silver B&W',
    code: 'IL-400',
    shortNote: 'Classic darkroom monochrome',
    cssFilter: 'grayscale(1) contrast(1.2) brightness(1.01)',
    swatchColor: '#5B5557',
  },
  {
    id: 'natural',
    name: 'Natural',
    code: 'RAW-100',
    shortNote: 'True color with gentle polish',
    cssFilter: 'contrast(1.03) saturate(1.04) brightness(1.01)',
    swatchColor: '#486055',
  },
];

export const FRAME_THEMES: FrameThemeSpec[] = [
  {
    id: 'bordeaux-santa',
    name: 'Bordeaux Foil',
    subtitle: 'Red wine velvet + gold foil',
    defaultTagline: 'Warmth in every frame',
    paperImage: '/src/assets/images/frame_bordeaux_velvet_1796838459128.jpg',
    previewBg: '#5C1120',
    previewAccent: '#D8B67A',
    previewText: '#F5ECE0',
    isNew: true,
  },
  {
    id: 'parchment-sketch',
    name: 'Ivory Holly',
    subtitle: 'Cotton rag + crimson holly',
    defaultTagline: 'Đông lạnh nhưng ấm lòng!',
    paperImage: '/src/assets/images/frame_cream_letterpress_1796838458787.jpg',
    previewBg: '#F4ECE0',
    previewAccent: '#8C1D2E',
    previewText: '#721424',
    isNew: true,
  },
  {
    id: 'frosted-cabin',
    name: 'Frosted Linen',
    subtitle: 'Silver frost + etched cedar',
    defaultTagline: 'Coffee, Music & Memories',
    paperImage: '/src/assets/images/frame_frosted_linen_1796838459578.jpg',
    previewBg: '#E7E2E4',
    previewAccent: '#7C1A2B',
    previewText: '#651523',
  },
  {
    id: 'winter-blue',
    name: 'Winter Night',
    subtitle: 'Slate snowfall + gold stars',
    defaultTagline: 'Mọi khoảnh khắc sẽ trở nên đặc biệt!',
    paperImage: '/src/assets/images/frame_midnight_snow_1796838461070.jpg',
    previewBg: '#537D9B',
    previewAccent: '#F2DC9B',
    previewText: '#F9F6F0',
  },
  {
    id: 'classic-wine',
    name: 'Velvet Poster',
    subtitle: 'Deep cabernet + hairline title',
    defaultTagline: 'Merry Christmas 2026',
    previewBg: '#460B16',
    previewAccent: '#F0D7A7',
    previewText: '#F8EFE3',
  },
  {
    id: 'archival-cream',
    name: 'Doodle & Ink',
    subtitle: 'Cream pill badge + clean print',
    defaultTagline: 'Noir & Noël · Holiday Edition',
    previewBg: '#FAF6F0',
    previewAccent: '#5C1020',
    previewText: '#3A0A13',
  },
];

export const DEFAULT_BOOTH_SETTINGS: BoothSettings = {
  eventTitle: 'ĐÔNG KHÔNG EM?',
  eventSubtitle: 'COFFEE & SINGING',
  footerTagline: 'Đông lạnh nhưng ấm lòng!',
  useFrameDefaultTagline: true,
  showDateStamp: true,
  selectedCameraId: '',
  mirrorPreview: true,
  mirrorCaptured: false,
  countdownSeconds: 3,
  soundEnabled: true,
  defaultFilterId: 'mulled-wine',
  defaultFrameId: 'bordeaux-santa',
  grainEnabled: true,
  customFrameDataUrl: null,
  hostPin: '',
};

export const SAMPLE_BOOTH_IMAGES = [
  '/src/assets/images/booth_sample_one_1796837537999.jpg',
  '/src/assets/images/booth_sample_two_1796837537131.jpg',
  '/src/assets/images/booth_sample_three_1796837538014.jpg',
  '/src/assets/images/booth_sample_four_1796837538997.jpg',
];
