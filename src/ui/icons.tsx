/**
 * The one icon set: inline stroke SVG, 24 x 24, stroke 2 (2.6 when `strong`),
 * round caps, currentColor. Decorative by default (aria-hidden): the button
 * around an icon carries the label.
 */
export type IconName =
  | 'home' | 'calendar' | 'library' | 'progress' | 'sliders' | 'play' | 'plus' | 'minus' | 'check'
  | 'more' | 'chevron-right' | 'chevron-left' | 'bin' | 'arrow-up' | 'arrow-down' | 'drag' | 'search' | 'close' | 'pause'
  | 'chevron-down' | 'dumbbell' | 'pulse' | 'scale' | 'smile' | 'camera' | 'moon';

const PATHS: Record<IconName, string> = {
  home: 'M4 11l8-7 8 7v9h-5.5v-5h-5v5H4z',
  calendar: 'M4 6h16v14H4zM4 10.5h16M8.5 3.5V7M15.5 3.5V7',
  library: 'M5 4h4v16H5zM9 4h4v16H9zM14.5 5l3.6-1 3.4 15.2-3.6 1z',
  progress: 'M4 20V13h4v7M10 20V9h4v11M16 20V4h4v16M3 20h18',
  sliders: 'M4 7h9M19 7h1M4 17h1M11 17h9M19 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM11 17a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  play: 'M7 4.5v15l12.5-7.5z',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  check: 'M4.5 12.5l5 5 10-11',
  more: 'M5.5 12h.01M12 12h.01M18.5 12h.01',
  'chevron-right': 'M9 5l7 7-7 7',
  'chevron-left': 'M15 5l-7 7 7 7',
  bin: 'M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5',
  'arrow-up': 'M12 19V5M6 11l6-6 6 6',
  'arrow-down': 'M12 5v14M6 13l6 6 6-6',
  drag: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01',
  search: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5 20 20',
  close: 'M6 6l12 12M18 6 6 18',
  pause: 'M8.5 5v14M15.5 5v14',
  'chevron-down': 'M5 9l7 7 7-7',
  dumbbell: 'M7 6.5v11M4 9.5v5M17 6.5v11M20 9.5v5M7 12h10',
  pulse: 'M3 12.5h4l2.5-7 4.5 13 2.5-6H21',
  scale: 'M4.5 4.5h15v15h-15zM7.8 11a4.4 4.4 0 0 1 8.4 0zM12 11l1.4-2.4',
  smile: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM8.5 14a4 4 0 0 0 7 0M9 9.7h.01M15 9.7h.01',
  camera: 'M4 8h3.5L9 5.5h6L16.5 8H20v11H4zM12 16.4a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z',
  moon: 'M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z',
};

/** A tab's icon when it is the open one: filled in. */
const FILLED: Partial<Record<IconName, string>> = { calendar: 'M4 6h16v14H4zM8.5 3.5V7M15.5 3.5V7' };

/** Dots read better as round dots with a heavier stroke. */
const DOTS: Partial<Record<IconName, true>> = { more: true, drag: true };

export function Icon({ name, size = 24, strong = false, filled = false, className }: { name: IconName; size?: number; strong?: boolean; filled?: boolean; className?: string }) {
  const width = DOTS[name] ? 3 : strong ? 2.6 : 2;
  return (
    <svg
      className={className ? `icon ${className}` : 'icon'}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled || name === 'play' ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={(filled && FILLED[name]) || PATHS[name]} />
    </svg>
  );
}

export const ICON_NAMES = Object.keys(PATHS) as IconName[];
