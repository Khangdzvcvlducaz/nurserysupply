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
  previewBg: string;
  previewAccent: string;
  previewText: string;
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
    name: 'Ông già Noel',
    legacyName: 'Bordeaux Foil',
    subtitle: 'Nền đỏ, hộp quà và chú tuần lộc',
    defaultTagline: 'Ho ho ho!',
    previewBg: '#A40A0A',
    previewAccent: '#D8B67A',
    previewText: '#F5ECE0',
  },
  {
    id: 'parchment-sketch',
    name: 'Đông lạnh, ấm lòng',
    legacyName: 'Ivory Holly',
    subtitle: 'Nền kem và ngôi làng mùa đông',
    defaultTagline: 'Đông lạnh nhưng ấm lòng!',
    previewBg: '#F4ECE0',
    previewAccent: '#8C1D2E',
    previewText: '#721424',
  },
  {
    id: 'winter-blue',
    name: 'Người tuyết',
    legacyName: 'Winter Night',
    subtitle: 'Nền xanh, đèn dây và người tuyết',
    defaultTagline: 'Một hôm tuyết rơi.',
    previewBg: '#64A9CD',
    previewAccent: '#F2DC9B',
    previewText: '#F9F6F0',
  },
  {
    id: 'frosted-cabin',
    name: 'Cà phê mùa đông',
    legacyName: 'Frosted Linen',
    subtitle: 'Cacao nóng, bánh gừng và căn nhà tuyết',
    defaultTagline: 'Có cà phê, có nhạc, có ảnh.',
    previewBg: '#D7D7D7',
    previewAccent: '#7C1A2B',
    previewText: '#651523',
  },
  {
    id: 'classic-wine',
    name: 'Nơ đỏ',
    legacyName: 'Velvet Poster',
    subtitle: 'Nền hồng kem, nơ và trái tim',
    defaultTagline: 'Điều tuyệt vời là bạn có mặt.',
    previewBg: '#EFA3B2',
    previewAccent: '#F0D7A7',
    previewText: '#F8EFE3',
  },
  {
    id: 'archival-cream',
    name: 'Giáng sinh rực rỡ',
    legacyName: 'Doodle & Ink',
    subtitle: 'Chữ nhiều màu, vòng lá và chuông vàng',
    defaultTagline: 'Bạn thân, cà phê và kỷ niệm.',
    previewBg: '#40806E',
    previewAccent: '#B4414D',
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
  grainEnabled: false,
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
