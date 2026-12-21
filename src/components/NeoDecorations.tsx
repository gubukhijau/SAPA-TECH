export function SquiggleYellow({ className = 'w-20 h-12' }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 72" fill="none" className={className} aria-hidden="true">
      <path
        d="M12 56C12 34 12 16 24 16C36 16 36 56 48 56C60 56 60 16 72 16C84 16 84 56 96 56C108 56 108 32 108 18"
        stroke="#14141A"
        strokeWidth="13"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M12 56C12 34 12 16 24 16C36 16 36 56 48 56C60 56 60 16 72 16C84 16 84 56 96 56C108 56 108 32 108 18"
        stroke="#F7CE38"
        strokeWidth="9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function FlowerOrange({ className = 'w-12 h-12' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <path
        d="M32 6C36.8 6 40 12.2 40 17.8C44.9 14.3 51.9 15.1 54.6 19.8C57.3 24.5 53.7 30.8 48.2 32C53.7 33.2 57.3 39.5 54.6 44.2C51.9 48.9 44.9 49.7 40 46.2C40 51.8 36.8 58 32 58C27.2 58 24 51.8 24 46.2C19.1 49.7 12.1 48.9 9.4 44.2C6.7 39.5 10.3 33.2 15.8 32C10.3 30.8 6.7 24.5 9.4 19.8C12.1 15.1 19.1 14.3 24 17.8C24 12.2 27.2 6 32 6Z"
        fill="#F46024"
        stroke="#14141A"
        strokeWidth="2.5"
      />
      <circle cx="32" cy="32" r="6" fill="#F7CE38" stroke="#14141A" strokeWidth="2" />
    </svg>
  );
}

export function SparkleYellow({ className = 'w-9 h-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <path
        d="M24 3L29.5 18.5L45 24L29.5 29.5L24 45L18.5 29.5L3 24L18.5 18.5L24 3Z"
        fill="#F7CE38"
        stroke="#14141A"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function BurstLime({
  labelTop,
  labelBottom,
  className = 'w-36 h-24',
}: {
  labelTop: string;
  labelBottom: string;
  className?: string;
}) {
  return (
    <div className={`relative inline-flex items-center justify-center ${className}`}>
      <svg viewBox="0 0 180 120" fill="none" className="w-full h-full" aria-hidden="true">
        <path
          d="M90 6L103 22L124 10L128 30L152 24L147 45L172 48L158 64L174 82L150 86L154 106L129 98L121 116L99 102L86 116L74 99L50 109L52 89L24 91L36 73L10 66L30 52L12 37L38 35L32 16L58 26L67 8L82 22L90 6Z"
          fill="#A6EE9D"
          stroke="#14141A"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center px-4 text-center leading-tight">
        <span className="font-display text-[10px] sm:text-[11px] font-extrabold text-[#14141A]">
          {labelTop}
        </span>
        <span className="font-mono text-[9px] sm:text-[10px] font-semibold text-[#14141A] mt-0.5">
          {labelBottom}
        </span>
      </div>
    </div>
  );
}

export function ExclamationSticker({ className = 'w-9 h-14' }: { className?: string }) {
  return (
    <svg viewBox="0 0 42 64" fill="none" className={className} aria-hidden="true">
      <path d="M15 6L34 10L24 41L10 38L15 6Z" fill="#FFFDF8" stroke="#14141A" strokeWidth="2.5" strokeLinejoin="round" />
      <circle cx="15" cy="52" r="5.5" fill="#F7CE38" stroke="#14141A" strokeWidth="2.5" />
    </svg>
  );
}

export function ChevronsYellow({ className = 'w-16 h-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 84 44" fill="none" className={className} aria-hidden="true">
      <path d="M6 6L24 22L6 38V6Z" fill="#F7CE38" stroke="#14141A" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M30 6L48 22L30 38V6Z" fill="#F7CE38" stroke="#14141A" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M54 6L72 22L54 38V6Z" fill="#F7CE38" stroke="#14141A" strokeWidth="2.5" strokeLinejoin="round" />
    </svg>
  );
}

export function CloverGreen({ className = 'w-16 h-16' }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
      <circle cx="28" cy="28" r="16" fill="#A6EE9D" stroke="#14141A" strokeWidth="2.5" />
      <circle cx="52" cy="28" r="16" fill="#A6EE9D" stroke="#14141A" strokeWidth="2.5" />
      <circle cx="28" cy="52" r="16" fill="#A6EE9D" stroke="#14141A" strokeWidth="2.5" />
      <circle cx="52" cy="52" r="16" fill="#A6EE9D" stroke="#14141A" strokeWidth="2.5" />
      <circle cx="40" cy="40" r="13" fill="#A6EE9D" />
    </svg>
  );
}

export function RingSticker({
  color = '#9B7EDE',
  className = 'w-10 h-10',
}: {
  color?: string;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <circle cx="24" cy="24" r="16" stroke={color} strokeWidth="9" />
      <circle cx="24" cy="24" r="20.5" stroke="#14141A" strokeWidth="2" />
      <circle cx="24" cy="24" r="11.5" stroke="#14141A" strokeWidth="2" />
    </svg>
  );
}
