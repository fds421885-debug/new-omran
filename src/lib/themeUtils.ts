import { ComplexThemeConfig } from '../types';

export function extractHexColor(input?: string | null): string | null {
  if (!input) return null;
  const str = String(input).trim();
  const match = str.match(/#([0-9a-fA-F]{3,8})\b/);
  return match ? `#${match[1]}` : null;
}

export function hexToRgb(hex?: string | null): string {
  const cleanHex = extractHexColor(hex) || '#EA580C';
  let c = cleanHex.replace('#', '').trim();
  if (c.length === 3) {
    c = c.split('').map(x => x + x).join('');
  }
  const num = parseInt(c.slice(0, 6), 16);
  if (isNaN(num)) return '234, 88, 12';
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `${r}, ${g}, ${b}`;
}

export function lightenHex(hex?: string | null, percent = 0.2): string {
  const cleanHex = extractHexColor(hex) || '#EA580C';
  let c = cleanHex.replace('#', '').trim();
  if (c.length === 3) {
    c = c.split('').map(x => x + x).join('');
  }
  const num = parseInt(c.slice(0, 6), 16);
  if (isNaN(num)) return '#FB923C';
  const r = Math.min(255, Math.floor(((num >> 16) & 255) + (255 - ((num >> 16) & 255)) * percent));
  const g = Math.min(255, Math.floor(((num >> 8) & 255) + (255 - ((num >> 8) & 255)) * percent));
  const b = Math.min(255, Math.floor((num & 255) + (255 - (num & 255)) * percent));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

export function darkenHex(hex?: string | null, percent = 0.2): string {
  const cleanHex = extractHexColor(hex) || '#EA580C';
  let c = cleanHex.replace('#', '').trim();
  if (c.length === 3) {
    c = c.split('').map(x => x + x).join('');
  }
  const num = parseInt(c.slice(0, 6), 16);
  if (isNaN(num)) return '#C2410C';
  const r = Math.max(0, Math.floor(((num >> 16) & 255) * (1 - percent)));
  const g = Math.max(0, Math.floor(((num >> 8) & 255) * (1 - percent)));
  const b = Math.max(0, Math.floor((num & 255) * (1 - percent)));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

export function getRelativeLuminance(hex?: string | null): number {
  const cleanHex = extractHexColor(hex) || '#EA580C';
  let c = cleanHex.replace('#', '').trim();
  if (c.length === 3) c = c.split('').map(x => x + x).join('');
  const num = parseInt(c.slice(0, 6), 16);
  if (isNaN(num)) return 0.2;
  const r = ((num >> 16) & 255) / 255;
  const g = ((num >> 8) & 255) / 255;
  const b = (num & 255) / 255;
  const toLinear = (v: number) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function getContrastTextColor(hex?: string | null): string {
  const lum = getRelativeLuminance(hex);
  return lum >= 0.42 ? '#0F172A' : '#FFFFFF';
}

export interface IslamicThemePreset {
  id: string;
  name: string;
  subtitle: string;
  colors: ComplexThemeConfig;
}

export const WHITE_ORANGE_DUOLINGO_THEME: ComplexThemeConfig = {
  primaryColor: '#FFFFFF',
  secondaryColor: '#FFF7ED',
  accentColor: '#EA580C',
  backgroundColor: '#F8FAFC',
  surfaceColor: '#FFFFFF',
  cardColor: '#FFFFFF',
  textColor: '#0F172A',
  subtextColor: '#475569'
};

export const GOOGLE_THEME_CONFIG: ComplexThemeConfig = {
  primaryColor: '#FFFFFF',
  secondaryColor: '#EFF6FF',
  accentColor: '#2563EB',
  backgroundColor: '#F8FAFC',
  surfaceColor: '#FFFFFF',
  cardColor: '#FFFFFF',
  textColor: '#0F172A',
  subtextColor: '#475569'
};

export const ISLAMIC_THEME_PRESETS: IslamicThemePreset[] = [
  {
    id: 'omran_orange_white',
    name: 'عُمران الرسمي (أبيض وبرتقالي حيوي)',
    subtitle: 'واجهة بيضاء ناصعة مع لمسات برتقالية حيوية مجسمة وتباين عالي الوضوح',
    colors: WHITE_ORANGE_DUOLINGO_THEME
  },
  {
    id: 'duo_green_white',
    name: 'أبيض وأخضر دولينجو',
    subtitle: 'بطاقات بيضاء نظيفة مع تمييز أخضر نضر (#16A34A)',
    colors: {
      primaryColor: '#FFFFFF',
      secondaryColor: '#F0FDF4',
      accentColor: '#16A34A',
      backgroundColor: '#F8FAFC',
      surfaceColor: '#FFFFFF',
      cardColor: '#FFFFFF',
      textColor: '#0F172A',
      subtextColor: '#475569'
    }
  },
  {
    id: 'duo_blue_white',
    name: 'أبيض وأزرق سماوي',
    subtitle: 'خلفية بيضاء هادئة مع لمسات زرقاء تعليمية (#0284C7)',
    colors: {
      primaryColor: '#FFFFFF',
      secondaryColor: '#F0F9FF',
      accentColor: '#0284C7',
      backgroundColor: '#F8FAFC',
      surfaceColor: '#FFFFFF',
      cardColor: '#FFFFFF',
      textColor: '#0F172A',
      subtextColor: '#475569'
    }
  },
  {
    id: 'google_colors',
    name: 'أبيض وأزرق جوجل المعتمد',
    subtitle: 'هوية بيضاء نظيفة مستوحاة من ألوان Google Workspace',
    colors: GOOGLE_THEME_CONFIG
  },
  {
    id: 'andalusi_gold_white',
    name: 'أبيض وذهبي دافئ',
    subtitle: 'أبيض ناصع مع تمييز كهرماني ذهبي (#D97706)',
    colors: {
      primaryColor: '#FFFFFF',
      secondaryColor: '#FFFBEB',
      accentColor: '#D97706',
      backgroundColor: '#F8FAFC',
      surfaceColor: '#FFFFFF',
      cardColor: '#FFFFFF',
      textColor: '#0F172A',
      subtextColor: '#475569'
    }
  },
  {
    id: 'royal_violet_white',
    name: 'أبيض وبنفسجي ملكي',
    subtitle: 'خلفية هادئة مع لمسات بنفسجية عصرية (#7C3AED)',
    colors: {
      primaryColor: '#FFFFFF',
      secondaryColor: '#F5F3FF',
      accentColor: '#7C3AED',
      backgroundColor: '#F8FAFC',
      surfaceColor: '#FFFFFF',
      cardColor: '#FFFFFF',
      textColor: '#0F172A',
      subtextColor: '#475569'
    }
  },
  {
    id: 'mint_emerald_soft',
    name: 'زمردي نضر بخلفية ناعمة',
    subtitle: 'خلفية خضراء هادئة مع بطاقات بيضاء ولمسات زمردية (#059669)',
    colors: {
      primaryColor: '#FFFFFF',
      secondaryColor: '#ECFDF5',
      accentColor: '#059669',
      backgroundColor: '#ECFDF5',
      surfaceColor: '#FFFFFF',
      cardColor: '#FFFFFF',
      textColor: '#064E3B',
      subtextColor: '#047857'
    }
  }
];

export function generateHarmoniousIslamicPalette(
  _baseColor: string,
  accentColor: string = '#EA580C'
): ComplexThemeConfig {
  const safeAccent = extractHexColor(accentColor) || '#EA580C';
  return {
    primaryColor: '#FFFFFF',
    secondaryColor: lightenHex(safeAccent, 0.9),
    accentColor: safeAccent,
    backgroundColor: '#F8FAFC',
    surfaceColor: '#FFFFFF',
    cardColor: '#FFFFFF',
    textColor: '#0F172A',
    subtextColor: '#475569',
    isCustomized: true
  };
}

export function isCustomTheme(theme?: ComplexThemeConfig | null): boolean {
  if (!theme) return false;
  if (theme.isCustomized) return true;
  const a = (theme.accentColor || '').trim().toLowerCase();
  const bg = (theme.backgroundColor || '').trim().toLowerCase();
  if ((!a || a === '#ea580c' || a === '#f97316') && (!bg || bg === '#f8fafc')) {
    return false;
  }
  return true;
}

const LEGACY_DARK_HEXES = new Set([
  '#221007', '#2e170b', '#3b1e10', '#1d0b03',
  '#022c22', '#064e3b', '#065f46', '#021e17',
  '#131f24', '#1b2e35', '#203843', '#10191d',
  '#0f1c24', '#172c38', '#1a3746',
  '#101a24', '#0c141c', '#1c120a', '#030f1c', '#041122', '#042022'
]);

export interface ResolvedComplexTheme {
  bg: string;
  primary: string;
  secondary: string;
  card: string;
  border: string;
  cardShadow: string;
  accent: string;
  accentHover: string;
  accentShadow: string;
  accentSoft: string;
  accentSoftBorder: string;
  accentInk: string;
  accentText: string;
  text: string;
  subtext: string;
  inputBg: string;
  bgAlt: string;
  isDark: boolean;
}

/**
 * Resolves the full complex palette from supervisor-selected colors.
 * Honors custom backgroundColor, primaryColor, secondaryColor, cardColor,
 * accentColor, and textColor while guaranteeing high-contrast legibility.
 * Only upgrades unmodified legacy dark defaults from earlier builds to White + Orange.
 */
export function resolveLightTheme(theme?: ComplexThemeConfig | null): ResolvedComplexTheme {
  const rawBg = extractHexColor(theme?.backgroundColor);
  const rawPrimary = extractHexColor(theme?.primaryColor);
  const rawSecondary = extractHexColor(theme?.secondaryColor);
  const rawCard = extractHexColor(theme?.cardColor) || extractHexColor(theme?.surfaceColor);
  const rawAccent = extractHexColor(theme?.accentColor) || '#EA580C';
  const rawText = extractHexColor(theme?.textColor);
  const rawSubtext = extractHexColor(theme?.subtextColor);

  const isLegacyUntouchedDark = Boolean(
    theme &&
    !theme.isCustomized &&
    rawBg &&
    (LEGACY_DARK_HEXES.has(rawBg.toLowerCase()) || getRelativeLuminance(rawBg) < 0.42)
  );

  const isLegacyGoldOrFox =
    rawAccent.toLowerCase() === '#fbbf24' ||
    rawAccent.toLowerCase() === '#ffc800' ||
    rawAccent.toLowerCase() === '#f96b05';

  // If no theme or untouched legacy dark default -> clean White + Accent light theme
  const useLightFallback = !theme || isLegacyUntouchedDark;

  const accent = (isLegacyUntouchedDark && isLegacyGoldOrFox) ? '#EA580C' : rawAccent;
  const accentHover = lightenHex(accent, 0.1);
  const accentShadow = darkenHex(accent, 0.24);
  const accentText = getContrastTextColor(accent);

  const bg = useLightFallback ? '#F8FAFC' : (rawBg || '#F8FAFC');
  const card = useLightFallback ? '#FFFFFF' : (rawCard || rawSecondary || '#FFFFFF');
  const primary = useLightFallback ? '#FFFFFF' : (rawPrimary || card || '#FFFFFF');

  const isDarkBg = getRelativeLuminance(bg) < 0.42;
  const isDarkCard = getRelativeLuminance(card) < 0.42;
  const isDarkPrimary = getRelativeLuminance(primary) < 0.42;

  const accentSoft = isDarkCard ? darkenHex(accent, 0.72) : lightenHex(accent, 0.90);
  const accentSoftBorder = isDarkCard ? darkenHex(accent, 0.42) : lightenHex(accent, 0.64);
  const secondary = useLightFallback
    ? accentSoft
    : (rawSecondary || accentSoft);

  // High-contrast accent ink for text on card / accentSoft
  const accentLum = getRelativeLuminance(accent);
  const accentInk = isDarkCard
    ? (accentLum < 0.32 ? lightenHex(accent, 0.45) : accent)
    : (accentLum > 0.34 ? darkenHex(accent, 0.32) : darkenHex(accent, 0.14));

  // Ensure text always contrasts cleanly against card & primary surfaces
  const cardLum = getRelativeLuminance(card);
  let text = isDarkCard ? '#F8FAFC' : '#0F172A';
  if (!useLightFallback && rawText) {
    const textLum = getRelativeLuminance(rawText);
    const contrastRatio = (Math.max(cardLum, textLum) + 0.05) / (Math.min(cardLum, textLum) + 0.05);
    if (contrastRatio >= 4.2) {
      text = rawText;
    }
  }

  let subtext = isDarkCard ? '#CBD5E1' : '#475569';
  if (!useLightFallback && rawSubtext) {
    const subLum = getRelativeLuminance(rawSubtext);
    const contrastRatio = (Math.max(cardLum, subLum) + 0.05) / (Math.min(cardLum, subLum) + 0.05);
    if (contrastRatio >= 3.2) {
      subtext = rawSubtext;
    }
  }

  const border = isDarkCard
    ? lightenHex(card, 0.16)
    : card.toLowerCase() === '#ffffff'
    ? '#E2E8F0'
    : darkenHex(card, 0.13);

  const cardShadow = isDarkCard
    ? darkenHex(card, 0.36)
    : card.toLowerCase() === '#ffffff'
    ? '#CBD5E1'
    : darkenHex(card, 0.22);

  const inputBg = isDarkCard
    ? darkenHex(card, 0.18)
    : bg.toLowerCase() === card.toLowerCase()
    ? '#F8FAFC'
    : bg;

  const bgAlt = isDarkCard
    ? lightenHex(card, 0.05)
    : bg.toLowerCase() === card.toLowerCase()
    ? '#F8FAFC'
    : lightenHex(bg, 0.35);

  return {
    bg,
    primary,
    secondary,
    card,
    border,
    cardShadow,
    accent,
    accentHover,
    accentShadow,
    accentSoft,
    accentSoftBorder,
    accentInk,
    accentText,
    text,
    subtext,
    inputBg,
    bgAlt,
    isDark: isDarkBg || isDarkCard || isDarkPrimary
  };
}

/**
 * Applies the active Complex theme colors as CSS custom properties to document DOM.
 */
export function applyComplexThemeToDOM(
  theme?: ComplexThemeConfig | null,
  isInsideComplex: boolean = false
): void {
  if (typeof document === 'undefined') return;

  const resolved = resolveLightTheme(isInsideComplex ? theme : WHITE_ORANGE_DUOLINGO_THEME);

  document.body.style.backgroundColor = resolved.bg;
  document.body.style.color = resolved.text;

  if (isInsideComplex && theme) {
    document.documentElement.setAttribute('data-complex-themed', 'true');
  } else {
    document.documentElement.removeAttribute('data-complex-themed');
  }

  document.documentElement.style.setProperty('--omran-bg', resolved.bg);
  document.documentElement.style.setProperty('--omran-surface', resolved.card);
  document.documentElement.style.setProperty('--omran-primary', resolved.primary);
  document.documentElement.style.setProperty('--omran-secondary', resolved.secondary);
  document.documentElement.style.setProperty('--omran-card', resolved.card);
  document.documentElement.style.setProperty('--omran-card-shadow', resolved.cardShadow);
  document.documentElement.style.setProperty('--omran-border', resolved.border);
  document.documentElement.style.setProperty('--omran-accent', resolved.accent);
  document.documentElement.style.setProperty('--omran-accent-hover', resolved.accentHover);
  document.documentElement.style.setProperty('--omran-accent-shadow', resolved.accentShadow);
  document.documentElement.style.setProperty('--omran-accent-soft', resolved.accentSoft);
  document.documentElement.style.setProperty('--omran-accent-soft-border', resolved.accentSoftBorder);
  document.documentElement.style.setProperty('--omran-accent-ink', resolved.accentInk);
  document.documentElement.style.setProperty('--omran-accent-text', resolved.accentText);
  document.documentElement.style.setProperty('--omran-accent-rgb', hexToRgb(resolved.accent));
  document.documentElement.style.setProperty('--omran-text', resolved.text);
  document.documentElement.style.setProperty('--omran-muted', resolved.subtext);
  document.documentElement.style.setProperty('--omran-input-bg', resolved.inputBg);

  // Backwards-compatible tokens mapped dynamically to active complex palette
  document.documentElement.style.setProperty('--complex-primary', resolved.primary);
  document.documentElement.style.setProperty('--complex-primary-rgb', hexToRgb(resolved.primary));
  document.documentElement.style.setProperty('--complex-secondary', resolved.secondary);
  document.documentElement.style.setProperty('--complex-secondary-rgb', hexToRgb(resolved.secondary));
  document.documentElement.style.setProperty('--complex-accent', resolved.accent);
  document.documentElement.style.setProperty('--complex-accent-rgb', hexToRgb(resolved.accent));
  document.documentElement.style.setProperty('--complex-accent-shadow', resolved.accentShadow);
  document.documentElement.style.setProperty('--complex-accent-text', resolved.accentText);
  document.documentElement.style.setProperty('--complex-bg', resolved.bg);
  document.documentElement.style.setProperty('--complex-bg-rgb', hexToRgb(resolved.bg));
  document.documentElement.style.setProperty('--complex-card', resolved.card);
  document.documentElement.style.setProperty('--complex-card-rgb', hexToRgb(resolved.card));
  document.documentElement.style.setProperty('--complex-card-shadow', resolved.cardShadow);
  document.documentElement.style.setProperty('--complex-border', resolved.border);
  document.documentElement.style.setProperty('--complex-border-rgb', hexToRgb(resolved.border));
  document.documentElement.style.setProperty('--complex-text', resolved.text);
  document.documentElement.style.setProperty('--complex-subtext', resolved.subtext);
  document.documentElement.style.setProperty('--complex-subtext-rgb', hexToRgb(resolved.subtext));
  document.documentElement.style.setProperty('--complex-secondary-shadow', resolved.cardShadow);
}

export async function extractColorsFromImageDataUrl(dataUrl: string): Promise<{
  theme: ComplexThemeConfig;
  palette: string[];
}> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined') {
      return reject(new Error('Browser environment required for image processing'));
    }

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          return resolve({
            theme: WHITE_ORANGE_DUOLINGO_THEME,
            palette: ['#FFFFFF', '#F8FAFC', '#EA580C', '#F97316', '#0F172A']
          });
        }

        const width = 80;
        const height = 80;
        canvas.width = width;
        canvas.height = height;
        ctx.drawImage(img, 0, 0, width, height);

        const imgData = ctx.getImageData(0, 0, width, height).data;
        const colorCounts: Record<string, { r: number; g: number; b: number; count: number; sat: number; light: number }> = {};

        for (let i = 0; i < imgData.length; i += 16) {
          const r = imgData[i];
          const g = imgData[i + 1];
          const b = imgData[i + 2];
          const a = imgData[i + 3];
          if (a < 128) continue;

          const qr = Math.round(r / 16) * 16;
          const qg = Math.round(g / 16) * 16;
          const qb = Math.round(b / 16) * 16;
          const key = `${qr},${qg},${qb}`;

          const max = Math.max(r, g, b) / 255;
          const min = Math.min(r, g, b) / 255;
          const light = (max + min) / 2;
          const sat = max === min ? 0 : (max - min) / (light > 0.5 ? 2 - max - min : max + min);

          if (!colorCounts[key]) {
            colorCounts[key] = { r: qr, g: qg, b: qb, count: 0, sat, light };
          }
          colorCounts[key].count++;
        }

        const sortedColors = Object.values(colorCounts).sort((a, b) => b.count - a.count);
        const toHex = (r: number, g: number, b: number) =>
          `#${[r, g, b].map(x => Math.min(255, Math.max(0, x)).toString(16).padStart(2, '0')).join('')}`;

        const vibrantCandidates = sortedColors
          .filter(c => c.sat > 0.25 && c.light > 0.28 && c.light < 0.72)
          .sort((a, b) => (b.sat * 2 + b.count / 100) - (a.sat * 2 + a.count / 100));

        const accentRaw = vibrantCandidates[0] || { r: 234, g: 88, b: 12 };
        const accentHex = toHex(accentRaw.r, accentRaw.g, accentRaw.b);
        const theme = generateHarmoniousIslamicPalette('#FFFFFF', accentHex);

        const rawPalette = sortedColors.slice(0, 6).map(c => toHex(c.r, c.g, c.b));
        const fullPalette = Array.from(new Set(['#FFFFFF', '#F8FAFC', accentHex, ...rawPalette])).filter(Boolean);

        resolve({ theme, palette: fullPalette });
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => reject(new Error('Failed to load image for color extraction'));
    img.src = dataUrl;
  });
}

const ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

export function toArabicNumerals(num: number): string {
  return String(Math.max(1, Math.floor(num)))
    .split('')
    .map(ch => (ch >= '0' && ch <= '9' ? ARABIC_DIGITS[Number(ch)] : ch))
    .join('');
}

export function getDefaultReviewLinkTitle(indexOneBased: number): string {
  return `رابط المراجعة ${toArabicNumerals(indexOneBased)}`;
}

export function extractMeetingUrlAndCode(rawText?: string | null): { url: string; code: string } | null {
  if (!rawText) return null;
  const clean = rawText.trim();
  if (!clean) return null;

  const meetMatch = clean.match(/(?:https?:\/\/)?meet\.google\.com\/([a-z0-9-]+)/i);
  if (meetMatch && meetMatch[1]) {
    const code = meetMatch[1].split('?')[0].trim();
    return { url: `https://meet.google.com/${code}`, code };
  }

  const codeMatch = clean.match(/^([a-z]{3}-[a-z]{4}-[a-z]{3})$/i);
  if (codeMatch && codeMatch[1]) {
    const code = codeMatch[1].trim();
    return { url: `https://meet.google.com/${code}`, code };
  }

  if (/^https?:\/\//i.test(clean)) {
    return { url: clean, code: clean.split('/').pop()?.split('?')[0] || '' };
  }
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+\//i.test(clean)) {
    const normalized = `https://${clean}`;
    return { url: normalized, code: clean.split('/').pop()?.split('?')[0] || '' };
  }

  return null;
}

