import type { ReactNode, SVGProps } from 'react';

/**
 * The app's own icon set: two-tone. A 1.75 outline with round ends and corners on a 24px grid,
 * plus a soft fill of the same colour on the main shape (strength set by --icon-tint in CSS).
 */
export type IconProps = Omit<SVGProps<SVGSVGElement>, 'children'> & { size?: number; strokeWidth?: number };
export type Icon = (p: IconProps) => ReactNode;

function make(paths: ReactNode, tint?: ReactNode): Icon {
  return function Glyph({ size = 18, strokeWidth = 1.75, ...rest }: IconProps) {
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
        {tint && <g className="ic-tint">{tint}</g>}
        {paths}
      </svg>
    );
  };
}

/** A small filled dot (keyholes, clasps, calendar days). */
const dot = (cx: number, cy: number, r = 1) => <circle cx={cx} cy={cy} r={r} fill="currentColor" stroke="none" />;

/* ---------- Actions ---------- */
export const Plus = make(<path d="M12 5v14M5 12h14" />);
export const X = make(<path d="M6 6l12 12M18 6L6 18" />);
export const Check = make(<path d="M4.5 12.5l5 5L19.5 7" />);
export const ChevronRight = make(<path d="M9.5 5.5L16 12l-6.5 6.5" />);
export const Pencil = make(<><path d="M15.2 4.8a2.1 2.1 0 0 1 3 3L8.5 17.5 4 19l1.5-4.5z" /><path d="M13.5 6.5l4 4" /></>, <path d="M15.2 4.8a2.1 2.1 0 0 1 3 3L8.5 17.5 4 19l1.5-4.5z" />);
export const Search = make(<><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></>, <circle cx="11" cy="11" r="6.5" />);
export const Menu = make(<path d="M4 7h16M4 12h16M4 17h11" />);
export const RefreshCw = make(<path d="M20 11.5A8 8 0 0 0 5.6 7.2M4 12.5a8 8 0 0 0 14.4 4.3M20 4v5h-5M4 20v-5h5" />);
export const RotateCcw = make(<path d="M4 12a8 8 0 1 0 2.35-5.65L4 8.7M4 4v4.7h4.7" />);
export const LogOut = make(<path d="M10 4H6.5A2.5 2.5 0 0 0 4 6.5v11A2.5 2.5 0 0 0 6.5 20H10M15 8l4 4-4 4M19 12H9.5" />);

/* ---------- Arrows ---------- */
export const ArrowUpRight = make(<path d="M7 17L17 7M8.5 7H17v8.5" />);
export const ArrowDownLeft = make(<path d="M17 7L7 17M15.5 17H7V8.5" />);
export const ArrowLeftRight = make(<path d="M4 8.5h15.5M16 5l3.5 3.5L16 12M20 15.5H4.5M8 12l-3.5 3.5L8 19" />);
export const ArrowDownToLine = make(<path d="M12 3.5v11.5M7.5 10.5L12 15l4.5-4.5M5 20h14" />);
export const ArrowUpFromLine = make(<path d="M12 15V3.5M7.5 8L12 3.5 16.5 8M5 20h14" />);
export const Download = ArrowDownToLine;
export const Upload = ArrowUpFromLine;

