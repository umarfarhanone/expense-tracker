import type { ReactNode, SVGProps } from 'react';

/**
 * The app's own icon set: drawn on a 24px grid with round line ends and joins.
 */
export type IconProps = Omit<SVGProps<SVGSVGElement>, 'children'> & { size?: number; strokeWidth?: number };
export type Icon = (p: IconProps) => ReactNode;

function make(paths: ReactNode): Icon {
  return function Glyph({ size = 18, strokeWidth = 1.6, ...rest }: IconProps) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
        {...rest}
      >
        {paths}
      </svg>
    );
  };
}

export const Plus = make(<path d="M12 5v14M5 12h14" />);
export const X = make(<path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />);
export const Check = make(<path d="M5 12.5l4.5 4.5L19 7.5" />);
export const ChevronRight = make(<path d="M10 6l6 6-6 6" />);
export const ArrowUpRight = make(<path d="M7.5 16.5l9-9M9 7.5h7.5V15" />);
export const ArrowDownLeft = make(<path d="M16.5 7.5l-9 9M15 16.5H7.5V9" />);
export const ArrowLeftRight = make(<path d="M4 8h15M15.5 4.5L19 8l-3.5 3.5M20 16H5M8.5 12.5L5 16l3.5 3.5" />);
export const ArrowDownToLine = make(<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 20h14" />);
export const ArrowUpFromLine = make(<path d="M12 15V4M7.5 8.5L12 4l4.5 4.5M5 20h14" />);
export const Download = ArrowDownToLine;
export const Upload = ArrowUpFromLine;

const bell = <path d="M6 17v-6a6 6 0 0 1 12 0v6l1.5 1.5h-15zM10 21h4" />;
export const Bell = make(bell);
export const BellRing = make(<>{bell}<path d="M3 9.5c.4-2.2 1.4-4 3-5.3M21 9.5c-.4-2.2-1.4-4-3-5.3" /></>);
export const BellOff = make(<>{bell}<path d="M4 4l16 16" /></>);

export const CalendarClock = make(<path d="M4 6h16v14H4zM4 10.5h16M8.5 3.5v4M15.5 3.5v4M8 14.5h2M14 14.5h2M8 17h2" />);
export const ChartColumn = make(<path d="M4 20h16M7 16.5v-5M12 16.5v-9M17 16.5v-7" />);

const cloud = <path d="M7 18.5h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7.1 9.6 4.45 4.45 0 0 0 7 18.5z" />;
export const Cloud = make(cloud);
export const CloudOff = make(<>{cloud}<path d="M4 4l16 16" /></>);
export const RefreshCw = make(<path d="M19.5 12a7.5 7.5 0 0 1-13.2 4.9M4.5 12a7.5 7.5 0 0 1 13.2-4.9M18 3.5v4h-4M6 20.5v-4h4" />);
export const RotateCcw = make(<path d="M5 12.5A7 7 0 1 0 7.2 7M4.5 3.5V8h4.5" />);

const eye = <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 9.25a2.75 2.75 0 1 1 0 5.5 2.75 2.75 0 0 1 0-5.5z" />;
export const Eye = make(eye);
export const EyeOff = make(<>{eye}<path d="M4 4l16 16" /></>);

/** Money owed: two entries passing between people. */
export const HandCoins = make(<path d="M3.5 7.5h11M11 4l3.5 3.5L11 11M20.5 16.5h-11M13 13l-3.5 3.5L13 20M18 4.5v6M6 13.5v6" />);
export const LayoutDashboard = make(<path d="M3.5 11L12 4l8.5 7M6 9v11h12V9M10 20v-5.5h4V20" />);
export const LockKeyhole = make(<path d="M5 10.5h14V20H5zM8 10.5V7.5a4 4 0 0 1 8 0v3M12 14v2.5" />);
export const LogOut = make(<path d="M10 4H5v16h5M14.5 8l4 4-4 4M18.5 12H9" />);
export const Menu = make(<path d="M4 7h16M4 12h16M4 17h16" />);
export const Monitor = make(<path d="M3.5 4.5h17v11h-17zM8 19.5h8M12 15.5v4" />);
export const Moon = make(<path d="M19.5 14.5A7.5 7.5 0 1 1 9.5 4.5a6 6 0 0 0 10 10z" />);
export const Sun = make(<path d="M12 8.25a3.75 3.75 0 1 1 0 7.5 3.75 3.75 0 0 1 0-7.5zM12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.75 1.75M16.95 16.95l1.75 1.75M5.3 18.7l1.75-1.75M16.95 7.05l1.75-1.75" />);
export const Pencil = make(<path d="M4 20h4L19 9l-4-4L4 16zM12.5 7.5l4 4" />);
/** Savings: a safe with a dial. */
export const PiggyBank = make(<path d="M4 5h16v13H4zM7 18v2.5M17 18v2.5M12 8.75a2.75 2.75 0 1 1 0 5.5 2.75 2.75 0 0 1 0-5.5zM12 8.75v-1M17 9.5v4" />);
export const Receipt = make(<path d="M6 3h12v18l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5L6 21zM9 8h6M9 11.5h6M9 15h3.5" />);
export const Search = make(<path d="M10.5 4.5a6 6 0 1 1 0 12 6 6 0 0 1 0-12zM15 15l5 5" />);
export const Settings = make(<path d="M4 7h9M17 7h3M15 4.5v5M4 17h3M11 17h9M9 14.5v5" />);
export const Smartphone = make(<path d="M7 3h10v18H7zM11 18h2" />);
export const Target = make(<path d="M12 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16zM12 8.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7zM12 11.5v1" />);
export const Tv = make(<path d="M3 7h18v12H3zM8 3l4 4 4-4" />);
export const Wallet = make(<path d="M4 6.5h13.5V9M4 6.5V19h16V9H4M15.5 14h1.5" />);
export const AlertTriangle = make(<path d="M12 4l9 16H3zM12 10v4.5M12 17v.5" />);
/** Passive income: a sprout. */
export const Leaf = make(<path d="M12 20v-8M12 12c0-4 2.5-6.5 7-6.5 0 4.5-2.5 6.5-7 6.5zM12 14.5c0-3-2-5-6-5 0 3.5 2 5 6 5z" />);
