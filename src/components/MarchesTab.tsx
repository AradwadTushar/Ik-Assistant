'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bookmark,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Crown,
  Edit3,
  Lightbulb,
  Pin,
  Plus,
  Shield,
  Sparkles,
  Star,
  Swords,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AccountFullState,
  ArtifactKB,
  DragonKB,
  ImmortalKB,
  March,
  MarchImmortal,
  TokSkillKB,
} from '@/lib/types';
import {
  getArtifactTierStyle,
  getBoostStyle,
  getClassIconPath,
  getElementStyle,
  getQualityStyle,
  getRoleBadgeStyle,
  toBullets,
} from './theme';

interface MarchesTabProps {
  activeAccount: AccountFullState;
  immortalsKb: ImmortalKB[];
  tokSkillsKb: TokSkillKB[];
  artifactsKb: ArtifactKB[];
  dragonsKb: DragonKB[];
  onRefresh: () => Promise<void>;
  onSelectImmortal: (imm: ImmortalKB) => void;
}

const POSITION_LABELS: Record<string, string> = {
  front_left: 'Front Left',
  front_right: 'Front Right',
  back_left: 'Back Left',
  back_right: 'Back Right',
};

const POSITION_SHORT: Record<string, string> = {
  front_left: 'FL',
  front_right: 'FR',
  back_left: 'BL',
  back_right: 'BR',
};

const POSITIONS = ['front_left', 'front_right', 'back_left', 'back_right'];

interface CoachTip {
  type: 'remove' | 'equip' | 'upgrade';
  text: string;
}

function generateMarchCoachTips(
  march: March,
  account: AccountFullState['account'],
  tokSkillsKb: TokSkillKB[],
  immortalsKb: ImmortalKB[]
): CoachTip[] {
  const tips: CoachTip[] = [];
  const tokMap = new Map(tokSkillsKb.map((s) => [s.name.toLowerCase(), s]));

  // Check ToK skill lock levels & optimal replacements
  for (const imm of march.immortals) {
    for (const skLabel of imm.tok_skills) {
      const cleanName = skLabel.replace(/\s*\([^)]*\)\s*$/, '').trim().toLowerCase();
      const found = tokMap.get(cleanName);
      if (found && found.unlock_level > account.tok_level) {
        tips.push({
          type: 'remove',
          text: `Remove "${skLabel}" on ${imm.immortal_name} — requires ToK Lv ${found.unlock_level} (your ToK is Lv ${account.tok_level}).`,
        });
      }
    }

    const kb = immortalsKb.find(
      (k) => k.name.toLowerCase() === imm.immortal_name.toLowerCase()
    );
    if (kb && imm.tok_skills.length < 3 && march.slot_number <= 2) {
      const candidate = kb.best_tok_skills.find((rec) => {
        const sk = tokMap.get(rec.toLowerCase());
        const alreadyHas = imm.tok_skills.some((cur) =>
          cur.toLowerCase().includes(rec.toLowerCase())
        );
        return sk && sk.unlock_level <= account.tok_level && !alreadyHas;
      });
      if (candidate) {
        const sk = tokMap.get(candidate.toLowerCase())!;
        tips.push({
          type: 'equip',
          text: `Equip ${candidate} (ToK Lv ${sk.unlock_level}) on ${imm.immortal_name} to fill open passive slot.`,
        });
      }
    }

    if (
      imm.artifact_name &&
      (imm.artifact_tier.toLowerCase() === 'unforged' ||
        imm.artifact_name.toLowerCase().includes('saved'))
    ) {
      tips.push({
        type: 'upgrade',
        text: `Forge saved ${imm.artifact_name.replace(/\(.*\)/, '').trim()} for ${imm.immortal_name} as Forge materials finish.`,
      });
    }
  }

  // Dragon skill threshold tip
  if (march.dragon_name && march.dragon_name !== 'None' && march.dragon_level < 25) {
    const nextSkillLv = march.dragon_level < 5 ? 5 : march.dragon_level < 15 ? 15 : 25;
    tips.push({
      type: 'upgrade',
      text: `Push ${march.dragon_name} to Lv ${nextSkillLv} to unlock its next skill slot (all 3 Dragon skills unlock by Lv 25; Alliance Help does not apply).`,
    });
  }

  // Engine Server 591 Castle safety rule
  if (
    account.server_number === 591 &&
    account.name.toLowerCase() === 'engine' &&
    account.castle_level <= 8
  ) {
    tips.push({
      type: 'upgrade',
      text: 'Keep Engine strictly at Castle Lv 8 (no combat tech push) until Season 1 migration to Server #590 opens.',
    });
  }

  // Fallback tip for secondary empty slots
  if (tips.length === 0 && march.immortals.length > 0) {
    tips.push({
      type: 'equip',
      text: `Keep focusing equipment resonance & Dragon Crystal bosses matching ${march.element} for this march.`,
    });
  }

  return tips.slice(0, 4);
}

