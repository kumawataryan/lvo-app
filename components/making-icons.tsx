// The Download and Print icons while they work: an arrow dropping into its tray, and a printer feeding out a sheet.
// Their movement is in app/globals.css (.mk-icon).

const frame = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

export function DownloadingIcon({ className = "" }: { className?: string }) {
  return (
    <svg {...frame} className={`mk-icon ${className}`}>
      <g className="mk-icon-arrow"><path d="M12 3v11" /><path d="m7.5 10 4.5 4.5 4.5-4.5" /></g>
      <path className="mk-icon-tray" d="M3.5 15.5V19a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-3.5" />
    </svg>
  );
}

export function PrintingIcon({ className = "" }: { className?: string }) {
  return (
    <svg {...frame} className={`mk-icon ${className}`}>
      <g className="mk-icon-printer">
        <path d="M6.5 8V3.5h11V8" />
        <rect x="2.5" y="8" width="19" height="8.5" rx="2.2" />
        <path d="M17.8 11.2h.01" strokeWidth={2.6} />
      </g>
      <svg x="5" y="14.5" width="14" height="9.5" viewBox="0 0 14 9.5" overflow="hidden">
        <g className="mk-icon-sheet"><rect x="1.5" y="-1" width="11" height="9" rx="1" fill="currentColor" stroke="none" /></g>
      </svg>
    </svg>
  );
}
