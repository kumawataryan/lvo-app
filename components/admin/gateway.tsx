import { PayPalGlyph } from "@/components/paypal-glyph";
import { gatewayName } from "@/lib/admin/metrics";

/** Razorpay's slanted mark. Shape from Simple Icons (CC0), in Razorpay's light and dark blues. */
function RazorpayGlyph({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <path fill="#3395ff" d="M22.436 0l-11.91 7.773-1.174 4.276 6.625-4.297L11.65 24h4.391l6.395-24z" />
      <path fill="#072654" d="M14.26 10.098L3.389 17.166 1.564 24h9.008l3.688-13.902z" />
    </svg>
  );
}

/** The payment gateway's logo; any other gateway gets its first letter. */
export function GatewayIcon({ gateway, className = "h-4 w-4" }: { gateway: string; className?: string }) {
  if (gateway === "razorpay") return <RazorpayGlyph className={`shrink-0 ${className}`} />;
  if (gateway === "paypal") return <PayPalGlyph className={`shrink-0 ${className}`} />;
  return (
    <span aria-hidden="true" className={`inline-flex shrink-0 items-center justify-center rounded-sm bg-black/10 text-[9px] font-bold uppercase ${className}`}>
      {gatewayName(gateway).charAt(0)}
    </span>
  );
}

/** Logo and name together, e.g. in a list row or a filter pill. */
export function GatewayLabel({ gateway, className = "", iconClassName }: { gateway: string; className?: string; iconClassName?: string }) {
  return (
    <span className={`inline-flex min-w-0 items-center gap-1.5 ${className}`}>
      <GatewayIcon gateway={gateway} className={iconClassName} />
      <span className="truncate">{gatewayName(gateway)}</span>
    </span>
  );
}
