// The MCL / SYSTEMS visual language: one palette per colour scheme,
// a bold sans for display text and a monospace for technical labels.

export type Mode = 'dark' | 'light';

export interface Palette {
  /**
   * The page the figures sit on: GitHub's default canvas colour, so a figure
   * has no visible box around it and runs straight on from the text.
   */
  canvas: string;
  ink: string;
  muted: string;
  /** Hairlines: grid, rules, pitch markings. Used with low opacity. */
  line: string;
  /** Raised surfaces, e.g. node fills. */
  surface: string;
  /** Restrained accent, kept for graphic marks only (not for body text). */
  accent: string;
}

export const PALETTES: Record<Mode, Palette> = {
  dark: {
    canvas: '#0d1117',
    ink: '#F4F4F4',
    muted: '#8E8E98',
    line: '#F4F4F4',
    surface: '#24242A',
    accent: '#6F9AFF',
  },
  light: {
    canvas: '#ffffff',
    ink: '#0C0C0E',
    muted: '#5C5C66',
    line: '#24242A',
    surface: '#FFFFFF',
    accent: '#6F9AFF',
  },
};

// SVGs shown through <img> cannot load web fonts, so both stacks fall back
// to fonts that ship with macOS, Windows, Linux, iOS and Android.
export const SANS = "'Inter', 'Helvetica Neue', Helvetica, Arial, 'Liberation Sans', sans-serif";
export const MONO = "'JetBrains Mono', 'SF Mono', SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace";
