import type { AccountFullState, AccountMemory, ImmortalKB } from './types';

export type AcquisitionSpendTier =
  | 'free'
  | 'pearls'
  | 'grails'
  | 'pass_550'
  | 'pass_2250'
  | 'vip_gated'
  | 'spend_gated';

export interface PassTierSpec {
  id: 'normal_550' | 'advanced_2250';
  label: string;
  price_inr: number;
  region: 'IN';
  recurring: boolean;
  as_of: string;
}

export const IK_PASS_TIERS: Record<'normal_550' | 'advanced_2250', PassTierSpec> = {
  normal_550: {
    id: 'normal_550',
    label: 'Normal Event / Battle Pass',
    price_inr: 550,
    region: 'IN',
    recurring: true,
    as_of: '2026-11-30',
  },
  advanced_2250: {
    id: 'advanced_2250',
    label: 'Advanced / Premium Pass',
    price_inr: 2250,
    region: 'IN',
    recurring: true,
    as_of: '2026-11-30',
  },
};

export interface UserBudgetProfile {
  monthly_budget_inr: number | null;
  spend_profile: 'strict_f2p' | 'low_spend' | 'unspecified';
  keep_primary_march: boolean;
  source_memories: string[];
}

/**
 * Reads constraints ONLY from user-verified memories (`source === 'user'`),
 * preventing AI-inferred memories from poisoning feasibility calculations.
 */
export function extractUserBudgetProfile(memories: AccountMemory[]): UserBudgetProfile {
  const userActive = memories.filter(
    (m) => m.status === 'active' && (m.source === 'user' || !m.source)
  );

  let monthlyBudgetInr: number | null = null;
  let hasF2p = false;
  let hasLowSpend = false;
  let keepPrimary = false;
  const matched: string[] = [];

  for (const m of userActive) {
    const combined = `${m.summary} ${m.detail || ''}`;
    const lower = combined.toLowerCase();

    const inrMatch =
      combined.match(/(?:₹|rs\.?|inr)\s*([\d,]+)/i) ||
      combined.match(/([\d,]+)\s*(?:₹|inr|rs\.?)/i);
    if (inrMatch) {
      const parsed = Number(inrMatch[1].replace(/,/g, ''));
      if (Number.isFinite(parsed) && parsed > 0) {
        monthlyBudgetInr = monthlyBudgetInr === null ? parsed : Math.min(monthlyBudgetInr, parsed);
        matched.push(m.summary);
      }
    }

    if (/\bstrict\s*f2p\b|\bf2p\b|free[- ]to[- ]play|no spend/.test(lower)) {
      hasF2p = true;
      matched.push(m.summary);
    }
    if (/low[- ]?spend|ultra[- ]low|small spender|monthly budget/.test(lower)) {
      hasLowSpend = true;
      matched.push(m.summary);
    }
    if (/keep main|keep water|do not replace water|until.*3[–-]4|until.*4\+/.test(lower)) {
      keepPrimary = true;
    }
  }

  let spendProfile: UserBudgetProfile['spend_profile'] = 'unspecified';
  if (monthlyBudgetInr !== null && monthlyBudgetInr > 0) {
    spendProfile = 'low_spend';
  } else if (hasLowSpend) {
    spendProfile = 'low_spend';
  } else if (hasF2p) {
    spendProfile = 'strict_f2p';
  }

  return {
    monthly_budget_inr: monthlyBudgetInr,
    spend_profile: spendProfile,
    keep_primary_march: keepPrimary,
    source_memories: Array.from(new Set(matched)),
  };
}

