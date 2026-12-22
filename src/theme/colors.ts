/** Design tokens copied from the website (`src/styles.css` and `landing.css`). */
export const colors = {
  blue:"#1854c7",
  bg: '#fafbfd',
  surface: '#ffffff',
  border: '#e7eaf1',
  borderStrong: '#d3d8e2',
  text: '#1e293b',
  heading: '#0b1324',
  muted: '#64748b',
  subtle: '#94a3b8',
  label: '#334155',
  primary: '#2563eb',
  primaryHover: '#1d4ed8',
  primarySoft: '#eef3ff',
  primaryRing: 'rgba(37, 99, 235, 0.18)',
  indigo: '#4f46e5',
  violet: '#7c3aed',
  pink: '#db2777',
  navy: '#102244',
  royal: '#1854C7',
  sky: '#73C9FF',
  brandMid: '#4aa8f0',
  ink: '#0b1430',
  white: '#ffffff',
  success: '#15803d',
  successSoft: '#ecfdf3',
  successBorder: '#bbf7d0',
  successText: '#14532d',
  warning: '#b45309',
  warningSoft: '#fffbeb',
  warningBorder: '#fde68a',
  warningText: '#78350f',
  danger: '#b91c1c',
  dangerSoft: '#fef2f2',
  dangerBorder: '#fecaca',
  dangerText: '#7f1d1d',
  infoBorder: '#d3defd',
  infoText: '#1e3a8a',
  shadow: 'rgba(16, 24, 40, 0.14)',
  dangerRing: 'rgba(185, 28, 28, 0.08)',
  inputHover: '#c3cad6',
  addonHover: '#f1f4f9',
  toneVioletBg: '#f3efff',
  toneVioletFg: '#6d28d9',
  toneBlueBg: '#eef3ff',
  toneBlueFg: '#2563eb',
};

/** `.btn-primary` — linear-gradient(135deg, #2563eb 0%, #4f46e5 55%, #7c3aed 100%) */
export const gradPrimary = ['#2563eb', '#4f46e5', '#7c3aed'] as const;
export const gradPrimaryLocations = [0, 0.55, 1] as const;

/** Landing brand — linear-gradient(110deg, #102244 0%, #1854C7 48%, #4aa8f0 78%, #73C9FF 100%) */
export const gradBrand = ['#102244', '#1854C7', '#4aa8f0', '#73C9FF'] as const;
export const gradBrandLocations = [0, 0.48, 0.78, 1] as const;

/** `.gradient-text` — linear-gradient(120deg, #2563eb, #7c3aed 55%, #db2777) */
export const gradText = ['#2563eb', '#7c3aed', '#db2777'] as const;
export const gradTextLocations = [0, 0.55, 1] as const;
