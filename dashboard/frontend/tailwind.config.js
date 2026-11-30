/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Inter Variable"', '"Inter"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono Variable"', '"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      colors: {
        bg: 'var(--bg)',
        elevated: 'var(--bg-elevated)',
        surface: 'var(--surface)',
        line: 'var(--border)',
        'line-strong': 'var(--border-strong)',
        text: 'var(--text)',
        muted: 'var(--muted)',
        accent: 'var(--accent)',
        'accent-hover': 'var(--accent-hover)',
        success: 'var(--success)',
        crit: 'var(--sev-critical)',
        high: 'var(--sev-high)',
        med: 'var(--sev-medium)',
        low: 'var(--sev-low)',
        info: 'var(--sev-info)',
      },
      fontSize: {
        'page-title': ['1.75rem', { lineHeight: '1.2', fontWeight: '600' }],   // 28px/600
        'section-title': ['1rem', { lineHeight: '1.4', fontWeight: '600' }],   // 16px/600
        body: ['1rem', { lineHeight: '1.5' }],                                  // 14px
        meta: ['0.857rem', { lineHeight: '1.5' }],                              // 12px
      },
      borderRadius: {
        card: '6px',
        btn: '4px',
      },
    },
  },
  plugins: [],
}