export function normalizeMeetingUrl(rawUrl?: string | null): string {
  if (!rawUrl) return '';
  const extracted = extractMeetingUrlAndCode(rawUrl);
  if (extracted) return extracted.url;
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

export function getDistinctComplexReviewPalette(
  theme?: ComplexThemeConfig | null,
  fallbackThemeColor?: string | null
) {
  const resolved = resolveLightTheme(theme);
  const mainBtnBg = fallbackThemeColor || resolved.accent || '#EA580C';
  const mainBtnBorder = mainBtnBg;
  const mainBtnShadow = darkenHex(mainBtnBg, 0.24);
  const mainBtnText = getContrastTextColor(mainBtnBg);

  const reviewBtnBg = '#0284C7';
  const reviewBtnBorder = '#0284C7';
  const reviewBtnShadow = '#0369A1';
  const reviewBtnText = '#FFFFFF';

  return {
    cardBg: resolved.card,
    cardBorder: resolved.border,
    cardShadow: resolved.cardShadow,
    mainBtnBg,
    mainBtnBorder,
    mainBtnShadow,
    mainBtnText,
    reviewBtnBg,
    reviewBtnBorder,
    reviewBtnShadow,
    reviewBtnText,
    reviewBoxBg: resolved.isDark ? resolved.secondary : '#F0F9FF',
    reviewBoxBorder: resolved.isDark ? resolved.border : '#BAE6FD',
    reviewBoxBottomBorder: resolved.isDark ? resolved.cardShadow : '#7DD3FC'
  };
}
