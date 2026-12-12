import type { BlockRole, Prediction, Profile, StyleSignature } from './types';

const STORAGE_KEY = 'inkwell.profile.v2';

export const ROLE_ORDER: BlockRole[] = ['title', 'subtitle', 'body'];

export const ROLE_META: Record<BlockRole, { label: string; hint: string }> = {
  title: { label: 'Titles', hint: 'the first line of a document' },
  subtitle: { label: 'Short headings', hint: 'single short lines, no full stop' },
  body: { label: 'Body text', hint: 'regular paragraphs' },
};

/** Placement makes titles predictable, so one example is enough for them. */
const MIN_SAMPLES: Record<BlockRole, number> = { title: 1, subtitle: 2, body: 3 };

/** Only typographic landmarks get typed formatting; prose is left alone. */
const AUTO_ROLES: BlockRole[] = ['title', 'subtitle'];

const DECAY = 0.975;

const emptyStats = () => ({
  samples: 0,
  bold: 0,
  underline: 0,
  italic: 0,
  sizes: {} as Record<string, number>,
  aligns: {} as Record<string, number>,
});

export function createProfile(): Profile {
  return {
    version: 2,
    enabled: true,
    roles: { title: emptyStats(), subtitle: emptyStats(), body: emptyStats() },
  };
}

export function loadProfile(): Profile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createProfile();
    const parsed = JSON.parse(raw) as Partial<Profile>;
    const profile = createProfile();
    profile.enabled = parsed.enabled !== false;
    for (const role of ROLE_ORDER) {
      const saved = parsed.roles?.[role];
      if (!saved) continue;
      profile.roles[role] = {
        samples: Number(saved.samples) || 0,
        bold: Number(saved.bold) || 0,
        underline: Number(saved.underline) || 0,
        italic: Number(saved.italic) || 0,
        sizes: saved.sizes && typeof saved.sizes === 'object' ? { ...saved.sizes } : {},
        aligns: saved.aligns && typeof saved.aligns === 'object' ? { ...saved.aligns } : {},
      };
    }
    return profile;
  } catch {
    return createProfile();
  }
}

export function saveProfile(profile: Profile) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    /* storage may be unavailable; the session keeps working */
  }
}

export function resetProfile(): Profile {
  const profile = createProfile();
  saveProfile(profile);
  return profile;
}

const decay = (n: number) => Math.round(n * DECAY * 10000) / 10000;

/**
 * Fold one hand-formatted block into the profile. Old evidence decays on every
 * observation, so the model follows you when your style changes.
 */
export function learnFormatting(profile: Profile, role: BlockRole, sig: StyleSignature): Profile {
  const stats = profile.roles[role];

  const sizes: Record<string, number> = {};
  for (const [key, value] of Object.entries(stats.sizes)) {
    const next = decay(value);
    if (next > 0.06) sizes[key] = next;
  }
  const aligns: Record<string, number> = {};
  for (const [key, value] of Object.entries(stats.aligns)) {
    const next = decay(value);
    if (next > 0.06) aligns[key] = next;
  }

  if (Math.abs(sig.fontSize - 1) > 0.05) {
    const key = sig.fontSize.toFixed(2);
    sizes[key] = (sizes[key] ?? 0) + 1;
  }
  if (sig.align && sig.align !== 'left' && sig.align !== 'start') {
    aligns[sig.align] = (aligns[sig.align] ?? 0) + 1;
  }

  const nextStats = {
    samples: Math.min(20, decay(stats.samples) + 1),
    bold: decay(stats.bold) + (sig.bold ? 1 : 0),
    underline: decay(stats.underline) + (sig.underline ? 1 : 0),
    italic: decay(stats.italic) + (sig.italic ? 1 : 0),
    sizes,
    aligns,
  };

  return { ...profile, roles: { ...profile.roles, [role]: nextStats } };
}

export function hasManualFormatting(sig: StyleSignature): boolean {
  return (
    sig.bold ||
    sig.underline ||
    sig.italic ||
    Math.abs(sig.fontSize - 1) > 0.05 ||
    (!!sig.align && sig.align !== 'left' && sig.align !== 'start')
  );
}

function sizeLabel(ratio: number): string {
  const rounded = Math.round(ratio * 10) / 10;
  return `${rounded.toFixed(1).replace(/\.0$/, '')}× size`;
}

function alignLabel(align: string): string {
  if (align === 'center') return 'Centered';
  if (align === 'right') return 'Right aligned';
  if (align === 'justify') return 'Justified';
  return 'Aligned';
}

/** Convert learned statistics for a role into concrete CSS, or null. */
export function predictFormatting(profile: Profile, role: BlockRole, baseSize: number): Prediction | null {
  if (!profile.enabled || !AUTO_ROLES.includes(role)) return null;
  const stats = profile.roles[role];
  if (!stats || stats.samples + 0.2 < MIN_SAMPLES[role]) return null;

  const share = (n: number) => n / stats.samples;
  const css: Prediction['css'] = {};
  const labels: string[] = [];

  if (share(stats.bold) >= 0.6) {
    css.fontWeight = '650';
    labels.push('Bold');
  }
  if (share(stats.underline) >= 0.6) {
    css.textDecoration = 'underline';
    labels.push('Underlined');
  }
  if (share(stats.italic) >= 0.6) {
    css.fontStyle = 'italic';
    labels.push('Italic');
  }

  let sizeKey = '';
  let sizeWeight = 0;
  for (const [key, value] of Object.entries(stats.sizes)) {
    if (value > sizeWeight) {
      sizeWeight = value;
      sizeKey = key;
    }
  }
  if (sizeKey && share(sizeWeight) >= 0.6) {
    const ratio = parseFloat(sizeKey);
    if (ratio > 0.5 && ratio < 4) {
      css.fontSize = `${Math.round(baseSize * ratio * 10) / 10}px`;
      labels.push(sizeLabel(ratio));
    }
  }

  let alignKey = '';
  let alignWeight = 0;
  for (const [key, value] of Object.entries(stats.aligns)) {
    if (value > alignWeight) {
      alignWeight = value;
      alignKey = key;
    }
  }
  if (alignKey && share(alignWeight) >= 0.6) {
    css.textAlign = alignKey;
    labels.push(alignLabel(alignKey));
  }

  if (labels.length === 0) return null;
  return { role, css, labels, samples: stats.samples };
}

/** Summary used by the insights rail. */
export function describeRole(
  profile: Profile,
  role: BlockRole,
): { labels: string[]; samples: number; ready: boolean } {
  const prediction = predictFormatting(profile, role, 17.5);
  return {
    labels: prediction?.labels ?? [],
    samples: Math.round(profile.roles[role].samples),
    ready: (prediction?.labels.length ?? 0) > 0,
  };
}

export function setEnabled(profile: Profile, enabled: boolean): Profile {
  return { ...profile, enabled };
}
