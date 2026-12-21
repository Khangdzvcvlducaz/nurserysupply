import frame1 from '../assets/frames/1.png';
import frame2 from '../assets/frames/2.png';
import frame3 from '../assets/frames/3.png';
import frame4 from '../assets/frames/4.png';
import frame5 from '../assets/frames/5.png';
import frame6 from '../assets/frames/6.png';
import type { FrameId } from '../types/booth';

export const SHEET_WIDTH = 1205;
export const SHEET_HEIGHT = 1772;
export const SINGLE_STRIP_WIDTH = 600;

export interface PhotoSlot {
  x: number;
  y: number;
  width: number;
  height: number;
  radius: number;
}

function column(x: number, width: number, height: number, radius: number, rows: number[]): PhotoSlot[] {
  return rows.map((y) => ({ x, y, width, height, radius }));
}

export const CUSTOM_SLOTS = column(46, 508, 304, 4, [268, 592, 916, 1240]);

export const FRAME_TEMPLATES: Record<Exclude<FrameId, 'custom'>, {
  src: string;
  left: PhotoSlot[];
  right: PhotoSlot[];
}> = {
  'bordeaux-santa': {
    src: frame1,
    left: column(43, 509, 300, 12, [223, 551, 879, 1207]),
    right: column(661, 509, 300, 12, [223, 551, 879, 1207]),
  },
  'parchment-sketch': {
    src: frame2,
    left: column(47, 495, 291, 8, [265, 581, 897, 1213]),
    right: column(662, 495, 292, 8, [265, 580, 896, 1212]),
  },
  'winter-blue': {
    src: frame3,
    left: column(38, 497, 294, 12, [230, 545, 860, 1174]),
    right: column(664, 497, 294, 12, [264, 579, 894, 1209]),
  },
  'frosted-cabin': {
    src: frame4,
    left: column(43, 507, 299, 12, [248, 568, 889, 1209]),
    right: column(654, 507, 299, 12, [248, 568, 889, 1209]),
  },
  'classic-wine': {
    src: frame5,
    left: column(41, 499, 294, 15, [241, 556, 872, 1188]),
    right: column(645, 498, 294, 15, [241, 556, 872, 1188]),
  },
  'archival-cream': {
    src: frame6,
    left: column(48, 508, 300, 15, [237, 558, 880, 1201]),
    right: column(652, 508, 300, 15, [237, 558, 880, 1201]),
  },
};