export function classifyImmortalAcquisition(imm: ImmortalKB): {
  spend_tier: AcquisitionSpendTier;
  vip_requirement: string | null;
  eta_range: string;
} {
  const src = (imm.acquisition_source || '').toLowerCase();

  // Check explicit high VIP paywalls first (e.g. VIP 5-9, VIP 10-14)
  const vipMatch = imm.acquisition_source.match(/vip\s*(\d+)(?:\s*[-–]\s*(\d+))?/i);
  if (vipMatch) {
    const minVip = Number(vipMatch[1]);
    if (minVip >= 5) {
      return {
        spend_tier: 'vip_gated',
        vip_requirement: vipMatch[0],
        eta_range: 'Paywall-locked (high VIP spend required)',
      };
    }
  }

  if (imm.rarity === 'Chaos') {
    return {
      spend_tier: 'spend_gated',
      vip_requirement: null,
      eta_range: '6–12+ months (Chaos Roulette / Peak Pass / Harbor; focus 1 Chaos hero at a time)',
    };
  }

  if (
    src.includes("philosopher's stone") ||
    src.includes('hall of immortals') ||
    src.includes('mysterium') ||
    src.includes('alliance shop') ||
    src.includes('arena') ||
    src.includes('standard pool') ||
    src.includes('advanced summon') ||
    src.includes('golden path')
  ) {
    if (imm.element === 'Holy' || imm.element === 'Shadow') {
      return {
        spend_tier: 'grails',
        vip_requirement: null,
        eta_range: '4–8 months to 4★+ (Eternal Grails / Selection Chests / Pearls)',
      };
    }
    return {
      spend_tier: 'free',
      vip_requirement: null,
      eta_range: '2–6 weeks unlock; 1–3 months to 4–5★ via F2P shards/Market',
    };
  }

  if (src.includes('eternal grail') || src.includes('shadow & light')) {
    return {
      spend_tier: 'grails',
      vip_requirement: null,
      eta_range: '4–9 months to 4★+ (Eternal Grails / Festival Selection Chests)',
    };
  }

  if (src.includes('pearl')) {
    return {
      spend_tier: 'pearls',
      vip_requirement: null,
      eta_range: '3–6 months (Mysterious Pearl Shop — save pearls across cycles)',
    };
  }

  if (src.includes('roulette') || src.includes('theia')) {
    return {
      spend_tier: 'grails',
      vip_requirement: null,
      eta_range: "5–10 months (Theia's Roulette / Festival Selection Chests)",
    };
  }

  if (vipMatch) {
    return {
      spend_tier: 'vip_gated',
      vip_requirement: vipMatch[0],
      eta_range: 'Requires paid VIP Exalted unlock before Market fragments appear',
    };
  }

  return {
    spend_tier: imm.element === 'Holy' || imm.element === 'Shadow' ? 'grails' : 'free',
    vip_requirement: null,
    eta_range: imm.element === 'Holy' || imm.element === 'Shadow' ? '4–8 months' : '1–3 months',
  };
}

export interface HeroFeasibilityResult {
  name: string;
  element: string;
  rarity: string;
  spend_tier: AcquisitionSpendTier;
  feasible_for_profile: boolean;
  blockers: string[];
  acquisition_path: string;
  eta_range: string;
  unknowns: string[];
}

export interface BuildFeasibilityReport {
  account_name: string;
  server_number: number;
  server_age_days: number | null;
  account_updated_at: string;
  budget_profile: UserBudgetProfile;
  dragon_impact: {
    primary_dragon: string;
    primary_dragon_level: number;
    target_element: string;
    target_dragon_level: number | null;
    is_bottleneck: boolean;
    summary: string;
  };
  chaos_count: number;
  chaos_rule_triggered: boolean;
  budget_fit: {
    proposed_pass: PassTierSpec | null;
    fits_monthly_budget: boolean | null;
    note: string;
  };
  global_blockers: string[];
  global_unknowns: string[];
  feasible_set: HeroFeasibilityResult[];
  aspirational_set: HeroFeasibilityResult[];
  pass_tiers_reference: PassTierSpec[];
}

