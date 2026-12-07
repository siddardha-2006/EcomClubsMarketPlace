import type { User } from '../types/models';

export interface PanelTheme {
  id: string;
  name: string;
  tagline: string;
  monogram: string;
  primaryRgb: string;
  deepRgb: string;
  tintRgb: string;
  surfaceRgb: string;
  primaryHex: string;
}

export const SUPER_ADMIN_THEME: PanelTheme = {
  id: 'maroon-white',
  name: 'Maroon & White',
  tagline: 'Super Admin Authority Theme',
  monogram: 'CC',
  primaryRgb: '128 0 0',
  deepRgb: '92 0 0',
  tintRgb: '253 242 244',
  surfaceRgb: '250 250 250',
  primaryHex: '#800000',
};

const SLUG_THEMES: Record<string, Omit<PanelTheme, 'monogram'>> = {
  'art-and-crafts': {
    id: 'artisan-terracotta',
    name: 'Artisan Terracotta',
    tagline: 'Handcrafted Studio Palette',
    primaryRgb: '154 52 18',
    deepRgb: '124 45 18',
    tintRgb: '255 247 237',
    surfaceRgb: '255 251 247',
    primaryHex: '#9A3412',
  },
  electronics: {
    id: 'circuit-cobalt',
    name: 'Circuit Cobalt',
    tagline: 'Hardware & Robotics Lab',
    primaryRgb: '15 76 129',
    deepRgb: '10 53 92',
    tintRgb: '239 246 255',
    surfaceRgb: '248 250 252',
    primaryHex: '#0F4C81',
  },
  'fashion-design': {
    id: 'atelier-plum',
    name: 'Atelier Plum',
    tagline: 'Runway & Textile Studio',
    primaryRgb: '112 26 117',
    deepRgb: '74 4 78',
    tintRgb: '253 244 255',
    surfaceRgb: '254 250 255',
    primaryHex: '#701A75',
  },
};

const DYNAMIC_CLUB_PALETTES: Array<{
  keywords: string[];
  theme: Omit<PanelTheme, 'monogram'>;
}> = [
  {
    keywords: ['robot', 'tech', 'code', 'hack', 'cyber', 'ai', 'dev', 'mech', 'elec'],
    theme: SLUG_THEMES.electronics,
  },
  {
    keywords: ['art', 'craft', 'paint', 'ceramic', 'pottery', 'sketch', 'design'],
    theme: SLUG_THEMES['art-and-crafts'],
  },
  {
    keywords: ['fashion', 'apparel', 'textile', 'style', 'couture'],
    theme: SLUG_THEMES['fashion-design'],
  },
  {
    keywords: ['eco', 'green', 'bio', 'nature', 'garden', 'plant', 'sustain', 'earth'],
    theme: {
      id: 'botanical-emerald',
      name: 'Botanical Emerald',
      tagline: 'Sustainable Campus Collective',
      primaryRgb: '4 120 87',
      deepRgb: '6 95 70',
      tintRgb: '236 253 245',
      surfaceRgb: '247 254 250',
      primaryHex: '#047857',
    },
  },
  {
    keywords: ['photo', 'film', 'media', 'camera', 'cinema', 'video'],
    theme: {
      id: 'studio-teal',
      name: 'Studio Teal',
      tagline: 'Visual & Media Production',
      primaryRgb: '15 118 110',
      deepRgb: '17 94 89',
      tintRgb: '240 253 250',
      surfaceRgb: '247 254 253',
      primaryHex: '#0F766E',
    },
  },
  {
    keywords: ['music', 'band', 'dance', 'drama', 'theater', 'theatre', 'stage', 'audio'],
    theme: {
      id: 'stage-indigo',
      name: 'Stage Indigo',
      tagline: 'Performing Arts Showcase',
      primaryRgb: '67 56 202',
      deepRgb: '49 46 129',
      tintRgb: '238 242 255',
      surfaceRgb: '248 249 255',
      primaryHex: '#4338CA',
    },
  },
  {
    keywords: ['food', 'cook', 'bake', 'culinary', 'cafe', 'coffee'],
    theme: {
      id: 'culinary-amber',
      name: 'Culinary Amber',
      tagline: 'Campus Kitchen & Bakery',
      primaryRgb: '180 83 9',
      deepRgb: '146 64 14',
      tintRgb: '255 251 235',
      surfaceRgb: '255 253 247',
      primaryHex: '#B45309',
    },
  },
  {
    keywords: ['book', 'lit', 'write', 'press', 'journal', 'debate'],
    theme: {
      id: 'editorial-slate',
      name: 'Editorial Slate',
      tagline: 'Campus Press & Literature',
      primaryRgb: '51 65 85',
      deepRgb: '30 41 59',
      tintRgb: '241 245 249',
      surfaceRgb: '248 250 252',
      primaryHex: '#334155',
    },
  },
];

function computeMonogram(clubName: string | null | undefined): string {
  const words = (clubName ?? '')
    .replace(/&/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  if (words.length === 1 && words[0].length >= 2) {
    return words[0].slice(0, 2).toUpperCase();
  }
  return 'CL';
}

function hashSlug(slug: string): number {
  let hash = 0;
  for (let i = 0; i < slug.length; i++) {
    hash = (hash * 31 + slug.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export function resolvePanelTheme(user: User | null): PanelTheme {
  if (!user || user.role !== 'club_admin') {
    return SUPER_ADMIN_THEME;
  }

  const slug = (user.club_slug ?? '').toLowerCase();
  const monogram = computeMonogram(user.club_name);

  if (slug && SLUG_THEMES[slug]) {
    return { ...SLUG_THEMES[slug], monogram };
  }

  const haystack = `${slug} ${(user.club_name ?? '').toLowerCase()}`;
  for (const entry of DYNAMIC_CLUB_PALETTES) {
    if (entry.keywords.some((kw) => haystack.includes(kw))) {
      return { ...entry.theme, monogram };
    }
  }

  const fallbackIndex = hashSlug(slug || user.club_name || 'club') % DYNAMIC_CLUB_PALETTES.length;
  return { ...DYNAMIC_CLUB_PALETTES[fallbackIndex].theme, monogram };
}

export function applyPanelTheme(theme: PanelTheme): void {
  const root = document.documentElement;
  root.style.setProperty('--brand-primary', theme.primaryRgb);
  root.style.setProperty('--brand-deep', theme.deepRgb);
  root.style.setProperty('--brand-tint', theme.tintRgb);
  root.style.setProperty('--brand-surface', theme.surfaceRgb);
}
