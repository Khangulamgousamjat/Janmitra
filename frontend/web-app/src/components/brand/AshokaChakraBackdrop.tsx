/**
 * Faint 24-spoke Ashoka Chakra geometric wheel background watermark (APR-049).
 * - Strictly background motif only (does not alter theme palette).
 * - pointer-events-none & aria-hidden so it never blocks interaction or screen readers.
 */
export function AshokaChakraBackdrop({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-0 overflow-hidden ${className}`}
    >
      <svg
        viewBox="0 0 200 200"
        fill="none"
        stroke="currentColor"
        strokeWidth="0.6"
        className="absolute -right-40 -top-28 h-[38rem] w-[38rem] text-[#2b181b]/[0.08] md:h-[48rem] md:w-[48rem]"
      >
        <circle cx="100" cy="100" r="98" />
        <circle cx="100" cy="100" r="84" />
        <circle cx="100" cy="100" r="16" />
        {Array.from({ length: 24 }, (_, i) => (
          <line
            key={i}
            x1="100"
            y1="84"
            x2="100"
            y2="16"
            transform={`rotate(${i * 15} 100 100)`}
          />
        ))}
      </svg>
    </div>
  );
}
