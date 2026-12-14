export const design = {
  colors: {
    bg: 'var(--color-bg, #FBF9F4)',
    bgElevated: 'var(--color-bg-elevated, #FFFFFF)',
    text: 'var(--color-text, #143026)',
    textMuted: 'var(--color-text-muted, #5F7A6E)',
    primary: 'var(--color-primary, #1B5E4A)',
    primaryLight: 'var(--color-primary-light, #D6E6DC)',
    primaryDark: 'var(--color-primary-dark, #004534)',
    accent: 'var(--color-accent, #C2410C)',
    accentLight: 'var(--color-accent-light, #FDF0EB)',
    border: 'var(--color-border, #A9BFB5)',
    borderLight: 'var(--color-border-light, rgba(169,191,181,0.2))',
    shadow: 'var(--color-shadow, rgba(20,48,38,0.06))',
  },
  spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const,
  radius: { sm: 8, md: 12, lg: 16, xl: 24, full: 9999 } as const,
  shadow: {
    xs: '0 1px 2px rgba(20,48,38,0.04)',
    sm: '0 4px 12px rgba(20,48,38,0.06)',
    md: '0 8px 24px rgba(20,48,38,0.08)',
    lg: '0 16px 40px rgba(20,48,38,0.1)',
  } as const,
  transition: {
    fast: '100ms ease-out',
    base: '150ms ease-out',
    slow: '250ms ease-out',
  } as const,
  typography: {
    display: 'text-3xl font-extrabold tracking-tight',
    h1: 'text-2xl font-extrabold tracking-tight',
    h2: 'text-xl font-bold tracking-tight',
    h3: 'text-lg font-bold',
    body: 'text-sm leading-relaxed',
    bodySmall: 'text-xs leading-relaxed',
    caption: 'text-[11px] font-medium',
    label: 'text-xs font-bold uppercase tracking-wider',
    button: 'text-sm font-bold',
  } as const,
  breakpoints: {
    sm: '640px',
    md: '768px',
    lg: '1024px',
  } as const,
} as const;

export type DesignTokens = typeof design;

export const cssVars = `
  :root {
    --color-bg: #FBF9F4;
    --color-bg-elevated: #FFFFFF;
    --color-text: #143026;
    --color-text-muted: #5F7A6E;
    --color-primary: #1B5E4A;
    --color-primary-light: #D6E6DC;
    --color-primary-dark: #004534;
    --color-accent: #C2410C;
    --color-accent-light: #FDF0EB;
    --color-border: #A9BFB5;
    --color-border-light: rgba(169,191,181,0.2);
    --color-shadow: rgba(20,48,38,0.06);
  }
  .dark {
    --color-bg: #0F1115;
    --color-bg-elevated: #181C1B;
    --color-text: #F5F3EE;
    --color-text-muted: #8B9D94;
    --color-primary: #AEF0D6;
    --color-primary-light: #1B5E4A33;
    --color-primary-dark: #D8E8DE;
    --color-accent: #FB923C;
    --color-accent-light: #C2410C33;
    --color-border: #2D3A35;
    --color-border-light: rgba(169,191,181,0.15);
    --color-shadow: rgba(0,0,0,0.3);
  }
`;