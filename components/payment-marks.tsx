import type { ReactNode } from "react";

/** A payment mark on a small white card, like the ones at a shop's till. Drawn on a 36 × 24 grid, shown at 27 × 18. */
function Mark({ label, children }: { label: string; children: ReactNode }) {
  return (
    <svg role="img" aria-label={label} viewBox="0 0 36 24" className="h-[18px] w-[27px] shrink-0">
      <rect x="0.5" y="0.5" width="35" height="23" rx="4.5" fill="#fff" stroke="rgba(0,0,0,.12)" />
      {children}
    </svg>
  );
}

// The orange and green arrow that UPI and RuPay share.
const arrow = (x: number) => <><path d={`M${x} 7.5l3.2 4.5-3.2 4.5z`} fill="#f37021" /><path d={`M${x + 2.4} 7.5l3.2 4.5-3.2 4.5z`} fill="#00a651" /></>;

const word = (text: string, x: number, fill: string, size = 8.6) => (
  <text x={x} y="15.2" fontFamily="Arial, Helvetica, sans-serif" fontSize={size} fontWeight="900" fontStyle="italic" fill={fill} letterSpacing="-0.2">{text}</text>
);

/** UPI, Visa, Mastercard and RuPay: what Razorpay takes from India, shown under its button. */
export function IndianPaymentMarks({ className = "" }: { className?: string }) {
  return (
    <span className={`flex items-center gap-1 ${className}`}>
      <Mark label="UPI">{word("UPI", 6.5, "#5f6368")}{arrow(23.5)}</Mark>
      <Mark label="Visa">{word("VISA", 6.8, "#1a1f71", 9.4)}</Mark>
      <Mark label="Mastercard"><circle cx="14.6" cy="12" r="6" fill="#eb001b" /><circle cx="21.4" cy="12" r="6" fill="#f79e1b" /><path d="M18 7.05a6 6 0 0 1 0 9.9 6 6 0 0 1 0-9.9z" fill="#ff5f00" /></Mark>
      <Mark label="RuPay">{word("RuPay", 3, "#1b3281", 7.4)}{arrow(27.4)}</Mark>
    </span>
  );
}

/** Visa and Mastercard: what Razorpay takes from outside India (international cards, in dollars). */
export function CardPaymentMarks({ className = "" }: { className?: string }) {
  return (
    <span className={`flex items-center gap-1 ${className}`}>
      <Mark label="Visa">{word("VISA", 6.8, "#1a1f71", 9.4)}</Mark>
      <Mark label="Mastercard"><circle cx="14.6" cy="12" r="6" fill="#eb001b" /><circle cx="21.4" cy="12" r="6" fill="#f79e1b" /><path d="M18 7.05a6 6 0 0 1 0 9.9 6 6 0 0 1 0-9.9z" fill="#ff5f00" /></Mark>
    </span>
  );
}
