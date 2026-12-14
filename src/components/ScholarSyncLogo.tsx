interface ScholarSyncLogoProps {
  variant?: 'light' | 'dark';
  compact?: boolean;
  iconOnly?: boolean;
  className?: string;
}

export function ScholarSyncIcon({
  variant = 'light',
  className = 'w-8 h-8',
}: {
  variant?: 'light' | 'dark';
  className?: string;
}) {
  const capMain = variant === 'dark' ? '#F8EFE6' : '#6B0F1A';
  const capRim = variant === 'dark' ? '#E7C9A9' : '#87202D';
  const bookTop = variant === 'dark' ? '#E5B2BE' : '#D17B8F';
  const bookBottom = variant === 'dark' ? '#F8EFE6' : '#6B0F1A';
  const sparkle = '#E7C9A9';

  return (
    <svg
      viewBox="0 0 64 56"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Graduation cap */}
      <path d="M32 6L10 15.5L32 25L54 15.5L32 6Z" fill={capMain} />
      <path d="M19 20.5V27.5C19 31.2 24.8 34 32 34C39.2 34 45 31.2 45 27.5V20.5L32 26.2L19 20.5Z" fill={capRim} />
      <path d="M51 17V29" stroke={sparkle} strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="51" cy="30" r="2" fill={sparkle} />

      {/* Open academic book */}
      <path
        d="M32 49.5C25.5 44.5 16.5 42.2 6.5 42.2V28.5C16.5 28.5 25.5 31.2 32 36.2C38.5 31.2 47.5 28.5 57.5 28.5V42.2C47.5 42.2 38.5 44.5 32 49.5Z"
        fill={bookTop}
      />
      <path
        d="M32 52C25 46.5 16.5 44.2 6.5 44.2V40.5C16.5 40.5 25 42.8 32 48.2C39 42.8 47.5 40.5 57.5 40.5V44.2C47.5 44.2 39 46.5 32 52Z"
        fill={bookBottom}
      />
      {/* Subtle center spine */}
      <path d="M32 36V49.5" stroke={variant === 'dark' ? '#6B0F1A' : '#F8EFE6'} strokeWidth="1.6" />

      {/* Academic sparkle accent */}
      <path
        d="M52 5L53.6 8.4L57 10L53.6 11.6L52 15L50.4 11.6L47 10L50.4 8.4L52 5Z"
        fill={sparkle}
      />
    </svg>
  );
}

export function ScholarSyncLogo({
  variant = 'light',
  compact = false,
  iconOnly = false,
  className = '',
}: ScholarSyncLogoProps) {
  if (iconOnly) {
    return <ScholarSyncIcon variant={variant} className={className || 'w-8 h-8'} />;
  }

  return (
    <span className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 ${className}`}>
      <ScholarSyncIcon variant={variant} className={compact ? 'w-7 h-7 shrink-0' : 'w-9 h-9 shrink-0'} />
      <span
        className={`font-editorial font-bold tracking-tight leading-none ${
          compact ? 'text-[1.25rem]' : 'text-[1.5rem]'
        }`}
      >
        <span className={variant === 'dark' ? 'text-[#F8EFE6]' : 'text-[#6B0F1A] dark:text-[#F8EFE6]'}>
          Scholar
        </span>
        <span className={variant === 'dark' ? 'text-[#E5B2BE]' : 'text-[#AD586C] dark:text-[#D17B8F]'}>
          Sync
        </span>
      </span>
    </span>
  );
}
