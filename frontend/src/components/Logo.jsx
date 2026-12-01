/**
 * CodeDuel mark: two angle brackets squaring off, one per duelist.
 */
function Logo({ size = 28, onDark = false }) {
    return (
        <span className="logo-lockup" style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
            <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
                <rect width="32" height="32" rx="7" fill={onDark ? '#ffffff' : '#15172B'} />
                <path
                    d="M7 9l7 7-7 7"
                    fill="none"
                    stroke={onDark ? '#2B50FF' : '#5B7BFF'}
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
                <path
                    d="M25 9l-7 7 7 7"
                    fill="none"
                    stroke={onDark ? '#F0364F' : '#FF5A70'}
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
            </svg>
            <span
                className="display"
                style={{ fontSize: size * 0.86, lineHeight: 1, color: onDark ? '#fff' : 'var(--ink)' }}
            >
                CodeDuel
            </span>
        </span>
    );
}

export default Logo;