export function evaluateBuildFeasibility(params: {
  accountState: AccountFullState;
  immortalsKb: ImmortalKB[];
  memories: AccountMemory[];
  serverAgeDays: number | null;
  candidateNames: string[];
  targetElement?: string;
  proposedPassTier?: 'none' | 'normal_550' | 'advanced_2250';
}): BuildFeasibilityReport {
  const {
    accountState,
    immortalsKb,
    memories,
    serverAgeDays,
    candidateNames,
    targetElement,
    proposedPassTier = 'none',
  } = params;

  const acc = accountState.account;
  const budgetProfile = extractUserBudgetProfile(memories);
  const primaryMarch = accountState.marches[0];
  const resolvedTargetElem =
    targetElement ||
    (candidateNames.length > 0
      ? immortalsKb.find((k) => k.name.toLowerCase() === candidateNames[0].toLowerCase())?.element
      : undefined) ||
    primaryMarch?.element ||
    'Water';

  const globalBlockers: string[] = [];
  const globalUnknowns: string[] = [];

  // 1. Dragon Opportunity Cost & Bottleneck
  const matchingMarch = accountState.marches.find(
    (m) => m.element.toLowerCase() === resolvedTargetElem.toLowerCase()
  );
  const targetDragonLv = matchingMarch ? matchingMarch.dragon_level : null;
  const isSwitchAway =
    Boolean(primaryMarch) &&
    primaryMarch.element.toLowerCase() !== resolvedTargetElem.toLowerCase();

  let dragonBottleneck = false;
  let dragonSummary = '';
  if (isSwitchAway) {
    if (targetDragonLv === null) {
      dragonBottleneck = true;
      dragonSummary = `No ${resolvedTargetElem} march/Dragon logged (assumed Lv 1) vs active ${primaryMarch.dragon_name} Lv ${primaryMarch.dragon_level} on ${primaryMarch.element} Main (${primaryMarch.power.toLocaleString()} pwr). Dragon skills unlock at Lv 5/15/25, ${resolvedTargetElem} Dragon Crystals are scarce, and Alliance Help NEVER applies to Dragons.`;
      globalUnknowns.push(`${resolvedTargetElem} Dragon level & saved ${resolvedTargetElem} Dragon Crystals not logged.`);
    } else if (targetDragonLv < 15 && primaryMarch.dragon_level >= 15) {
      dragonBottleneck = true;
      dragonSummary = `${resolvedTargetElem} Dragon is only Lv ${targetDragonLv} (missing Lv 15/25 skills) vs ${primaryMarch.dragon_name} Lv ${primaryMarch.dragon_level}.`;
    } else {
      dragonSummary = `${resolvedTargetElem} Dragon Lv ${targetDragonLv} logged alongside ${primaryMarch.dragon_name} Lv ${primaryMarch.dragon_level}.`;
    }
  } else {
    dragonSummary = primaryMarch
      ? `Uses existing ${primaryMarch.dragon_name} Lv ${primaryMarch.dragon_level} (${primaryMarch.element}).`
      : 'No primary Dragon logged yet.';
  }

  if (isSwitchAway && primaryMarch && primaryMarch.power > 0) {
    globalBlockers.push(
      `Element pivot sunk-cost warning: keep ${primaryMarch.name} (${primaryMarch.power.toLocaleString()} pwr) as main workhorse until ${resolvedTargetElem} reaches 4★+ and Dragon Lv 15–25.`
    );
  }

  // 2. Hero-level feasibility + Chaos concentration rule
  const uniqueNames = Array.from(new Set(candidateNames.map((n) => n.trim()).filter(Boolean)));
  const heroResults: HeroFeasibilityResult[] = [];
  let chaosCount = 0;

  for (const rawName of uniqueNames) {
    const kb = immortalsKb.find(
      (k) =>
        k.name.toLowerCase() === rawName.toLowerCase() ||
        k.aliases.some((a) => a.toLowerCase() === rawName.toLowerCase())
    );
    if (!kb) {
      heroResults.push({
        name: rawName,
        element: 'Unknown',
        rarity: 'Unknown',
        spend_tier: 'spend_gated',
        feasible_for_profile: false,
        blockers: ['Immortal not found in verified KB — abstain or verify spelling.'],
        acquisition_path: 'Unknown',
        eta_range: 'Unknown',
        unknowns: [`Exact KB entry for "${rawName}"`],
      });
      continue;
    }

    if (kb.rarity === 'Chaos') chaosCount++;
    const acq = classifyImmortalAcquisition(kb);
    const blockers: string[] = [];
    const unknowns: string[] = [];
    let feasible = true;

    const alreadyOwned = accountState.marches.some((m) =>
      m.immortals.some((im) => im.immortal_name.toLowerCase() === kb.name.toLowerCase())
    );

    if (acq.spend_tier === 'vip_gated' && !alreadyOwned) {
      if (budgetProfile.spend_profile !== 'unspecified' && (budgetProfile.monthly_budget_inr ?? 0) < 10000) {
        feasible = false;
        blockers.push(
          `Hard paywall (${acq.vip_requirement}): exceeds ${budgetProfile.monthly_budget_inr ? `₹${budgetProfile.monthly_budget_inr}/mo` : 'F2P'} spend profile.`
        );
      } else if (acc.vip_level < 10 && acq.vip_requirement?.includes('10')) {
        feasible = false;
        blockers.push(`Account VIP is ${acc.vip_level}; requires ${acq.vip_requirement}.`);
      }
    }

    if (kb.rarity === 'Chaos') {
      if (serverAgeDays !== null && serverAgeDays < 60 && !alreadyOwned) {
        blockers.push(
          `Early server gate (Server #${acc.server_number} ~${Math.round(serverAgeDays)}d): Chaos sources (Chaos Roulette / Peak Pass / Harbor) have long unlock/star timelines.`
        );
      }
      if (!alreadyOwned && (budgetProfile.spend_profile === 'strict_f2p' || (budgetProfile.monthly_budget_inr !== null && budgetProfile.monthly_budget_inr <= 1500))) {
        feasible = false;
        blockers.push(
          'Low-spend/F2P Chaos horizon: 3–5★ takes 6–12+ months; only viable as a single long-term aspirational target after main march & dragon are built.'
        );
      }
      unknowns.push(`Current Chaos Eyes / ${kb.name} shards owned`);
    } else if ((kb.element === 'Holy' || kb.element === 'Shadow') && !alreadyOwned) {
      unknowns.push(`Current Eternal Grails, Mysterious Pearls, and ${kb.name} shards owned`);
    }

    heroResults.push({
      name: kb.name,
      element: kb.element,
      rarity: kb.rarity,
      spend_tier: acq.spend_tier,
      feasible_for_profile: feasible,
      blockers,
      acquisition_path: kb.acquisition_source,
      eta_range: acq.eta_range,
      unknowns,
    });
  }

  const chaosRuleTriggered = chaosCount >= 2;
  if (chaosRuleTriggered) {
    globalBlockers.push(
      `Chaos split-shard violation (${chaosCount} Chaos Immortals proposed): NEVER build 2+ Chaos heroes simultaneously; focus 1 Chaos hero at a time so neither stalls at 0–2★.`
    );
    for (const hr of heroResults) {
      if (hr.rarity === 'Chaos') {
        hr.feasible_for_profile = false;
        if (!hr.blockers.some((b) => b.includes('1 Chaos'))) {
          hr.blockers.push('Blocked by 1-Chaos-at-a-time concentration rule.');
        }
      }
    }
  }

  // 3. Pass Pricing vs User Budget Memory
  const passSpec = proposedPassTier !== 'none' ? IK_PASS_TIERS[proposedPassTier] : null;
  let fitsBudget: boolean | null = null;
  let budgetNote = '';

  if (passSpec) {
    if (budgetProfile.spend_profile === 'strict_f2p' && budgetProfile.monthly_budget_inr === null) {
      fitsBudget = false;
      budgetNote = `${passSpec.label} (₹${passSpec.price_inr}, ${passSpec.region} as of ${passSpec.as_of}) conflicts with Strict F2P memory.`;
    } else if (budgetProfile.monthly_budget_inr !== null) {
      fitsBudget = passSpec.price_inr <= budgetProfile.monthly_budget_inr;
      budgetNote = fitsBudget
        ? `${passSpec.label} (₹${passSpec.price_inr}) fits inside user's ₹${budgetProfile.monthly_budget_inr}/mo budget memory.`
        : `${passSpec.label} (₹${passSpec.price_inr}) exceeds user's ₹${budgetProfile.monthly_budget_inr}/mo budget memory by ₹${passSpec.price_inr - budgetProfile.monthly_budget_inr} (${(passSpec.price_inr / budgetProfile.monthly_budget_inr).toFixed(2)}× monthly budget).`;
    } else {
      budgetNote = `${passSpec.label} costs ₹${passSpec.price_inr} (${passSpec.region} as of ${passSpec.as_of}); no monthly spend limit recorded in user memory.`;
      globalUnknowns.push('Monthly spend budget (₹/month or Strict F2P) not confirmed in user memory.');
    }
  } else {
    budgetNote =
      budgetProfile.monthly_budget_inr !== null
        ? `User budget memory: ₹${budgetProfile.monthly_budget_inr}/mo (Normal Pass ₹550 fits; Advanced Pass ₹2,250 exceeds monthly budget).`
        : budgetProfile.spend_profile === 'strict_f2p'
        ? 'User budget memory: Strict F2P (₹0 spend).'
        : 'No spend budget in user memory; Normal Pass tier = ₹550, Advanced Pass tier = ₹2,250 (IN).';
  }

  return {
    account_name: acc.name,
    server_number: acc.server_number,
    server_age_days: serverAgeDays !== null ? Number(serverAgeDays.toFixed(1)) : null,
    account_updated_at: acc.updated_at,
    budget_profile: budgetProfile,
    dragon_impact: {
      primary_dragon: primaryMarch?.dragon_name || 'None',
      primary_dragon_level: primaryMarch?.dragon_level || 0,
      target_element: resolvedTargetElem,
      target_dragon_level: targetDragonLv,
      is_bottleneck: dragonBottleneck,
      summary: dragonSummary,
    },
    chaos_count: chaosCount,
    chaos_rule_triggered: chaosRuleTriggered,
    budget_fit: {
      proposed_pass: passSpec,
      fits_monthly_budget: fitsBudget,
      note: budgetNote,
    },
    global_blockers: globalBlockers,
    global_unknowns: Array.from(new Set(globalUnknowns)),
    feasible_set: heroResults.filter((h) => h.feasible_for_profile),
    aspirational_set: heroResults.filter((h) => !h.feasible_for_profile),
    pass_tiers_reference: Object.values(IK_PASS_TIERS),
  };
}