/* ---------- Status ---------- */
const bell = <><path d="M18 16.5V11a6 6 0 1 0-12 0v5.5L4.5 18h15z" /><path d="M10 20.5a2 2 0 0 0 4 0" /></>;
export const Bell = make(bell, <path d="M18 16.5V11a6 6 0 1 0-12 0v5.5L4.5 18h15z" />);
export const BellRing = make(<>{bell}<path d="M2.8 8.5A9 9 0 0 1 5.2 3.8M21.2 8.5a9 9 0 0 0-2.4-4.7" /></>, <path d="M18 16.5V11a6 6 0 1 0-12 0v5.5L4.5 18h15z" />);
export const BellOff = make(<>{bell}<path d="M3 3l18 18" /></>);
export const AlertTriangle = make(<><path d="M10.3 4.3L2.9 17.4a2 2 0 0 0 1.7 3h14.8a2 2 0 0 0 1.7-3L13.7 4.3a2 2 0 0 0-3.4 0z" /><path d="M12 9.5v4" />{dot(12, 16.9)}</>, <path d="M10.3 4.3L2.9 17.4a2 2 0 0 0 1.7 3h14.8a2 2 0 0 0 1.7-3L13.7 4.3a2 2 0 0 0-3.4 0z" />);
const cloud = <path d="M7 19h10.5a4.2 4.2 0 0 0 .6-8.35 6.2 6.2 0 0 0-11.9 1.6A3.4 3.4 0 0 0 7 19z" />;
export const Cloud = make(cloud, <path d="M7 19h10.5a4.2 4.2 0 0 0 .6-8.35 6.2 6.2 0 0 0-11.9 1.6A3.4 3.4 0 0 0 7 19z" />);
export const CloudOff = make(<>{cloud}<path d="M3 3l18 18" /></>);
export const Eye = make(<><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="3" /></>, <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />);
export const EyeOff = make(
  <path d="M3 3l18 18M10.6 5.6c.45-.07.92-.1 1.4-.1 6 0 9.5 6.5 9.5 6.5a16 16 0 0 1-2.7 3.5M6.6 6.6C4 8.3 2.5 12 2.5 12s3.5 6.5 9.5 6.5c1.9 0 3.6-.6 5-1.5M9.9 9.9a3 3 0 0 0 4.2 4.2" />,
);
export const LockKeyhole = make(<><rect x="4.5" y="10.5" width="15" height="10" rx="2.5" /><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3M12 14.5v2.5" /></>, <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" />);

/* ---------- Navigation and places ---------- */
export const LayoutDashboard = make(
  <><rect x="3.5" y="3.5" width="7.5" height="9" rx="2" /><rect x="13" y="3.5" width="7.5" height="5.5" rx="2" /><rect x="13" y="11" width="7.5" height="9.5" rx="2" /><rect x="3.5" y="14.5" width="7.5" height="6" rx="2" /></>, <><rect x="3.5" y="3.5" width="7.5" height="9" rx="2" /><rect x="13" y="11" width="7.5" height="9.5" rx="2" /></>);
/** Money owed: an open hand holding a coin. */
export const HandCoins = make(
  <><circle cx="15.5" cy="6.5" r="3" /><path d="M2.5 13.5H6l3.2-1.5h4.3a1.75 1.75 0 0 1 0 3.5H10.5" /><path d="M13.5 15.5l4.8-2.3a1.8 1.8 0 0 1 1.7 3.1L13.8 20H2.5" /></>, <circle cx="15.5" cy="6.5" r="3" />);
export const Wallet = make(
  <><path d="M18.5 7.5V6a2 2 0 0 0-2-2H5.5A2.5 2.5 0 0 0 3 6.5" /><path d="M3 6.5v11A2.5 2.5 0 0 0 5.5 20H19a2 2 0 0 0 2-2V9.5a2 2 0 0 0-2-2H5.5A2.5 2.5 0 0 1 3 5" />{dot(16.5, 13.75, 1.15)}</>, <path d="M3 7.5h16a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5.5A2.5 2.5 0 0 1 3 17.5z" />);