export function MarchesTab({
  activeAccount,
  immortalsKb,
  tokSkillsKb,
  artifactsKb,
  dragonsKb,
  onRefresh,
  onSelectImmortal,
}: MarchesTabProps) {
  const [subView, setSubView] = useState<'lineups' | 'artifacts'>('lineups');
  const [artifactClassFilter, setArtifactClassFilter] = useState<string>('All');
  const [collapsedMarches, setCollapsedMarches] = useState<Record<number, boolean>>({});

  // Edit / Assign Immortal Modal State
  const [editingImmortal, setEditingImmortal] = useState<{
    marchSlot: number;
    position: string;
    existing?: MarchImmortal;
  } | null>(null);
  const [formImmName, setFormImmName] = useState('');
  const [formStars, setFormStars] = useState(0);
  const [formLevel, setFormLevel] = useState(1);
  const [formAffinity, setFormAffinity] = useState(0);
  const [formRadiance, setFormRadiance] = useState(0);
  const [formClass, setFormClass] = useState('Defense');
  const [formBoost, setFormBoost] = useState('Blue');
  const [formSpec, setFormSpec] = useState('');
  const [formEquip, setFormEquip] = useState('');
  const [formResonance, setFormResonance] = useState('');
  const [formArtName, setFormArtName] = useState('');
  const [formArtTier, setFormArtTier] = useState('Unforged');
  const [formTokSkills, setFormTokSkills] = useState('');
  const [saving, setSaving] = useState(false);

  // Add March Modal
  const [showAddMarch, setShowAddMarch] = useState(false);
  const [newMarchName, setNewMarchName] = useState('');
  const [newMarchElement, setNewMarchElement] = useState('Water');
  const [newMarchDragon, setNewMarchDragon] = useState('Glyndwr');
  const [newMarchDragonLv, setNewMarchDragonLv] = useState(1);
  const [newMarchPurpose, setNewMarchPurpose] = useState('');

  // Inline Pin Future Plan Input per march id
  const [pinDraftByMarch, setPinDraftByMarch] = useState<Record<number, string>>({});

  // Edit March Dragon/Header modal
  const [editingMarch, setEditingMarch] = useState<March | null>(null);
  const [marchName, setMarchName] = useState('');
  const [marchElement, setMarchElement] = useState('Water');
  const [marchPurpose, setMarchPurpose] = useState('');
  const [marchDragonName, setMarchDragonName] = useState('');
  const [marchDragonLevel, setMarchDragonLevel] = useState(1);
  const [marchPower, setMarchPower] = useState(0);
  const [collapsedSub, setCollapsedSub] = useState<Record<string, boolean>>({});

  const openEditImmortal = (marchSlot: number, position: string, existing?: MarchImmortal) => {
    setEditingImmortal({ marchSlot, position, existing });
    setFormImmName(existing?.immortal_name || 'Merlin');
    setFormStars(existing?.stars ?? 1);
    setFormLevel(existing?.level ?? 20);
    setFormAffinity(existing?.affinity_level ?? 0);
    setFormRadiance(existing?.radiance_level ?? 0);
    setFormClass(existing?.immortal_class || existing?.role || 'Attack');
    setFormBoost(existing?.boost_tier || 'Blue');
    setFormSpec(existing?.specialization || '');
    setFormEquip(existing?.equipment_summary || '');
    setFormResonance(existing?.equipment_resonance || '');
    setFormArtName(existing?.artifact_name || '');
    setFormArtTier(existing?.artifact_tier || 'Standard');
    setFormTokSkills((existing?.tok_skills || []).join(', '));
  };

  const saveImmortal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingImmortal) return;
    setSaving(true);
    try {
      const skills = formTokSkills
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      await fetch(
        `/api/accounts/${encodeURIComponent(activeAccount.account.name)}/immortals`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            upsert: !editingImmortal.existing,
            march_slot: editingImmortal.marchSlot,
            position: editingImmortal.position,
            immortal_name: formImmName,
            stars: Number(formStars),
            level: Number(formLevel),
            affinity_level: Number(formAffinity),
            radiance_level: Number(formRadiance),
            immortal_class: formClass,
            boost_tier: formBoost,
            specialization: formSpec,
            equipment_summary: formEquip,
            equipment_resonance: formResonance,
            artifact_name: formArtName,
            artifact_tier: formArtTier,
            tok_skills: skills,
          }),
        }
      );
      setEditingImmortal(null);
      await onRefresh();
    } finally {
      setSaving(false);
    }
  };

  const handleAddMarch = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await fetch(
        `/api/accounts/${encodeURIComponent(activeAccount.account.name)}/marches`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'add_march',
            name: newMarchName.trim() || `${newMarchElement} March`,
            element: newMarchElement,
            dragon_name: newMarchDragon,
            dragon_level: Number(newMarchDragonLv) || 1,
            purpose: newMarchPurpose.trim(),
          }),
        }
      );
      setShowAddMarch(false);
      setNewMarchName('');
      setNewMarchPurpose('');
      await onRefresh();
    } finally {
      setSaving(false);
    }
  };

  const handlePinPlan = async (march: March) => {
    const draft = (pinDraftByMarch[march.id] || '').trim();
    if (!draft) return;
    await fetch(
      `/api/accounts/${encodeURIComponent(activeAccount.account.name)}/marches`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'pin_plan',
          march_slot: march.slot_number,
          title: draft,
        }),
      }
    );
    setPinDraftByMarch((prev) => ({ ...prev, [march.id]: '' }));
    await onRefresh();
  };

  const handleTogglePlan = async (planId: number, completed: boolean) => {
    await fetch(
      `/api/accounts/${encodeURIComponent(activeAccount.account.name)}/marches`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'toggle_plan', plan_id: planId, completed }),
      }
    );
    await onRefresh();
  };

  const handleDeletePlan = async (planId: number) => {
    await fetch(
      `/api/accounts/${encodeURIComponent(activeAccount.account.name)}/marches?plan_id=${planId}`,
      { method: 'DELETE' }
    );
    await onRefresh();
  };

  const saveMarchHeader = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMarch) return;
    setSaving(true);
    try {
      await fetch(
        `/api/accounts/${encodeURIComponent(activeAccount.account.name)}/marches`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            march_id: editingMarch.id,
            name: marchName.trim() || editingMarch.name,
            element: marchElement,
            purpose: marchPurpose.trim(),
            dragon_name: marchDragonName,
            dragon_level: Number(marchDragonLevel) || 1,
            power: Number(marchPower) || 0,
          }),
        }
      );
      setEditingMarch(null);
      await onRefresh();
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteMarch = async (march: March) => {
    if (!window.confirm(`Delete March ${march.slot_number} (${march.name})? This removes all assigned Immortals in this march.`)) {
      return;
    }
    setSaving(true);
    try {
      await fetch(
        `/api/accounts/${encodeURIComponent(activeAccount.account.name)}/marches?march_id=${march.id}`,
        { method: 'DELETE' }
      );
      await onRefresh();
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteImmortal = async (marchSlot: number, position: string, immName: string) => {
    if (!window.confirm(`Remove ${immName} from March ${marchSlot} (${POSITION_LABELS[position] || position})?`)) {
      return;
    }
    setSaving(true);
    try {
      await fetch(
        `/api/accounts/${encodeURIComponent(activeAccount.account.name)}/immortals?march_slot=${marchSlot}&position=${encodeURIComponent(position)}`,
        { method: 'DELETE' }
      );
      await onRefresh();
    } finally {
      setSaving(false);
    }
  };

  const allMarchesCollapsed =
    activeAccount.marches.length > 0 &&
    activeAccount.marches.every((m) => Boolean(collapsedMarches[m.id]));

  const toggleAllMarches = () => {
    const nextVal = !allMarchesCollapsed;
    const next: Record<number, boolean> = {};
    for (const m of activeAccount.marches) next[m.id] = nextVal;
    setCollapsedMarches(next);
  };

  const tokIconMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const sk of tokSkillsKb) {
      if (sk.icon_path) map.set(sk.name.toLowerCase(), sk.icon_path);
    }
    return map;
  }, [tokSkillsKb]);

  const equippedArtifacts = useMemo(() => {
    const items: Array<{
      marchName: string;
      immortalName: string;
      portrait?: string | null;
      artifactName: string;
      artifactTier: string;
    }> = [];
    for (const m of activeAccount.marches) {
      for (const imm of m.immortals) {
        if (imm.artifact_name) {
          items.push({
            marchName: m.name,
            immortalName: imm.immortal_name,
            portrait: imm.portrait_path,
            artifactName: imm.artifact_name,
            artifactTier: imm.artifact_tier || 'Standard',
          });
        }
      }
    }
    return items;
  }, [activeAccount.marches]);

  const filteredArtifactsKb = useMemo(() => {
    if (artifactClassFilter === 'All') return artifactsKb;
    return artifactsKb.filter((a) =>
      a.class_role.toLowerCase().includes(artifactClassFilter.toLowerCase())
    );
  }, [artifactsKb, artifactClassFilter]);

  return (
    <div className="mx-auto max-w-5xl space-y-5 pb-10">
      {/* Top Sub-bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-ink-900">
            {activeAccount.account.name} · Marches & Artifacts
          </h1>
          <p className="text-xs text-ink-500">
            Server #{activeAccount.account.server_number} · Castle Lv{' '}
            {activeAccount.account.castle_level} · ToK Lv {activeAccount.account.tok_level} · Forge Lv{' '}
            {activeAccount.account.forge_level}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-xl border border-bronze-400/25 bg-vellum-100 p-1 text-xs font-semibold">
            <button
              onClick={() => setSubView('lineups')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
                subView === 'lineups'
                  ? 'bg-vellum-300 text-bronze-700'
                  : 'text-ink-500 hover:text-ink-900'
              }`}
            >
              <Swords className="h-3.5 w-3.5" /> Lineups
            </button>
            <button
              onClick={() => setSubView('artifacts')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
                subView === 'artifacts'
                  ? 'bg-vellum-300 text-bronze-700'
                  : 'text-ink-500 hover:text-ink-900'
              }`}
            >
              <Crown className="h-3.5 w-3.5" /> Artifacts ({equippedArtifacts.length})
            </button>
          </div>

          {subView === 'lineups' && (
            <div className="flex items-center gap-2">
              {activeAccount.marches.length > 0 && (
                <button
                  type="button"
                  onClick={toggleAllMarches}
                  className="inline-flex items-center gap-1 rounded-xl border border-bronze-400/35 bg-vellum-100 px-3 py-2 text-xs font-semibold text-ink-700 transition hover:bg-vellum-200"
                >
                  {allMarchesCollapsed ? (
                    <>
                      <ChevronDown className="h-3.5 w-3.5" /> Expand all
                    </>
                  ) : (
                    <>
                      <ChevronUp className="h-3.5 w-3.5" /> Collapse all
                    </>
                  )}
                </button>
              )}
              <button
                onClick={() => setShowAddMarch(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-bronze-600 px-3 py-2 text-xs font-semibold text-vellum-50 transition hover:bg-bronze-700"
              >
                <Plus className="h-3.5 w-3.5" /> Add March
              </button>
            </div>
          )}
        </div>
      </div>

      {subView === 'lineups' ? (
        <div className="space-y-6">
          {activeAccount.marches.map((march) => {
            const elem = getElementStyle(march.element);
            const coachTips = generateMarchCoachTips(
              march,
              activeAccount.account,
              tokSkillsKb,
              immortalsKb
            );
            const dragonInfo = dragonsKb.find(
              (d) => d.name.toLowerCase() === march.dragon_name.toLowerCase()
            );

            return (
              <section
                key={march.id}
                className="overflow-hidden rounded-2xl border border-bronze-400/30 bg-vellum-100 shadow-parchment"
              >
                {/* Elemental Accent Top Rule */}
                <div className={`h-1.5 w-full ${elem.accentBar}`} />

                {/* March Folio Header */}
                <div
                  className={`flex flex-wrap items-center justify-between gap-3 border-b border-bronze-400/20 bg-gradient-to-r ${elem.softWash} px-4 py-3.5 sm:px-5`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border bg-vellum-50/90 p-1.5 shadow-sm ${elem.border}`}
                    >
                      <img
                        src={elem.iconPath}
                        alt={march.element}
                        className="h-full w-full object-contain"
                      />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-display text-lg font-bold tracking-tight text-ink-900 sm:text-xl">
                          March {march.slot_number}: {march.name}
                        </h2>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${elem.bg} ${elem.border} ${elem.text}`}
                        >
                          {march.element}
                        </span>
                        {march.confirmed_state === 'unconfirmed_from_history' ? (
                          <span className="rounded-full border border-[#B45309]/35 bg-[#FDF2E6] px-2 py-0.5 text-[11px] font-semibold text-[#8A3B08]">
                            Unconfirmed
                          </span>
                        ) : (
                          <span className="rounded-full border border-[#2E7D52]/30 bg-[#EEF5F0] px-2 py-0.5 text-[11px] font-semibold text-[#1E5C39]">
                            Verified
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs font-medium text-ink-500">
                        {march.power > 0 ? `${march.power.toLocaleString()} Power` : 'Utility / Reserve'}
                        {march.troop_capacity > 0 && ` · ${march.troop_capacity.toLocaleString()} Troops`}
                        {march.purpose && ` · ${march.purpose}`}
                      </p>
                    </div>
                  </div>

                  {/* Dragon Pill + Edit March */}
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-2 rounded-xl border border-bronze-400/30 bg-vellum-50/90 px-3 py-1.5 text-xs shadow-sm">
                      {dragonInfo?.icon_path ? (
                        <img
                          src={dragonInfo.icon_path}
                          alt={march.dragon_name}
                          className="h-5 w-5 object-contain"
                        />
                      ) : (
                        <Sparkles className="h-4 w-4 text-bronze-600" />
                      )}
                      <div>
                        <span className="font-serif text-sm font-bold text-ink-900">
                          {march.dragon_name || 'No Dragon'}
                        </span>
                        {march.dragon_name && march.dragon_name !== 'None' && (
                          <span className="ml-1.5 text-[11px] font-semibold text-ink-500">
                            Lv {march.dragon_level}
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        setEditingMarch(march);
                        setMarchName(march.name);
                        setMarchElement(march.element);
                        setMarchPurpose(march.purpose || '');
                        setMarchDragonName(march.dragon_name);
                        setMarchDragonLevel(march.dragon_level);
                        setMarchPower(march.power);
                      }}
                      title="Edit March Name, Element & Dragon"
                      className="rounded-xl border border-bronze-400/30 bg-vellum-50/90 p-2 text-ink-500 hover:bg-vellum-300 hover:text-ink-900"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteMarch(march)}
                      title="Delete March"
                      className="rounded-xl border border-[#B84435]/30 bg-vellum-50/90 p-2 text-[#B84435] hover:bg-[#FDF2F2]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setCollapsedMarches((prev) => ({ ...prev, [march.id]: !prev[march.id] }))
                      }
                      aria-label={collapsedMarches[march.id] ? 'Expand march' : 'Collapse march'}
                      title={collapsedMarches[march.id] ? 'Expand march' : 'Collapse march'}
                      className="rounded-xl border border-bronze-400/30 bg-vellum-50/90 p-2 text-ink-600 hover:bg-vellum-300 hover:text-ink-900"
                    >
                      {collapsedMarches[march.id] ? (
                        <ChevronDown className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronUp className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {!collapsedMarches[march.id] && (
                  <>
                    {/* 1. Compact 4-Immortal Formation Overview Strip (Face + Stars + Level) */}
                <div className="grid grid-cols-4 gap-2 border-b border-bronze-400/20 bg-vellum-200/40 px-3 py-3 sm:gap-3 sm:px-5">
                  {POSITIONS.map((posKey) => {
                    const imm = march.immortals.find((i) => i.position === posKey);
                    if (!imm) {
                      return (
                        <button
                          key={`mini-${posKey}`}
                          type="button"
                          onClick={() => openEditImmortal(march.slot_number, posKey)}
                          className="flex flex-col items-center justify-center rounded-xl border border-dashed border-bronze-400/35 bg-vellum-100/60 px-1.5 py-2.5 text-center transition hover:border-bronze-500 hover:bg-vellum-100"
                        >
                          <span className="text-[10px] font-bold uppercase tracking-wider text-ink-400">
                            {POSITION_SHORT[posKey]}
                          </span>
                          <Plus className="my-2 h-4 w-4 text-bronze-600" />
                          <span className="text-[11px] font-medium text-ink-500">Assign</span>
                        </button>
                      );
                    }

                    const kb = immortalsKb.find(
                      (k) => k.name.toLowerCase() === imm.immortal_name.toLowerCase()
                    );
                    const immQuality = getQualityStyle(kb?.rarity || 'Epic');
                    const roleIcon = getClassIconPath(imm.immortal_class || kb?.role);

                    return (
                      <button
                        key={`mini-${imm.id}`}
                        type="button"
                        onClick={() => (kb ? onSelectImmortal(kb) : openEditImmortal(march.slot_number, posKey, imm))}
                        className={`group flex flex-col items-center rounded-xl border p-2 text-center shadow-sm transition hover:-translate-y-0.5 hover:shadow-card ${immQuality.cardBorder} ${immQuality.cardBg}`}
                      >
                        <div className="mb-1 flex w-full items-center justify-between px-0.5">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-ink-500">
                            {POSITION_SHORT[posKey]}
                          </span>
                          {roleIcon && (
                            <img src={roleIcon} alt="" className="h-3.5 w-3.5 object-contain" />
                          )}
                        </div>

                        <div
                          className={`h-12 w-12 overflow-hidden rounded-xl border-2 bg-vellum-100 shadow-sm sm:h-14 sm:w-14 ${immQuality.ring}`}
                        >
                          {imm.portrait_path || kb?.portrait_path ? (
                            <img
                              src={(imm.portrait_path || kb?.portrait_path)!}
                              alt={imm.immortal_name}
                              className="h-full w-full object-cover transition duration-200 group-hover:scale-105"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-bronze-600">
                              <Shield className="h-5 w-5" />
                            </div>
                          )}
                        </div>

                        <div className="mt-1.5 w-full truncate font-serif text-xs font-bold text-ink-900 sm:text-sm">
                          {imm.immortal_name}
                        </div>

                        <div className="mt-0.5 flex items-center justify-center gap-1.5 text-[11px] font-semibold">
                          <span className="inline-flex items-center gap-0.5 text-[#9A4E04]">
                            <Star className="h-3 w-3 fill-[#D97706] text-[#D97706]" />
                            {imm.stars}
                          </span>
                          <span className="text-ink-400">·</span>
                          <span className="text-ink-700">Lv {imm.level}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* 2. Detailed Immortal-Wise Breakdown */}
                <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 sm:px-5">
                  {POSITIONS.map((posKey) => {
                    const imm = march.immortals.find((i) => i.position === posKey);
                    if (!imm) {
                      return (
                        <button
                          key={posKey}
                          onClick={() => openEditImmortal(march.slot_number, posKey)}
                          className="flex items-center justify-between rounded-xl border border-dashed border-bronze-400/35 bg-vellum-200/40 px-4 py-3 text-left transition hover:border-bronze-500 hover:bg-vellum-200"
                        >
                          <div>
                            <div className="text-[11px] font-bold uppercase tracking-wider text-ink-500">
                              {POSITION_LABELS[posKey]}
                            </div>
                            <div className="mt-0.5 text-xs font-medium text-ink-500">
                              Empty slot — assign Immortal
                            </div>
                          </div>
                          <Plus className="h-4 w-4 text-bronze-600" />
                        </button>
                      );
                    }

                    const kb = immortalsKb.find(
                      (k) => k.name.toLowerCase() === imm.immortal_name.toLowerCase()
                    );
                    const immQuality = getQualityStyle(kb?.rarity || 'Epic');

                    return (
                      <div
                        key={imm.id}
                        className={`flex flex-col justify-between rounded-xl border p-3.5 shadow-sm transition ${immQuality.cardBorder} ${immQuality.cardBg}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-3 min-w-0">
                            <button
                              onClick={() => kb && onSelectImmortal(kb)}
                              title="Open Codex Card"
                              className={`h-12 w-12 shrink-0 overflow-hidden rounded-xl border-2 bg-vellum-100 transition hover:scale-105 ${immQuality.ring}`}
                            >
                              {imm.portrait_path || kb?.portrait_path ? (
                                <img
                                  src={(imm.portrait_path || kb?.portrait_path)!}
                                  alt={imm.immortal_name}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center text-bronze-600">
                                  <Shield className="h-5 w-5" />
                                </div>
                              )}
                            </button>

                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-[11px] font-bold uppercase tracking-wider text-ink-500">
                                  {POSITION_LABELS[posKey]}
                                </span>
                                {imm.immortal_class && (
                                  <span
                                    className={`rounded-md border px-1.5 py-0.5 text-[11px] font-semibold ${getRoleBadgeStyle(
                                      imm.immortal_class
                                    )}`}
                                  >
                                    {imm.immortal_class}
                                  </span>
                                )}
                                <span
                                  className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold uppercase ${immQuality.badge}`}
                                >
                                  {immQuality.label}
                                </span>
                              </div>
                              <button
                                onClick={() => kb && onSelectImmortal(kb)}
                                className="truncate font-serif text-base font-bold text-ink-900 hover:text-bronze-700"
                              >
                                {imm.immortal_name}
                              </button>
                              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs font-medium text-ink-700">
                                <span className="inline-flex items-center gap-0.5 font-semibold text-[#9A4E04]">
                                  <Star className="h-3.5 w-3.5 fill-[#D97706] text-[#D97706]" />
                                  {imm.stars}
                                </span>
                                <span>Lv {imm.level}</span>
                                <span
                                  className={`rounded-md border px-1.5 py-0.5 text-[11px] font-semibold ${getBoostStyle(
                                    imm.boost_tier
                                  )}`}
                                >
                                  Boost: {imm.boost_tier}
                                </span>
                                {imm.affinity_level > 0 && (
                                  <span className="text-[11px]">Affinity {imm.affinity_level}</span>
                                )}
                                {imm.radiance_level > 0 && (
                                  <span className="text-[11px]">Radiance {imm.radiance_level}</span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              onClick={() => openEditImmortal(march.slot_number, posKey, imm)}
                              title="Edit stats, equipment & ToK"
                              className="rounded-lg border border-bronze-400/30 bg-vellum-50/90 p-1.5 text-ink-500 hover:bg-vellum-300 hover:text-ink-900"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteImmortal(march.slot_number, posKey, imm.immortal_name)}
                              title={`Remove ${imm.immortal_name}`}
                              className="rounded-lg border border-[#B84435]/25 bg-vellum-50/90 p-1.5 text-[#B84435] hover:bg-[#FDF2F2]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Equipment + Artifact + ToK metadata rows */}
                        <div className="mt-3 space-y-2 border-t border-bronze-400/20 pt-2.5 text-xs">
                          {(imm.equipment_summary || imm.equipment_resonance) && (
                            <div className="flex items-center justify-between gap-2 text-ink-700">
                              <span className="truncate">
                                Gear: <strong className="text-ink-900">{imm.equipment_summary || 'Standard'}</strong>
                              </span>
                              {imm.equipment_resonance && (
                                <span
                                  className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[11px] font-semibold ${elem.bg} ${elem.border} ${elem.text}`}
                                >
                                  Res: {imm.equipment_resonance}
                                </span>
                              )}
                            </div>
                          )}

                          {imm.artifact_name && (
                            <div className="flex items-center justify-between gap-2 text-ink-700">
                              <span className="truncate">
                                Artifact: <strong className="text-ink-900">{imm.artifact_name}</strong>
                              </span>
                              <span
                                className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[11px] font-semibold ${getArtifactTierStyle(
                                  imm.artifact_tier
                                )}`}
                              >
                                {imm.artifact_tier || 'Standard'}
                              </span>
                            </div>
                          )}

                          <div className="flex flex-wrap gap-1.5 pt-0.5">
                            {imm.tok_skills.length > 0 ? (
                              imm.tok_skills.map((sk) => {
                                const cleanSk = sk.replace(/\s*\([^)]*\)\s*$/, '').trim().toLowerCase();
                                const iconPath = tokIconMap.get(cleanSk);
                                const tokKb = tokSkillsKb.find(
                                  (t) => t.name.toLowerCase() === cleanSk
                                );
                                const skQual = getQualityStyle(tokKb?.rarity || 'Elite');
                                return (
                                  <span
                                    key={sk}
                                    className={`inline-flex items-center gap-1.5 rounded-full border py-0.5 pl-1 pr-2.5 text-[11px] font-medium text-ink-900 ${skQual.cardBorder} bg-vellum-50/90`}
                                  >
                                    {iconPath && (
                                      <span className={`h-4 w-4 shrink-0 overflow-hidden rounded-full border ${skQual.ring} bg-vellum-300`}>
                                        <img
                                          src={iconPath}
                                          alt=""
                                          className="h-full w-full scale-[1.15] object-cover"
                                        />
                                      </span>
                                    )}
                                    <span>{sk}</span>
                                  </span>
                                );
                              })
                            ) : (
                              <span className="text-[11px] italic text-ink-400">
                                No ToK skills logged yet
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Below-Card Pinned Plans + Coach Tips */}
                <div className="border-t border-bronze-400/20 bg-vellum-200/45 px-4 py-3.5 sm:px-5 space-y-3.5">
                  {/* Pinned Future Swap Plans */}
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() =>
                        setCollapsedSub((prev) => ({
                          ...prev,
                          [`${march.id}-plans`]: !prev[`${march.id}-plans`],
                        }))
                      }
                      className="flex w-full items-center justify-between text-left"
                    >
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-bronze-700">
                        <Pin className="h-3.5 w-3.5" /> Pinned Future Plans ({march.pinned_plans.length})
                      </span>
                      {collapsedSub[`${march.id}-plans`] ? (
                        <ChevronDown className="h-3.5 w-3.5 text-ink-500" />
                      ) : (
                        <ChevronUp className="h-3.5 w-3.5 text-ink-500" />
                      )}
                    </button>

                    {!collapsedSub[`${march.id}-plans`] && (
                      <>

                    {march.pinned_plans.length > 0 && (
                      <div className="space-y-1.5">
                        {march.pinned_plans.map((plan) => (
                          <div
                            key={plan.id}
                            className="flex items-start justify-between gap-2 rounded-xl border border-bronze-400/20 bg-vellum-100 px-3 py-2 text-xs"
                          >
                            <button
                              onClick={() => handleTogglePlan(plan.id, !plan.completed)}
                              className="flex items-start gap-2 text-left"
                            >
                              <span
                                className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                  plan.completed
                                    ? 'border-[#2E7D52] bg-[#2E7D52] text-vellum-50'
                                    : 'border-bronze-400/50 bg-vellum-200'
                                }`}
                              >
                                {plan.completed && <Check className="h-3 w-3" />}
                              </span>
                              <div className={plan.completed ? 'line-through text-ink-400' : ''}>
                                <span className="font-semibold text-ink-900">{plan.title}</span>
                                {plan.detail && (
                                  <p className="mt-0.5 text-[11px] text-ink-500">{plan.detail}</p>
                                )}
                              </div>
                            </button>
                            <button
                              onClick={() => handleDeletePlan(plan.id)}
                              title="Remove pin"
                              className="text-ink-400 hover:text-[#B84435]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Quick manual pin input */}
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={pinDraftByMarch[march.id] || ''}
                        onChange={(e) =>
                          setPinDraftByMarch((prev) => ({ ...prev, [march.id]: e.target.value }))
                        }
                        placeholder="Pin a swap/build reminder (or mention it in Chat)..."
                        className="flex-1 rounded-xl border border-bronze-400/25 bg-vellum-100 px-3 py-1.5 text-xs text-ink-900 placeholder:text-ink-400 focus:border-bronze-500 focus:outline-none"
                      />
                      <button
                        onClick={() => handlePinPlan(march)}
                        className="inline-flex items-center gap-1 rounded-xl border border-bronze-400/35 bg-vellum-100 px-3 py-1.5 text-xs font-semibold text-bronze-700 hover:bg-vellum-300/60"
                      >
                        <Bookmark className="h-3 w-3" /> Pin
                      </button>
                    </div>
                    </>
                    )}
                  </div>

                  {/* Deterministic Coach Tips (What to remove / equip / upgrade) */}
                  <div className="space-y-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setCollapsedSub((prev) => ({
                          ...prev,
                          [`${march.id}-tips`]: !prev[`${march.id}-tips`],
                        }))
                      }
                      className="flex w-full items-center justify-between text-left"
                    >
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-ink-500">
                        <Lightbulb className="h-3.5 w-3.5 text-bronze-600" /> Strategist Coach Tips ({coachTips.length})
                      </span>
                      {collapsedSub[`${march.id}-tips`] ? (
                        <ChevronDown className="h-3.5 w-3.5 text-ink-500" />
                      ) : (
                        <ChevronUp className="h-3.5 w-3.5 text-ink-500" />
                      )}
                    </button>
                    {!collapsedSub[`${march.id}-tips`] && (
                      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                      {coachTips.map((tip, idx) => (
                        <div
                          key={idx}
                          className="flex items-start gap-2 rounded-xl border border-bronze-400/20 bg-vellum-100 px-3 py-2 text-xs text-ink-700"
                        >
                          {tip.type === 'remove' ? (
                            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B84435]" />
                          ) : tip.type === 'equip' ? (
                            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2E7D52]" />
                          ) : (
                            <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-bronze-600" />
                          )}
                          <span>{tip.text}</span>
                        </div>
                      ))}
                      </div>
                    )}
                  </div>
                </div>
                  </>
                )}
              </section>
            );
          })}
        </div>
      ) : (
        /* Dedicated Artifacts Vault Sub-Section inside Marches */
        <div className="space-y-5">
          <div className="rounded-2xl border border-bronze-400/25 bg-vellum-100 p-4 shadow-parchment space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-bold text-ink-900">
                {activeAccount.account.name} Equipped & Schematic Artifacts
              </h2>
              <span className="text-xs text-ink-500">
                Forge Lv {activeAccount.account.forge_level}
              </span>
            </div>
            {equippedArtifacts.length === 0 ? (
              <p className="text-xs text-ink-500">
                No artifacts assigned on {activeAccount.account.name}&apos;s marches yet. Edit any Immortal slot in Lineups to log its artifact.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {equippedArtifacts.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-3 rounded-xl border border-bronze-400/20 bg-vellum-200/60 px-3.5 py-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {item.portrait && (
                        <img
                          src={item.portrait}
                          alt={item.immortalName}
                          className="h-9 w-9 rounded-lg object-cover border border-bronze-400/25"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold text-ink-900">
                          {item.artifactName}
                        </div>
                        <div className="truncate text-[11px] text-ink-500">
                          {item.immortalName} · {item.marchName}
                        </div>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full border border-bronze-400/30 bg-vellum-100 px-2.5 py-0.5 text-[10px] font-semibold text-bronze-700">
                      {item.artifactTier}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Categorized Artifact Reference Cards (Exclusive vs. Standard) */}
          <div className="rounded-2xl border border-bronze-400/25 bg-vellum-100 p-4 shadow-parchment space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-sm font-bold text-ink-900">
                  Artifact Reference Library
                </h2>
                <p className="text-[11px] text-ink-500">
                  Categorized by Exclusive Immortal Artifacts & Standard Class Artifacts
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {['All', 'Magic', 'Attack', 'Defense', 'Range', 'Support'].map((cls) => (
                  <button
                    key={cls}
                    onClick={() => setArtifactClassFilter(cls)}
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                      artifactClassFilter === cls
                        ? 'border-bronze-600 bg-bronze-600 text-vellum-50'
                        : 'border-bronze-400/25 bg-vellum-200/70 text-ink-700 hover:bg-vellum-300'
                    }`}
                  >
                    {cls}
                  </button>
                ))}
              </div>
            </div>

            {[
              {
                label: 'Exclusive Immortal Artifacts',
                badgeClass: 'bg-[#D97706]/12 text-[#9A4E04] border-[#D97706]/35',
                cardClass: 'border-[#D97706]/30 bg-gradient-to-b from-[#D97706]/[0.06] to-vellum-100',
                items: filteredArtifactsKb.filter((a) => a.is_exclusive),
              },
              {
                label: 'Standard Class Artifacts',
                badgeClass: 'bg-[#7642A8]/12 text-[#582B87] border-[#7642A8]/35',
                cardClass: 'border-[#7642A8]/25 bg-gradient-to-b from-[#7642A8]/[0.05] to-vellum-100',
                items: filteredArtifactsKb.filter((a) => !a.is_exclusive),
              },
            ]
              .filter((g) => g.items.length > 0)
              .map((group) => (
                <div key={group.label} className="space-y-2.5">
                  <div className="flex items-center justify-between border-b border-bronze-400/15 pb-1.5">
                    <span className="font-display text-xs font-bold text-ink-900">
                      {group.label}
                    </span>
                    <span className="text-[11px] text-ink-500">{group.items.length} artifacts</span>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {group.items.map((art) => {
                      const clsIcon = getClassIconPath(art.class_role);
                      return (
                        <div
                          key={art.id}
                          className={`rounded-2xl border p-3.5 shadow-parchment space-y-2.5 ${group.cardClass}`}
                        >
                          <div className="flex items-start justify-between gap-2.5">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-bronze-400/30 bg-vellum-200">
                                {art.icon_path ? (
                                  <img
                                    src={art.icon_path}
                                    alt={art.name}
                                    className="h-full w-full object-cover"
                                  />
                                ) : clsIcon ? (
                                  <img
                                    src={clsIcon}
                                    alt={art.class_role}
                                    className="h-6 w-6 object-contain"
                                  />
                                ) : (
                                  <Crown className="h-5 w-5 text-bronze-600" />
                                )}
                              </div>
                              <div className="min-w-0">
                                <div className="truncate font-display text-xs font-bold text-ink-900">
                                  {art.name}
                                </div>
                                <div className="text-[11px] font-medium text-bronze-700">
                                  {art.immortal_name ? `Hero: ${art.immortal_name}` : `${art.class_role} Class`}
                                </div>
                              </div>
                            </div>
                            <span
                              className={`shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-bold ${group.badgeClass}`}
                            >
                              {art.is_exclusive ? 'Exclusive' : art.class_role}
                            </span>
                          </div>

                          <ul className="space-y-1 text-xs leading-relaxed text-ink-700">
                            {toBullets(art.effect).map((b, i) => (
                              <li key={i} className="flex items-start gap-2">
                                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-bronze-600" />
                                <span>{b}</span>
                              </li>
                            ))}
                          </ul>

                          {art.materials_required && (
                            <p className="border-t border-bronze-400/15 pt-1.5 text-[11px] text-ink-500">
                              <strong className="text-ink-700">Forge:</strong> {art.materials_required}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Edit / Assign Immortal Modal */}
      {editingImmortal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F242D]/50 p-3 backdrop-blur-[2px]"
          onClick={() => setEditingImmortal(null)}
        >
          <form
            onSubmit={saveImmortal}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-bronze-400/40 bg-vellum-100 p-5 shadow-card space-y-4"
          >
            <div className="flex items-center justify-between border-b border-bronze-400/20 pb-3">
              <div>
                <h3 className="font-display text-base font-bold text-ink-900">
                  {editingImmortal.existing ? `Edit ${formImmName}` : 'Assign Immortal'}
                </h3>
                <p className="text-[11px] text-ink-500">
                  March {editingImmortal.marchSlot} · {POSITION_LABELS[editingImmortal.position]}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingImmortal(null)}
                className="rounded-lg p-1 text-ink-500 hover:bg-vellum-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="col-span-2 space-y-1">
                <span className="text-[10px] font-bold uppercase text-ink-500">Immortal</span>
                <select
                  value={formImmName}
                  onChange={(e) => setFormImmName(e.target.value)}
                  className="w-full rounded-xl border border-bronze-400/35 bg-vellum-200/70 px-3 py-2 text-ink-900 focus:border-bronze-600 focus:outline-none"
                >
                  {immortalsKb.map((im) => (
                    <option key={im.id} value={im.name}>
                      {im.name} ({im.element} · {im.rarity})
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-[10px] font-bold uppercase text-ink-500">Level</span>
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={formLevel}
                  onChange={(e) => setFormLevel(Number(e.target.value))}
                  className="w-full rounded-xl border border-bronze-400/35 bg-vellum-200/70 px-3 py-2 text-ink-900"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] font-bold uppercase text-ink-500">Stars (0-7)</span>
                <input
                  type="number"
                  min={0}
                  max={7}
                  value={formStars}
                  onChange={(e) => setFormStars(Number(e.target.value))}
                  className="w-full rounded-xl border border-bronze-400/35 bg-vellum-200/70 px-3 py-2 text-ink-900"
                />
              </label>

              <label className="space-y-1">
                <span className="text-[10px] font-bold uppercase text-ink-500">Affinity Lv</span>
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={formAffinity}
                  onChange={(e) => setFormAffinity(Number(e.target.value))}
                  className="w-full rounded-xl border border-bronze-400/35 bg-vellum-200/70 px-3 py-2 text-ink-900"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] font-bold uppercase text-ink-500">
                  Portrait Radiance
                </span>
                <input
                  type="number"
                  min={0}
                  max={20}
                  value={formRadiance}
                  onChange={(e) => setFormRadiance(Number(e.target.value))}
                  className="w-full rounded-xl border border-bronze-400/35 bg-vellum-200/70 px-3 py-2 text-ink-900"
                />
              </label>

              <label className="space-y-1">
                <span className="text-[10px] font-bold uppercase text-ink-500">Class</span>
                <select
                  value={formClass}
                  onChange={(e) => setFormClass(e.target.value)}
                  className="w-full rounded-xl border border-bronze-400/35 bg-vellum-200/70 px-3 py-2 text-ink-900"
                >
                  {['Defense', 'Attack', 'Magic', 'Range', 'Support'].map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[10px] font-bold uppercase text-ink-500">Boost Tier</span>
                <select
                  value={formBoost}
                  onChange={(e) => setFormBoost(e.target.value)}
                  className="w-full rounded-xl border border-bronze-400/35 bg-vellum-200/70 px-3 py-2 text-ink-900"
                >
                  {['Green', 'Blue', 'Purple', 'Gold', 'Orange'].map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-[10px] font-bold uppercase text-ink-500">
                  Equipment Summary
                </span>
                <input
                  type="text"
                  value={formEquip}
                  onChange={(e) => setFormEquip(e.target.value)}
                  placeholder="e.g. Lv 30 Gold 4/4"
                  className="w-full rounded-xl border border-bronze-400/35 bg-vellum-200/70 px-3 py-2 text-ink-900"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] font-bold uppercase text-ink-500">
                  Equipment Resonance
                </span>
                <input
                  type="text"
                  value={formResonance}
                  onChange={(e) => setFormResonance(e.target.value)}
                  placeholder="e.g. Water 4/4"
                  className="w-full rounded-xl border border-bronze-400/35 bg-vellum-200/70 px-3 py-2 text-ink-900"
                />
              </label>

              <label className="space-y-1">
                <span className="text-[10px] font-bold uppercase text-ink-500">Artifact Name</span>
                <input
                  type="text"
                  value={formArtName}
                  onChange={(e) => setFormArtName(e.target.value)}
                  placeholder="e.g. Dragon's Prophecy"
                  className="w-full rounded-xl border border-bronze-400/35 bg-vellum-200/70 px-3 py-2 text-ink-900"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] font-bold uppercase text-ink-500">Artifact Tier</span>
                <select
                  value={formArtTier}
                  onChange={(e) => setFormArtTier(e.target.value)}
                  className="w-full rounded-xl border border-bronze-400/35 bg-vellum-200/70 px-3 py-2 text-ink-900"
                >
                  {['Unforged', 'Standard', 'Bronze', 'Silver', 'Gold'].map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>

              <label className="col-span-2 space-y-1">
                <span className="text-[10px] font-bold uppercase text-ink-500">
                  Specialization Talent
                </span>
                <input
                  type="text"
                  value={formSpec}
                  onChange={(e) => setFormSpec(e.target.value)}
                  placeholder="e.g. Stormeye Spell"
                  className="w-full rounded-xl border border-bronze-400/35 bg-vellum-200/70 px-3 py-2 text-ink-900"
                />
              </label>

              <label className="col-span-2 space-y-1">
                <span className="text-[10px] font-bold uppercase text-ink-500">
                  Equipped ToK Skills (comma-separated)
                </span>
                <input
                  type="text"
                  value={formTokSkills}
                  onChange={(e) => setFormTokSkills(e.target.value)}
                  placeholder="e.g. Concentration (Lv 6), Annihilation (Lv 5)"
                  className="w-full rounded-xl border border-bronze-400/35 bg-vellum-200/70 px-3 py-2 text-ink-900"
                />
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingImmortal(null)}
                className="rounded-xl border border-bronze-400/30 bg-vellum-200 px-4 py-2 text-xs font-semibold text-ink-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-bronze-600 px-4 py-2 text-xs font-semibold text-vellum-50 hover:bg-bronze-700 disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save Immortal'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add March Modal */}
      {showAddMarch && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F242D]/50 p-3 backdrop-blur-[2px]"
          onClick={() => setShowAddMarch(false)}
        >
          <form
            onSubmit={handleAddMarch}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-bronze-400/40 bg-vellum-100 p-5 shadow-card space-y-3"
          >
            <h3 className="font-display text-base font-bold text-ink-900">
              Add March Slot to {activeAccount.account.name}
            </h3>
            <label className="block space-y-1 text-xs">
              <span className="text-[10px] font-bold uppercase text-ink-500">March Name</span>
              <input
                type="text"
                value={newMarchName}
                onChange={(e) => setNewMarchName(e.target.value)}
                placeholder="e.g. Shadow PvP Team"
                className="w-full rounded-xl border border-bronze-400/35 bg-vellum-200/70 px-3 py-2 text-ink-900"
              />
            </label>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-[10px] font-bold uppercase text-ink-500">Element</span>
                <select
                  value={newMarchElement}
                  onChange={(e) => setNewMarchElement(e.target.value)}
                  className="w-full rounded-xl border border-bronze-400/35 bg-vellum-200/70 px-3 py-2 text-ink-900"
                >
                  {['Water', 'Fire', 'Earth', 'Lightning', 'Wind', 'Holy', 'Shadow'].map((el) => (
                    <option key={el} value={el}>
                      {el}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[10px] font-bold uppercase text-ink-500">Dragon</span>
                <select
                  value={newMarchDragon}
                  onChange={(e) => setNewMarchDragon(e.target.value)}
                  className="w-full rounded-xl border border-bronze-400/35 bg-vellum-200/70 px-3 py-2 text-ink-900"
                >
                  <option value="None">None</option>
                  {dragonsKb.map((d) => (
                    <option key={d.id} value={d.name}>
                      {d.name} ({d.element})
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="block space-y-1 text-xs">
              <span className="text-[10px] font-bold uppercase text-ink-500">Dragon Lv</span>
              <input
                type="number"
                min={1}
                max={40}
                value={newMarchDragonLv}
                onChange={(e) => setNewMarchDragonLv(Number(e.target.value))}
                className="w-full rounded-xl border border-bronze-400/35 bg-vellum-200/70 px-3 py-2 text-ink-900"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-[10px] font-bold uppercase text-ink-500">Purpose</span>
              <input
                type="text"
                value={newMarchPurpose}
                onChange={(e) => setNewMarchPurpose(e.target.value)}
                placeholder="e.g. Boss softener / PvP"
                className="w-full rounded-xl border border-bronze-400/35 bg-vellum-200/70 px-3 py-2 text-ink-900"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddMarch(false)}
                className="rounded-xl border border-bronze-400/30 bg-vellum-200 px-4 py-2 text-xs font-semibold text-ink-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-bronze-600 px-4 py-2 text-xs font-semibold text-vellum-50"
              >
                {saving ? 'Adding...' : 'Add March'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit March Header & Dragon Modal */}
      {editingMarch && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F242D]/50 p-3 backdrop-blur-[2px]"
          onClick={() => setEditingMarch(null)}
        >
          <form
            onSubmit={saveMarchHeader}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-bronze-400/40 bg-vellum-100 p-5 shadow-card space-y-3"
          >
            <h3 className="font-display text-base font-bold text-ink-900">
              Edit March {editingMarch.slot_number}
            </h3>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-[10px] font-bold uppercase text-ink-500">March Name</span>
                <input
                  type="text"
                  value={marchName}
                  onChange={(e) => setMarchName(e.target.value)}
                  className="w-full rounded-xl border border-bronze-400/35 bg-vellum-200/70 px-3 py-2 text-ink-900"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] font-bold uppercase text-ink-500">Element</span>
                <select
                  value={marchElement}
                  onChange={(e) => setMarchElement(e.target.value)}
                  className="w-full rounded-xl border border-bronze-400/35 bg-vellum-200/70 px-3 py-2 text-ink-900"
                >
                  {['Water', 'Fire', 'Earth', 'Lightning', 'Wind', 'Holy', 'Shadow', 'Chaos', 'Mixed'].map((el) => (
                    <option key={el} value={el}>{el}</option>
                  ))}
                </select>
              </label>
            </div>
            <label className="block space-y-1 text-xs">
              <span className="text-[10px] font-bold uppercase text-ink-500">Purpose / Notes</span>
              <input
                type="text"
                value={marchPurpose}
                onChange={(e) => setMarchPurpose(e.target.value)}
                placeholder="e.g. Main PvP, Boss Rally, Gathering..."
                className="w-full rounded-xl border border-bronze-400/35 bg-vellum-200/70 px-3 py-2 text-ink-900"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-[10px] font-bold uppercase text-ink-500">Dragon</span>
              <select
                value={marchDragonName}
                onChange={(e) => setMarchDragonName(e.target.value)}
                className="w-full rounded-xl border border-bronze-400/35 bg-vellum-200/70 px-3 py-2 text-ink-900"
              >
                <option value="None">None</option>
                {dragonsKb.map((d) => (
                  <option key={d.id} value={d.name}>
                    {d.name} ({d.element})
                  </option>
                ))}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-[10px] font-bold uppercase text-ink-500">Dragon Lv</span>
                <input
                  type="number"
                  min={1}
                  max={40}
                  value={marchDragonLevel}
                  onChange={(e) => setMarchDragonLevel(Number(e.target.value))}
                  className="w-full rounded-xl border border-bronze-400/35 bg-vellum-200/70 px-3 py-2 text-ink-900"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] font-bold uppercase text-ink-500">March Power</span>
                <input
                  type="number"
                  min={0}
                  value={marchPower}
                  onChange={(e) => setMarchPower(Number(e.target.value))}
                  className="w-full rounded-xl border border-bronze-400/35 bg-vellum-200/70 px-3 py-2 text-ink-900"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingMarch(null)}
                className="rounded-xl border border-bronze-400/30 bg-vellum-200 px-4 py-2 text-xs font-semibold text-ink-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-bronze-600 px-4 py-2 text-xs font-semibold text-vellum-50"
              >
                Save March
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
