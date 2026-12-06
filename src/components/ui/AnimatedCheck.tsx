interface AnimatedCheckProps {
  checked: boolean;
  size?: 'sm' | 'md';
  tone?: 'accent' | 'ink';
}

// อนิเมชั่นกดติ๊กถูก: วงกลมเด้งเบาๆ + วาดเส้นถูกด้วย stroke-dashoffset
export function AnimatedCheck({
  checked,
  size = 'md',
  tone = 'accent',
}: AnimatedCheckProps) {
  const boxSize = size === 'sm' ? 'w-[18px] h-[18px]' : 'w-5 h-5';
  const activeBg =
    tone === 'ink'
      ? 'bg-ink border-ink text-canvas'
      : 'bg-accent border-accent text-on-accent';

  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-center justify-center rounded-[6px] border shrink-0 transition-colors duration-150 ${boxSize} ${
        checked ? `${activeBg} check-circle-pop` : 'bg-card border-strong text-transparent'
      }`}
    >
      <svg viewBox="0 0 16 16" className="w-3 h-3" fill="none">
        {checked && (
          <path
            d="M3.2 8.4L6.4 11.6L12.8 4.8"
            stroke="currentColor"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="check-path-draw"
          />
        )}
      </svg>
    </span>
  );
}
