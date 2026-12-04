type IconProps = { className?: string }

function base(path: string, className?: string) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className ?? 'icon'}>
      <path
        d={path}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function IconPhone({ className }: IconProps) {
  return base(
    'M8 3.8h2.8l1.1 3.1-1.8 1a11 11 0 0 0 5 5l1-1.8 3.1 1.1V15a2 2 0 0 1-2 2.1C10.6 16.6 7.4 13.4 6.9 6.8A2 2 0 0 1 8.8 4.8',
    className,
  )
}

export function IconLine({ className }: IconProps) {
  return base('M6 6.2A2.2 2.2 0 0 1 8.2 4h7.6A2.2 2.2 0 0 1 18 6.2v6.2a2.2 2.2 0 0 1-2.2 2.2H12l-3.2 2.6v-2.6H8.2A2.2 2.2 0 0 1 6 12.4Z', className)
}

export function IconFacebook({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className ?? 'icon'}>
      <path
        fill="currentColor"
        d="M14 8.5h2.4V6H14c-2 0-3.5 1.5-3.5 3.4V11H8.2v2.4H10.5V20h2.6v-6.6h2.2l.4-2.4h-2.6V9.6c0-.6.4-1.1 1-1.1Z"
      />
    </svg>
  )
}
