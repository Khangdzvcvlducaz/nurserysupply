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
  legacyName: string;
  code: string;
  shortNote: string;
  cssFilter: string;
  swatchColor: string;
}

export interface FrameThemeSpec {
  id: Exclude<FrameId, 'custom'>;
  name: string;
  legacyName: string;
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
    name: 'Rượu vang ấm',
    legacyName: 'Mulled Wine',
    code: 'MW-400',
    shortNote: 'Đỏ ấm như dưới ánh nến',
    cssFilter: 'contrast(1.09) saturate(0.9) sepia(0.24) brightness(0.97) hue-rotate(-8deg)',
    swatchColor: '#75182B',
  },
  {
    id: 'kodak-gold',
    name: 'Vàng 1978',
    legacyName: 'Gold 1978',
    code: 'KG-200',
    shortNote: 'Vàng hổ phách kiểu ảnh phim cũ',
    cssFilter: 'contrast(1.07) saturate(1.12) sepia(0.22) brightness(1.02)',
    swatchColor: '#B87B3E',
  },
  {
    id: 'noel-fade',
    name: 'Noel phủ sương',
    legacyName: 'Noel Matte',
    code: 'NF-160',
    shortNote: 'Màu dịu, bóng đen nhạt',
    cssFilter: 'contrast(0.88) saturate(0.82) sepia(0.14) brightness(1.06)',
    swatchColor: '#8A6C70',
  },
  {
    id: 'silver-bw',
    name: 'Đen trắng ánh bạc',
    legacyName: 'Silver B&W',
    code: 'IL-400',
    shortNote: 'Tương phản rõ, kiểu ảnh tráng phim',
    cssFilter: 'grayscale(1) contrast(1.2) brightness(1.01)',
    swatchColor: '#5B5557',
  },
  {
    id: 'natural',
    name: 'Màu tự nhiên',
    legacyName: 'Natural',
    code: 'RAW-100',
    shortNote: 'Giữ màu thật, chỉnh nhẹ thôi',
    cssFilter: 'contrast(1.03) saturate(1.04) brightness(1.01)',
    swatchColor: '#486055',
  },
];

export const FRAME_THEMES: FrameThemeSpec[] = [
  {
    id: 'bordeaux-santa',
    name: 'Nhung đỏ',
    legacyName: 'Bordeaux Foil',
    subtitle: 'Nhung đỏ rượu vang, viền vàng',
    defaultTagline: 'Lạnh mấy cũng lên hình.',
    paperImage: '/src/assets/images/frame_bordeaux_velvet_1796838459128.jpg',
    previewBg: '#5C1120',
    previewAccent: '#D8B67A',
    previewText: '#F5ECE0',
    isNew: true,
  },
  {
    id: 'parchment-sketch',
    name: 'Kem Giáng sinh',
    legacyName: 'Ivory Holly',
    subtitle: 'Giấy kem, nhánh ô rô đỏ',
    defaultTagline: 'Mặt lạnh, lòng ấm.',
    paperImage: '/src/assets/images/frame_cream_letterpress_1796838458787.jpg',
    previewBg: '#F4ECE0',
    previewAccent: '#8C1D2E',
    previewText: '#721424',
    isNew: true,
  },
  {
    id: 'frosted-cabin',
    name: 'Vải phủ sương',
    legacyName: 'Frosted Linen',
    subtitle: 'Sương bạc, họa tiết cành tuyết tùng',
    defaultTagline: 'Một ngụm cà phê, bốn kiểu.',
    paperImage: '/src/assets/images/frame_frosted_linen_1796838459578.jpg',
    previewBg: '#E7E2E4',
    previewAccent: '#7C1A2B',
    previewText: '#651523',
  },
  {
    id: 'winter-blue',
    name: 'Đêm tuyết',
    legacyName: 'Winter Night',
    subtitle: 'Nền xanh đêm, tuyết và sao vàng',
    defaultTagline: 'Đêm đông, ảnh vẫn sáng.',
    paperImage: '/src/assets/images/frame_midnight_snow_1796838461070.jpg',
    previewBg: '#537D9B',
    previewAccent: '#F2DC9B',
    previewText: '#F9F6F0',
  },
  {
    id: 'classic-wine',
    name: 'Nhung điện ảnh',
    legacyName: 'Velvet Poster',
    subtitle: 'Đỏ sẫm, chữ nét mảnh',
    defaultTagline: 'Lên hình như áp phích phim.',
    previewBg: '#460B16',
    previewAccent: '#F0D7A7',
    previewText: '#F8EFE3',
  },
  {
    id: 'archival-cream',
    name: 'Nét mực nghịch ngợm',
    legacyName: 'Doodle & Ink',
    subtitle: 'Nền kem, nét vẽ tay',
    defaultTagline: 'Nét nguệch ngoạc, ảnh xịn.',
    previewBg: '#FAF6F0',
    previewAccent: '#5C1020',
    previewText: '#3A0A13',
  },
];

export const DEFAULT_BOOTH_SETTINGS: BoothSettings = {
  eventTitle: 'ĐÔNG KHÔNG EM?',
  eventSubtitle: 'Cà phê & hát hò',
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

export const CUSTOM_FRAME_NAME = 'Khung tự thiết kế';

export function localizeEventSubtitle(subtitle: string): string {
  return subtitle === 'COFFEE & SINGING' ? DEFAULT_BOOTH_SETTINGS.eventSubtitle : subtitle;
}

export function getStripStyleLabel({ frameName, filterName }: SharedStripRecord): string {
  const frame = FRAME_THEMES.find((theme) => theme.legacyName === frameName);
  const filter = VINTAGE_FILTERS.find((preset) => preset.legacyName === filterName);
  const frameLabel = frameName === 'Custom Frame' ? CUSTOM_FRAME_NAME : frame?.name ?? frameName;
  return `${frameLabel} · ${filter?.name ?? filterName}`;
}

export const SAMPLE_BOOTH_IMAGES = [
  '/src/assets/images/booth_sample_one_1796837537999.jpg',
  '/src/assets/images/booth_sample_two_1796837537131.jpg',
  '/src/assets/images/booth_sample_three_1796837538014.jpg',
  '/src/assets/images/booth_sample_four_1796837538997.jpg',
];
