export function BrandMark({ inverse = false }: { inverse?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap shrink-0">
      <svg
        width="26"
        height="26"
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect x="2" y="2" width="24" height="24" rx="6" fill="#F7CE38" stroke="#14141A" strokeWidth="2.2" />
        <rect x="6.5" y="6.5" width="7" height="7" rx="1.5" fill="#F46024" stroke="#14141A" strokeWidth="1.6" />
        <rect x="14.5" y="6.5" width="7" height="7" rx="1.5" fill="#4356D6" stroke="#14141A" strokeWidth="1.6" />
        <rect x="6.5" y="14.5" width="15" height="7" rx="1.5" fill="#A6EE9D" stroke="#14141A" strokeWidth="1.6" />
      </svg>
      <span
        className={`font-display text-[15px] sm:text-[16px] font-extrabold tracking-[-0.03em] ${
          inverse ? 'text-white' : 'text-[#14141A]'
        }`}
      >
        SAPA TECH
      </span>
    </span>
  );
}