export const Receipt = make(<><path d="M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16l-3-2-3 2-3-2z" /><path d="M9.5 8h5M9.5 11.5h5M9.5 15h3" /></>, <path d="M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16l-3-2-3 2-3-2z" />);
/** Savings: a piggy bank. */
export const PiggyBank = make(
  <><path d="M5 12a6.5 6 0 0 1 6.5-6h2.2a6.4 6 0 0 1 3.9 1.3L20 6v3.2a6 6 0 0 1 .9 1.8H22v3.5h-1.4a6.2 6.2 0 0 1-2.6 2.8V20h-3v-1.5h-4V20H8v-2.9A6 6 0 0 1 5 12z" /><path d="M10 9h3.5M5 11.5c-1.2 0-2-.8-2-2" />{dot(16.5, 11, 0.9)}</>, <path d="M5 12a6.5 6 0 0 1 6.5-6h2.2a6.4 6 0 0 1 3.9 1.3L20 6v3.2a6 6 0 0 1 .9 1.8H22v3.5h-1.4a6.2 6.2 0 0 1-2.6 2.8V20h-3v-1.5h-4V20H8v-2.9A6 6 0 0 1 5 12z" />);
export const ChartColumn = make(<><path d="M3.5 20.5h17" /><rect x="5" y="11" width="3.5" height="6.5" rx="1" /><rect x="10.25" y="5.5" width="3.5" height="12" rx="1" /><rect x="15.5" y="8.5" width="3.5" height="9" rx="1" /></>, <><rect x="5" y="11" width="3.5" height="6.5" rx="1" /><rect x="10.25" y="5.5" width="3.5" height="12" rx="1" /><rect x="15.5" y="8.5" width="3.5" height="9" rx="1" /></>);
/** Settings: three sliders. */
export const Settings = make(
  <><path d="M4 6.5h9M17 6.5h3M4 12h3M11 12h9M4 17.5h11M19 17.5h1" /><circle cx="15" cy="6.5" r="2" /><circle cx="9" cy="12" r="2" /><circle cx="17" cy="17.5" r="2" /></>, <><circle cx="15" cy="6.5" r="2" /><circle cx="9" cy="12" r="2" /><circle cx="17" cy="17.5" r="2" /></>);
export const CalendarClock = make(
  <><rect x="3.5" y="5" width="17" height="15.5" rx="2.5" /><path d="M3.5 10h17M8 3v4M16 3v4" />{dot(8, 14)}{dot(12, 14)}{dot(16, 14)}{dot(8, 17.3)}{dot(12, 17.3)}</>, <path d="M3.5 10V7.5A2.5 2.5 0 0 1 6 5h12a2.5 2.5 0 0 1 2.5 2.5V10z" />);
export const Target = make(<><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="5" />{dot(12, 12, 1.6)}</>, <circle cx="12" cy="12" r="5" />);
/** Passive income: a sprout. */
export const Leaf = make(<path d="M12 21v-9M12 12c0-4.5 2.8-7.5 8-7.5 0 5-2.8 7.5-8 7.5zM12 14.5c0-3.5-2.4-6-6.5-6 0 4 2.4 6 6.5 6z" />, <path d="M12 12c0-4.5 2.8-7.5 8-7.5 0 5-2.8 7.5-8 7.5zM12 14.5c0-3.5-2.4-6-6.5-6 0 4 2.4 6 6.5 6z" />);

