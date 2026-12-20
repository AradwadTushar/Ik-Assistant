export const ELEMENT_STYLES: Record<
  string,
  {
    text: string;
    bg: string;
    border: string;
    accentBar: string;
    softWash: string;
    iconPath: string;
    dragonIconPath: string;
  }
> = {
  Chaos: {
    text: 'text-[#9B2922]',
    bg: 'bg-[#B83830]/12',
    border: 'border-[#B83830]/35',
    accentBar: 'bg-[#B83830]',
    softWash: 'from-[#B83830]/14 via-[#B83830]/5 to-transparent',
    iconPath: '/images/elements/shadow_icon.png',
    dragonIconPath: '/images/elements/shadow_dragon_icon.png',
  },
  Water: {
    text: 'text-element-water',
    bg: 'bg-[#2665A6]/12',
    border: 'border-[#2665A6]/35',
    accentBar: 'bg-[#2665A6]',
    softWash: 'from-[#2665A6]/14 via-[#2665A6]/5 to-transparent',
    iconPath: '/images/elements/water_icon.png',
    dragonIconPath: '/images/elements/water_dragon_icon.png',
  },
  Fire: {
    text: 'text-element-fire',
    bg: 'bg-[#B84435]/12',
    border: 'border-[#B84435]/35',
    accentBar: 'bg-[#B84435]',
    softWash: 'from-[#B84435]/14 via-[#B84435]/5 to-transparent',
    iconPath: '/images/elements/fire_icon.png',
    dragonIconPath: '/images/elements/fire_dragon_icon.png',
  },
  Earth: {
    text: 'text-element-earth',
    bg: 'bg-[#A6701D]/12',
    border: 'border-[#A6701D]/35',
    accentBar: 'bg-[#A6701D]',
    softWash: 'from-[#A6701D]/14 via-[#A6701D]/5 to-transparent',
    iconPath: '/images/elements/earth_icon.png',
    dragonIconPath: '/images/elements/earth_dragon_icon.png',
  },
  Lightning: {
    text: 'text-element-lightning',
    bg: 'bg-[#1D7F7A]/12',
    border: 'border-[#1D7F7A]/35',
    accentBar: 'bg-[#1D7F7A]',
    softWash: 'from-[#1D7F7A]/14 via-[#1D7F7A]/5 to-transparent',
    iconPath: '/images/elements/lightning_icon.png',
    dragonIconPath: '/images/elements/lightning_dragon_icon.png',
  },
  Wind: {
    text: 'text-element-wind',
    bg: 'bg-[#2E7D52]/12',
    border: 'border-[#2E7D52]/35',
    accentBar: 'bg-[#2E7D52]',
    softWash: 'from-[#2E7D52]/14 via-[#2E7D52]/5 to-transparent',
    iconPath: '/images/elements/wind_icon.png',
    dragonIconPath: '/images/elements/wind_dragon_icon.png',
  },
  Holy: {
    text: 'text-element-holy',
    bg: 'bg-[#B88A1E]/12',
    border: 'border-[#B88A1E]/35',
    accentBar: 'bg-[#B88A1E]',
    softWash: 'from-[#B88A1E]/14 via-[#B88A1E]/5 to-transparent',
    iconPath: '/images/elements/holy_icon.png',
    dragonIconPath: '/images/elements/holy_dragon_icon.png',
  },
  Shadow: {
    text: 'text-element-shadow',
    bg: 'bg-[#6D4596]/12',
    border: 'border-[#6D4596]/35',
    accentBar: 'bg-[#6D4596]',
    softWash: 'from-[#6D4596]/14 via-[#6D4596]/5 to-transparent',
    iconPath: '/images/elements/shadow_icon.png',
    dragonIconPath: '/images/elements/shadow_dragon_icon.png',
  },
};

export function getElementStyle(element?: string | null) {
  const key = (element || '').trim();
  return ELEMENT_STYLES[key] || ELEMENT_STYLES.Water;
}

export const QUALITY_STYLES: Record<
  string,
  {
    badge: string;
    cardBorder: string;
    cardBg: string;
    ring: string;
    headerBg: string;
    frameBg: string;
    label: string;
  }
