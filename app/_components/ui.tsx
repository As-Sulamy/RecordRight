// Small shared UI pieces, styled after the Stitch sticker sheet. Tailwind only, no component library.
// Icons are inline SVG (no icon font) so nothing loads from the network.

import type { ButtonHTMLAttributes, ReactNode, SVGProps } from "react";
import type { ComparisonStatus } from "@/lib/engine/types";

const ICONS = {
  back: "M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z",
  arrowForward: "M12 4l-1.41 1.41L16.17 11H4v2h12.17l-5.58 5.59L12 20l8-8z",
  globe:
    "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm6.93 6h-2.95a15.65 15.65 0 0 0-1.38-3.56A8.03 8.03 0 0 1 18.93 8zM12 4.04c.83 1.2 1.48 2.53 1.91 3.96h-3.82c.43-1.43 1.08-2.76 1.91-3.96zM4.26 14A8.2 8.2 0 0 1 4 12c0-.69.1-1.36.26-2h3.38a16.5 16.5 0 0 0 0 4H4.26zm.81 2h2.95c.32 1.25.78 2.45 1.38 3.56A7.99 7.99 0 0 1 5.07 16zm2.95-8H5.07a7.99 7.99 0 0 1 4.33-3.56A15.65 15.65 0 0 0 8.02 8zM12 19.96c-.83-1.2-1.48-2.53-1.91-3.96h3.82c-.43 1.43-1.08 2.76-1.91 3.96zM14.34 14H9.66a14.7 14.7 0 0 1 0-4h4.68a14.7 14.7 0 0 1 0 4zm.25 5.56c.6-1.11 1.06-2.31 1.38-3.56h2.95a8.03 8.03 0 0 1-4.33 3.56zM16.36 14a16.5 16.5 0 0 0 0-4h3.38a8.2 8.2 0 0 1 0 4h-3.38z",
  refresh:
    "M17.65 6.35A7.96 7.96 0 0 0 12 4a8 8 0 1 0 7.73 10h-2.08A6 6 0 1 1 12 6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z",
  check: "M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z",
  checkCircle:
    "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-2 15-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z",
  warning: "M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z",
  error:
    "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z",
  add: "M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z",
  trash: "M6 19a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z",
  chevronDown: "M16.59 8.59 12 13.17 7.41 8.59 6 10l6 6 6-6-1.41-1.41z",
  copy: "M16 1H4a2 2 0 0 0-2 2v14h2V3h12V1zm3 4H8a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2zm0 16H8V7h11v14z",
  share:
    "M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11A2.99 2.99 0 0 0 21 5a3 3 0 1 0-5.91.7L8.04 9.81A3 3 0 1 0 8.04 14.2l7.12 4.16c-.05.21-.08.43-.08.65A2.92 2.92 0 1 0 18 16.08z",
  print:
    "M19 8H5a3 3 0 0 0-3 3v6h4v4h12v-4h4v-6a3 3 0 0 0-3-3zm-3 11H8v-5h8v5zm3-7a1 1 0 1 1 0-2 1 1 0 0 1 0 2zm-1-9H6v4h12V3z",
  calendar:
    "M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 16H5V10h14v10zm0-12H5V6h14v2z",
  shield:
    "M12 1 3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm-2 16-4-4 1.41-1.41L10 14.17l6.59-6.59L18 9l-8 8z",
  anchor:
    "M12 2a3 3 0 0 0-1 5.83V9H8v2h3v8.93A7.01 7.01 0 0 1 5.07 14H7l-3-3-3 3h2.05A9 9 0 0 0 12 22a9 9 0 0 0 8.95-8H23l-3-3-3 3h1.93A7.01 7.01 0 0 1 13 19.93V11h3V9h-3V7.83A3 3 0 0 0 12 2zm0 2a1 1 0 1 1 0 2 1 1 0 0 1 0-2z",
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({ name, className = "size-6", ...rest }: { name: IconName } & SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className} {...rest}>
      <path d={ICONS[name]} />
    </svg>
  );
}

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost"; icon?: IconName };

export function Button({ variant = "primary", icon, className = "", children, ...rest }: ButtonProps) {
  const styles = {
    primary:
      "bg-primary text-on-primary hover:bg-on-primary-container aria-disabled:bg-surface-container-high aria-disabled:text-on-surface-variant aria-disabled:cursor-not-allowed",
    secondary:
      "bg-surface-container-lowest text-primary border border-outline-variant hover:bg-surface-container-low",
    ghost: "text-primary hover:bg-surface-container-low",
  }[variant];
  return (
    <button
      type="button"
      className={`min-h-12 w-full px-6 py-3 rounded text-label-lg inline-flex items-center justify-center gap-2 transition-colors duration-[120ms] ease-state ${styles} ${focusRing} ${className}`}
      {...rest}
    >
      {icon && <Icon name={icon} className="size-5" />}
      {children}
    </button>
  );
}

export function IconButton({ icon, label, ...rest }: { icon: IconName; label: string } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`size-11 shrink-0 rounded-full bg-surface-container-lowest border border-outline-variant text-on-surface inline-flex items-center justify-center transition-colors duration-[120ms] hover:bg-surface-container-low ${focusRing}`}
      {...rest}
    >
      <Icon name={icon} className="size-6" />
    </button>
  );
}

const STATUS_STYLE: Record<ComparisonStatus, { box: string; icon: IconName }> = {
  MATCH: { box: "bg-success-container text-on-success-container", icon: "checkCircle" },
  REVIEW: { box: "bg-warning-container text-on-warning-container", icon: "warning" },
  MISMATCH: { box: "bg-error-container text-on-error-container", icon: "error" },
};

export const statusBox = (status: ComparisonStatus) => STATUS_STYLE[status].box;
export const statusIcon = (status: ComparisonStatus) => STATUS_STYLE[status].icon;

export function StatusBadge({ status, label }: { status: ComparisonStatus; label: string }) {
  return (
    <span className={`shrink-0 inline-flex items-center gap-1 px-3 py-1 rounded-full ${statusBox(status)}`}>
      <Icon name={statusIcon(status)} className="size-4" />
      <span className="text-label-sm">{label}</span>
    </span>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`bg-surface-container-lowest border border-outline-variant rounded-md p-4 ${className}`}>{children}</div>
  );
}

export function Disclaimer({ text }: { text: string }) {
  return (
    <footer className="bg-surface-container-low rounded-md p-3">
      <p className="text-body-sm text-on-surface-variant text-center text-pretty">{text}</p>
    </footer>
  );
}

/** Each screen's heading. Focused on screen change so screen readers announce the new screen. */
export function ScreenTitle({ children }: { children: ReactNode }) {
  return (
    <h1 id="screen-title" tabIndex={-1} className="text-headline-lg text-on-surface outline-none">
      {children}
    </h1>
  );
}

export const inputClass =
  "w-full min-h-12 px-3 rounded bg-surface-container-lowest border border-outline text-body-lg text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/30 aria-invalid:border-error aria-invalid:ring-error/30";