/* ---------- Devices and appearance ---------- */
export const Monitor = make(<><rect x="3" y="4" width="18" height="12.5" rx="2" /><path d="M8.5 20.5h7M12 16.5v4" /></>, <rect x="3" y="4" width="18" height="12.5" rx="2" />);
export const Smartphone = make(<><rect x="6.5" y="2.5" width="11" height="19" rx="2.5" /><path d="M11 18.5h2" /></>, <rect x="6.5" y="2.5" width="11" height="19" rx="2.5" />);
export const Tv = make(<><rect x="3" y="6.5" width="18" height="13" rx="2.5" /><path d="M8 2.5l4 4 4-4" /></>, <rect x="3" y="6.5" width="18" height="13" rx="2.5" />);
export const Moon = make(<path d="M20 14.2A8.5 8.5 0 1 1 9.8 4a6.8 6.8 0 0 0 10.2 10.2z" />, <path d="M20 14.2A8.5 8.5 0 1 1 9.8 4a6.8 6.8 0 0 0 10.2 10.2z" />);
export const Sun = make(
  <><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" /></>, <circle cx="12" cy="12" r="4" />);

/* ---------- Categories ---------- */
export const House = make(<path d="M3.5 10.5L12 3.5l8.5 7M5.5 9v10.5a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V9M10 20.5V15h4v5.5" />, <path d="M5.5 9L12 3.9 18.5 9v10.5a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1z" />);
export const Bolt = make(<path d="M13 2.5L4.5 13.5H11l-1 8 8.5-11H12z" />, <path d="M13 2.5L4.5 13.5H11l-1 8 8.5-11H12z" />);
export const Cart = make(<><path d="M2.5 3.5h2.2l2.4 11.2a1.5 1.5 0 0 0 1.5 1.2h8.3a1.5 1.5 0 0 0 1.45-1.1L20.5 7.5H5.8" /><circle cx="9" cy="19.5" r="1.3" /><circle cx="17" cy="19.5" r="1.3" /></>, <path d="M5.8 7.5h14.7l-1.65 7.3a1.5 1.5 0 0 1-1.45 1.1H8.6a1.5 1.5 0 0 1-1.5-1.2z" />);
export const Utensils = make(<path d="M7 3v7a2 2 0 0 0 2 2v9M11 3v7a2 2 0 0 1-2 2M9 3v6M17 21V3c-2 1.5-3 4-3 7v3h3" />);
export const Car = make(<><path d="M3.5 15v-2.5l1.8-4.6a2 2 0 0 1 1.9-1.4h9.6a2 2 0 0 1 1.9 1.4l1.8 4.6V15a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 15zM3.5 12.5h17M6.5 16.5v2M17.5 16.5v2" />{dot(7.5, 14.3, 0.9)}{dot(16.5, 14.3, 0.9)}</>, <path d="M3.5 15v-2.5l1.8-4.6a2 2 0 0 1 1.9-1.4h9.6a2 2 0 0 1 1.9 1.4l1.8 4.6V15a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 15z" />);
export const Heart = make(<path d="M12 20s-7.5-4.6-8.5-9.5A4.6 4.6 0 0 1 12 6.8a4.6 4.6 0 0 1 8.5 3.7C19.5 15.4 12 20 12 20z" />, <path d="M12 20s-7.5-4.6-8.5-9.5A4.6 4.6 0 0 1 12 6.8a4.6 4.6 0 0 1 8.5 3.7C19.5 15.4 12 20 12 20z" />);
export const GradCap = make(<path d="M2.5 9L12 4.5 21.5 9 12 13.5zM6.5 11v5c1.5 1.5 3.5 2.3 5.5 2.3s4-.8 5.5-2.3v-5M21.5 9v5" />, <path d="M2.5 9L12 4.5 21.5 9 12 13.5z" />);
export const Bag = make(<path d="M5 7.5h14l-1 12.5a1.5 1.5 0 0 1-1.5 1.4h-9A1.5 1.5 0 0 1 6 20zM9 10V6.5a3 3 0 0 1 6 0V10" />, <path d="M5 7.5h14l-1 12.5a1.5 1.5 0 0 1-1.5 1.4h-9A1.5 1.5 0 0 1 6 20z" />);
export const Ticket = make(<path d="M3.5 7.5A1.5 1.5 0 0 1 5 6h14a1.5 1.5 0 0 1 1.5 1.5V10a2 2 0 0 0 0 4v2.5A1.5 1.5 0 0 1 19 18H5a1.5 1.5 0 0 1-1.5-1.5V14a2 2 0 0 0 0-4zM14.5 6v2M14.5 11v2M14.5 16v2" />, <path d="M3.5 7.5A1.5 1.5 0 0 1 5 6h14a1.5 1.5 0 0 1 1.5 1.5V10a2 2 0 0 0 0 4v2.5A1.5 1.5 0 0 1 19 18H5a1.5 1.5 0 0 1-1.5-1.5V14a2 2 0 0 0 0-4z" />);
export const Shield = make(<path d="M12 3l7.5 3v5.5c0 4.5-3.2 8-7.5 9.5-4.3-1.5-7.5-5-7.5-9.5V6zM9 12l2 2 4-4" />, <path d="M12 3l7.5 3v5.5c0 4.5-3.2 8-7.5 9.5-4.3-1.5-7.5-5-7.5-9.5V6z" />);
export const Landmark = make(<path d="M3 9.5L12 4l9 5.5zM3.5 20.5h17M6 10.5v7M10 10.5v7M14 10.5v7M18 10.5v7" />, <path d="M3 9.5L12 4l9 5.5z" />);
export const Users = make(<><circle cx="9" cy="8" r="3.2" /><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5" /><circle cx="17" cy="9" r="2.5" /><path d="M16.5 14.6c2.6.2 4.5 2 4.5 4.9" /></>, <><circle cx="9" cy="8" r="3.2" /><circle cx="17" cy="9" r="2.5" /></>);
export const Dots = make(<>{dot(6, 12, 1.4)}{dot(12, 12, 1.4)}{dot(18, 12, 1.4)}</>);
export const Briefcase = make(<><rect x="3" y="7" width="18" height="13" rx="2.5" /><path d="M8.5 7V5.5A1.5 1.5 0 0 1 10 4h4a1.5 1.5 0 0 1 1.5 1.5V7M3 12.5h18" /></>, <rect x="3" y="7" width="18" height="13" rx="2.5" />);
export const Laptop = make(<><rect x="5" y="4.5" width="14" height="10.5" rx="1.5" /><path d="M2.5 19h19" /></>, <rect x="5" y="4.5" width="14" height="10.5" rx="1.5" />);
export const Store = make(<path d="M4.5 11v9.5h15V11M3 9.5L4.5 4h15L21 9.5a2.25 2.25 0 0 1-4.5.5 2.25 2.25 0 0 1-4.5 0 2.25 2.25 0 0 1-4.5 0A2.25 2.25 0 0 1 3 9.5zM10 20.5V16h4v4.5" />, <path d="M4.5 11h15v9.5h-15z" />);
export const TrendUp = make(<path d="M3 17l6-6 4 4 8-8M15 7h6v6" />);
export const Building = make(<><rect x="5" y="3" width="14" height="18" rx="1.5" /><path d="M9 7.5h1M14 7.5h1M9 11.5h1M14 11.5h1M10.5 21v-4h3v4" /></>, <rect x="5" y="3" width="14" height="18" rx="1.5" />);
export const Play = make(<><rect x="3" y="5.5" width="18" height="13" rx="3" /><path d="M10 9.5v5l4.5-2.5z" /></>, <rect x="3" y="5.5" width="18" height="13" rx="3" />);
export const Percent = make(<><path d="M19 5L5 19" /><circle cx="7" cy="7" r="2.3" /><circle cx="17" cy="17" r="2.3" /></>, <><circle cx="7" cy="7" r="2.3" /><circle cx="17" cy="17" r="2.3" /></>);
export const Gift = make(<><rect x="3.5" y="8" width="17" height="4" rx="1" /><path d="M5 12v7.5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V12M12 8v12.5M12 8C10.5 5 7 4.5 7 6.5S10 8 12 8zM12 8c1.5-3 5-3.5 5-1.5S14 8 12 8z" /></>, <><rect x="3.5" y="8" width="17" height="4" rx="1" /><path d="M5 12h14v7.5a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1z" /></>);
export const Coins = make(<><path d="M3.5 7c0-1.4 2.9-2.5 6.5-2.5s6.5 1.1 6.5 2.5-2.9 2.5-6.5 2.5S3.5 8.4 3.5 7zM3.5 7v4.5c0 1.4 2.9 2.5 6.5 2.5M3.5 11.5V16c0 1.4 2.9 2.5 6.5 2.5M16.5 7v2" /><circle cx="16.5" cy="15" r="4.5" /></>, <circle cx="16.5" cy="15" r="4.5" />);