> = {
  Chaos: {
    badge: 'bg-[#B83830]/12 text-[#8F261F] border-[#B83830]/35',
    cardBorder: 'border-[#B83830]/30 hover:border-[#B83830]/60',
    cardBg: 'bg-gradient-to-b from-[#B83830]/[0.06] to-vellum-100',
    ring: 'border-[#B83830]/55 ring-[#B83830]/40',
    headerBg: 'from-[#B83830]/15 to-[#EFE9DD]',
    frameBg: 'from-[#B83830]/15 via-vellum-200 to-vellum-300/70',
    label: 'Chaos',
  },
  Epic: {
    badge: 'bg-[#D97706]/12 text-[#9A4E04] border-[#D97706]/35',
    cardBorder: 'border-[#D97706]/30 hover:border-[#D97706]/60',
    cardBg: 'bg-gradient-to-b from-[#D97706]/[0.07] to-vellum-100',
    ring: 'border-[#D97706]/55 ring-[#D97706]/40',
    headerBg: 'from-[#D97706]/16 to-[#EFE9DD]',
    frameBg: 'from-[#D97706]/16 via-vellum-200 to-vellum-300/70',
    label: 'Epic',
  },
  Elite: {
    badge: 'bg-[#7642A8]/12 text-[#582B87] border-[#7642A8]/35',
    cardBorder: 'border-[#7642A8]/28 hover:border-[#7642A8]/55',
    cardBg: 'bg-gradient-to-b from-[#7642A8]/[0.06] to-vellum-100',
    ring: 'border-[#7642A8]/50 ring-[#7642A8]/35',
    headerBg: 'from-[#7642A8]/14 to-[#EFE9DD]',
    frameBg: 'from-[#7642A8]/14 via-vellum-200 to-vellum-300/70',
    label: 'Elite',
  },
  Rare: {
    badge: 'bg-[#2665A6]/12 text-[#1B4B7D] border-[#2665A6]/35',
    cardBorder: 'border-[#2665A6]/28 hover:border-[#2665A6]/55',
    cardBg: 'bg-gradient-to-b from-[#2665A6]/[0.06] to-vellum-100',
    ring: 'border-[#2665A6]/50 ring-[#2665A6]/35',
    headerBg: 'from-[#2665A6]/14 to-[#EFE9DD]',
    frameBg: 'from-[#2665A6]/14 via-vellum-200 to-vellum-300/70',
    label: 'Rare',
  },
  Uncommon: {
    badge: 'bg-[#2E7D52]/12 text-[#1E5C39] border-[#2E7D52]/35',
    cardBorder: 'border-[#2E7D52]/28 hover:border-[#2E7D52]/55',
    cardBg: 'bg-gradient-to-b from-[#2E7D52]/[0.06] to-vellum-100',
    ring: 'border-[#2E7D52]/50 ring-[#2E7D52]/35',
    headerBg: 'from-[#2E7D52]/14 to-[#EFE9DD]',
    frameBg: 'from-[#2E7D52]/14 via-vellum-200 to-vellum-300/70',
    label: 'Uncommon',
  },
};

export function getQualityStyle(rarity?: string | null) {
  const key = (rarity || 'Epic').trim();
  return QUALITY_STYLES[key] || QUALITY_STYLES.Epic;
}

export function getBoostStyle(boost?: string | null): string {
  const b = (boost || '').toLowerCase();
  if (b.includes('orange') || b.includes('gold')) {
    return 'bg-[#D97706]/12 text-[#9A4E04] border-[#D97706]/35';
  }
  if (b.includes('purple')) {
    return 'bg-[#7642A8]/12 text-[#582B87] border-[#7642A8]/35';
  }
  if (b.includes('blue')) {
    return 'bg-[#2665A6]/12 text-[#1B4B7D] border-[#2665A6]/35';
  }
  if (b.includes('green')) {
    return 'bg-[#2E7D52]/12 text-[#1E5C39] border-[#2E7D52]/35';
  }
  if (b.includes('red') || b.includes('chaos')) {
    return 'bg-[#B83830]/12 text-[#8F261F] border-[#B83830]/35';
  }
  return 'bg-vellum-100 text-ink-700 border-bronze-400/25';
}

export function getRoleBadgeStyle(role?: string | null): string {
  const r = (role || '').toLowerCase();
  if (r.includes('def')) return 'bg-[#2665A6]/12 text-[#1B4B7D] border-[#2665A6]/35';
  if (r.includes('att')) return 'bg-[#B83830]/12 text-[#8F261F] border-[#B83830]/35';
  if (r.includes('mag')) return 'bg-[#6D4596]/12 text-[#542D7C] border-[#6D4596]/35';
  if (r.includes('sup')) return 'bg-[#2E7D52]/12 text-[#1E5C39] border-[#2E7D52]/35';
  if (r.includes('ran')) return 'bg-[#B45309]/12 text-[#8A3B08] border-[#B45309]/35';
  return 'bg-vellum-100 text-ink-700 border-bronze-400/30';
}

export function getArtifactTierStyle(tier?: string | null): string {
  const t = (tier || '').toLowerCase();
  if (t.includes('gold') || t.includes('exclusive')) {
    return 'border-[#D97706]/45 bg-[#D97706]/12 text-[#8A4604]';
  }
  if (t.includes('silver')) {
    return 'border-[#64748B]/40 bg-[#64748B]/12 text-[#334155]';
  }
  if (t.includes('bronze')) {
    return 'border-[#9E7328]/45 bg-[#9E7328]/14 text-[#6B4A14]';
  }
  if (t.includes('unforged') || t.includes('none')) {
    return 'border-dashed border-ink-400/45 bg-vellum-200/70 text-ink-500';
  }
  return 'border-bronze-400/30 bg-vellum-100 text-ink-700';
}

export function getTroopIconPath(troopType?: string | null): string | null {
  const t = (troopType || '').toLowerCase();
  if (t.includes('bow')) return '/images/icons/bowmen_icon.png';
  if (t.includes('cav')) return '/images/icons/cavalry_icon.png';
  if (t.includes('shield')) return '/images/icons/shieldmen_icon.png';
  if (t.includes('spear')) return '/images/icons/spearmen_icon.png';
  return null;
}

export function getClassIconPath(role?: string | null): string | null {
  const r = (role || '').toLowerCase();
  if (r.includes('magic') || r.includes('mage')) return '/images/icons/magic_icon.png';
  if (r.includes('def')) return '/images/icons/defense_icon.png';
  if (r.includes('att')) return '/images/icons/attack_icon.png';
  if (r.includes('range')) return '/images/icons/range_icon.png';
  if (r.includes('sup')) return '/images/icons/support_icon.png';
  return null;
}

/**
 * Splits prose sentences or semicolon-delimited items into clean bullet points,
 * preserving numbers like 2.6.8 or Lv. 5 cleanly.
 */
export function toBullets(text?: string | null): string[] {
  if (!text) return [];
  return text
    .replace(/;\s+/g, '\n')
    .replace(/\.\s+(?=[A-Z0-9])/g, '\n')
    .split('\n')
    .map((s) => s.trim().replace(/\.$/, ''))
    .filter(Boolean);
}
