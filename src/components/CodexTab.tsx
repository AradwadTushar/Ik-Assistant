'use client';

import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Crown,
  Flame,
  Lock,
  Search,
  Shield,
  Sparkles,
  Star,
  Users,
} from 'lucide-react';
import type { AccountFullState, DragonKB, ImmortalKB, TokSkillKB } from '@/lib/types';
import {
  getClassIconPath,
  getElementStyle,
  getQualityStyle,
  getTroopIconPath,
  toBullets,
} from './theme';

interface CodexTabProps {
  immortals: ImmortalKB[];
  tokSkills: TokSkillKB[];
  dragons: DragonKB[];
  accountTokLevel: number;
  activeAccount?: AccountFullState;
  onSelectImmortal: (imm: ImmortalKB) => void;
}

const QUALITY_ORDER = ['Chaos', 'Epic', 'Elite', 'Rare', 'Uncommon'] as const;
const ELEMENTS = ['All', 'Chaos', 'Water', 'Fire', 'Wind', 'Earth', 'Lightning', 'Holy', 'Shadow'];
const TOK_CATEGORY_ORDER = ['Passive', 'Triggered', 'Blessing', 'Aura', 'Grace'] as const;

export function CodexTab({
  immortals,
  tokSkills,
  dragons,
  accountTokLevel,
  activeAccount,
  onSelectImmortal,
}: CodexTabProps) {
  const [section, setSection] = useState<'immortals' | 'tok' | 'dragons'>('immortals');
  const [query, setQuery] = useState('');
  const [elemFilter, setElemFilter] = useState('All');
  const [tokCategory, setTokCategory] = useState('All');

  const ownedStarsMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const m of activeAccount?.marches || []) {
      for (const imm of m.immortals) {
        const key = imm.immortal_name.toLowerCase();
        const prev = map.get(key) ?? -1;
        if (imm.stars > prev) map.set(key, imm.stars);
      }
    }
    return map;
  }, [activeAccount]);

  const filteredImmortals = useMemo(() => {
    const q = query.trim().toLowerCase();
    return immortals.filter((im) => {
      if (elemFilter !== 'All' && im.element.toLowerCase() !== elemFilter.toLowerCase()) {
        return false;
      }
      if (!q) return true;
      return (
        im.name.toLowerCase().includes(q) ||
        im.role.toLowerCase().includes(q) ||
        im.troop_type.toLowerCase().includes(q) ||
        im.title.toLowerCase().includes(q)
      );
    });
  }, [immortals, query, elemFilter]);

  const groupedByQuality = useMemo(() => {
    return QUALITY_ORDER.map((q) => ({
      rarity: q,
      items: filteredImmortals.filter((im) => im.rarity.toLowerCase() === q.toLowerCase()),
    })).filter((g) => g.items.length > 0);
  }, [filteredImmortals]);

  const filteredTokSkills = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tokSkills.filter((sk) => {
      if (tokCategory !== 'All' && sk.category.toLowerCase() !== tokCategory.toLowerCase()) {
        return false;
      }
      if (!q) return true;
      return (
        sk.name.toLowerCase().includes(q) ||
        sk.description.toLowerCase().includes(q) ||
        sk.best_for.some((b) => b.toLowerCase().includes(q))
      );
    });
  }, [tokSkills, query, tokCategory]);

  const groupedTokByCategory = useMemo(() => {
    const cats = tokCategory === 'All' ? [...TOK_CATEGORY_ORDER] : [tokCategory];
    return cats
      .map((c) => ({
        category: c,
        items: filteredTokSkills.filter((sk) => sk.category.toLowerCase() === c.toLowerCase()),
      }))
      .filter((g) => g.items.length > 0);
  }, [filteredTokSkills, tokCategory]);

  const handleFindImmortalByName = (name: string) => {
    const match = immortals.find((i) => i.name.toLowerCase() === name.toLowerCase());
    if (match) onSelectImmortal(match);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5 pb-10">
      {/* Header + Sub-nav */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-ink-900">
            Norheim Game Codex
          </h1>
          <p className="text-xs text-ink-500">
            Immortal Scroll Portraits, Optimal Builds, Tower of Knowledge & Dragons
          </p>
        </div>

        <div className="flex rounded-xl border border-bronze-400/25 bg-vellum-100 p-1 text-xs font-semibold">
          <button
            onClick={() => setSection('immortals')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
              section === 'immortals'
                ? 'bg-vellum-300 text-bronze-700'
                : 'text-ink-500 hover:text-ink-900'
            }`}
          >
            <Users className="h-3.5 w-3.5" /> Immortals ({immortals.length})
          </button>
          <button
            onClick={() => setSection('tok')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
              section === 'tok'
                ? 'bg-vellum-300 text-bronze-700'
                : 'text-ink-500 hover:text-ink-900'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" /> ToK Skills ({tokSkills.length})
          </button>
          <button
            onClick={() => setSection('dragons')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
              section === 'dragons'
                ? 'bg-vellum-300 text-bronze-700'
                : 'text-ink-500 hover:text-ink-900'
            }`}
          >
            <Flame className="h-3.5 w-3.5" /> Dragons ({dragons.length})
          </button>
        </div>
      </div>

      {/* Shared Search + Filter Strip for Immortals & ToK */}
      {section !== 'dragons' && (
        <div className="flex flex-col gap-3 rounded-2xl border border-bronze-400/25 bg-vellum-100 p-3.5 shadow-parchment sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                section === 'immortals'
                  ? 'Search Immortals by name, class, troop type...'
                  : 'Search ToK skill or Immortal synergy...'
              }
              className="w-full rounded-xl border border-bronze-400/25 bg-vellum-200/60 py-2 pl-9 pr-3 text-xs text-ink-900 placeholder:text-ink-400 focus:border-bronze-500 focus:outline-none"
            />
          </div>

          {section === 'immortals' ? (
            <div className="flex flex-wrap gap-1.5">
              {ELEMENTS.map((el) => (
                <button
                  key={el}
                  onClick={() => setElemFilter(el)}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                    elemFilter === el
                      ? 'border-bronze-600 bg-bronze-600 text-vellum-50'
                      : 'border-bronze-400/25 bg-vellum-200/60 text-ink-700 hover:bg-vellum-300'
                  }`}
                >
                  {el !== 'All' && (
                    <img
                      src={getElementStyle(el).iconPath}
                      alt=""
                      className="h-3 w-3 object-contain"
                    />
                  )}
                  {el}
                </button>
              ))}
            </div>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {['All', ...TOK_CATEGORY_ORDER].map((cat) => (
                <button
                  key={cat}
                  onClick={() => setTokCategory(cat)}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                    tokCategory === cat
                      ? 'border-bronze-600 bg-bronze-600 text-vellum-50'
                      : 'border-bronze-400/25 bg-vellum-200/60 text-ink-700 hover:bg-vellum-300'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* IMMORTALS FRAMED PORTRAIT CARDS GROUPED BY QUALITY */}
      {section === 'immortals' && (
        <div className="space-y-7">
          {groupedByQuality.map((group) => {
            const qual = getQualityStyle(group.rarity);
            return (
              <section key={group.rarity} className="space-y-3">
                <div className="flex items-center justify-between border-b border-bronze-400/20 pb-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-md border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${qual.badge}`}
                    >
                      {qual.label}
                    </span>
                    <h2 className="font-display text-sm font-bold text-ink-900">
                      {group.rarity} Immortals
                    </h2>
                  </div>
                  <span className="text-xs text-ink-500">{group.items.length} heroes</span>
                </div>

                <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                  {group.items.map((imm) => {
                    const elem = getElementStyle(imm.element);
                    const classIcon = getClassIconPath(imm.role);
                    const troopIcon = getTroopIconPath(imm.troop_type);
                    const isCollectorCard = Boolean(imm.sprite_path?.includes('/images/portraits/'));
                    const hasFull = Boolean(imm.sprite_path);
                    const artSrc = imm.sprite_path || imm.portrait_path;
                    const ownedStars = ownedStarsMap.get(imm.name.toLowerCase());

                    return (
                      <button
                        key={imm.id}
                        onClick={() => onSelectImmortal(imm)}
                        className={`group flex flex-col overflow-hidden rounded-2xl border p-2 text-left shadow-parchment transition duration-200 hover:-translate-y-0.5 hover:shadow-card ${qual.cardBorder} ${qual.cardBg}`}
                      >
                        {/* Framed Collector Portrait Stage (Option 1: uncropped object-contain + HTML nameplate) */}
                        <div
                          className={`relative aspect-[5/8] w-full overflow-hidden rounded-xl ${
                            isCollectorCard
                              ? 'flex items-center justify-center bg-transparent'
                              : `border bg-gradient-to-b ${qual.frameBg} ${qual.cardBorder}`
                          }`}
                        >
                          {artSrc ? (
                            isCollectorCard ? (
                              <img
                                src={artSrc}
                                alt={imm.name}
                                className="h-full w-full rounded-xl object-contain transition duration-300 group-hover:scale-[1.02]"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center p-2">
                                <img
                                  src={artSrc}
                                  alt={imm.name}
                                  className={
                                    hasFull
                                      ? 'h-full w-full object-contain object-bottom transition duration-200 group-hover:scale-105'
                                      : 'h-24 w-24 rounded-xl border border-bronze-400/35 object-cover shadow-parchment transition duration-200 group-hover:scale-105'
                                  }
                                />
                              </div>
                            )
                          ) : (
                            <div className="flex h-full w-full items-center justify-center">
                              <Shield className="h-8 w-8 text-bronze-600" />
                            </div>
                          )}

                          {/* Subtle Satin Highlight Sweep on Hover */}
                          <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-white/0 to-white/15 opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

                          {/* Top-left Floating Element Medallion */}
                          <span
                            title={imm.element}
                            className={`absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded-full border bg-vellum-100/95 px-1.5 py-0.5 text-[9px] font-bold shadow-sm ${elem.border} ${elem.text}`}
                          >
                            <img src={elem.iconPath} alt="" className="h-3 w-3 object-contain" />
                            {!isCollectorCard && <span>{imm.element}</span>}
                          </span>

                          {/* Top-right Owned Star Ribbon OR Quality Tag */}
                          {ownedStars !== undefined ? (
                            <span className="absolute right-1.5 top-1.5 inline-flex items-center gap-0.5 rounded-full border border-[#D97706]/50 bg-vellum-100/95 px-1.5 py-0.5 text-[9px] font-bold text-[#9A4E04] shadow-sm">
                              <Star className="h-2.5 w-2.5 fill-[#D97706] text-[#D97706]" />
                              {ownedStars}
                            </span>
                          ) : !isCollectorCard ? (
                            <span
                              className={`absolute right-1.5 top-1.5 rounded-md border px-1.5 py-0.5 text-[9px] font-bold uppercase ${qual.badge}`}
                            >
                              {imm.rarity}
                            </span>
                          ) : null}
                        </div>

                        {/* Collector Nameplate & Official Class / Troop Bar */}
                        <div className="mt-2 px-0.5">
                          <div className="truncate font-serif text-[13px] font-bold text-ink-900">
                            {imm.name}
                          </div>
                          <div className="truncate text-[10px] font-medium italic text-ink-600">
                            {imm.title || `${imm.element} ${imm.role}`}
                          </div>
                          <div className="mt-1.5 flex items-center justify-between border-t border-bronze-400/20 pt-1.5 text-[10px] font-semibold text-ink-700">
                            <span className="inline-flex items-center gap-1 rounded bg-vellum-200/80 px-1.5 py-0.5">
                              {classIcon && <img src={classIcon} alt="" className="h-3 w-3 object-contain" />}
                              {imm.role}
                            </span>
                            <span className="inline-flex items-center gap-1 text-ink-600">
                              {troopIcon && <img src={troopIcon} alt="" className="h-3 w-3 object-contain" />}
                              {imm.troop_type}
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* TOK SKILLS VIEW — CATEGORIZED CARDS WITH CSS CIRCULAR FRAME ON SQUARE HD ICONS */}
      {section === 'tok' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between rounded-xl border border-bronze-400/20 bg-vellum-100 px-4 py-2.5 text-xs">
            <span className="text-ink-700">
              Showing unlock availability for your active ToK level:
              <strong className="ml-1 text-bronze-700">ToK Lv {accountTokLevel}</strong>
            </span>
            <span className="text-ink-500">{filteredTokSkills.length} skills</span>
          </div>

          {groupedTokByCategory.map((group) => (
            <section key={group.category} className="space-y-3">
              <div className="flex items-center justify-between border-b border-bronze-400/20 pb-2">
                <h2 className="font-display text-sm font-bold text-ink-900">
                  {group.category} Skills
                </h2>
                <span className="text-xs text-ink-500">{group.items.length} skills</span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {group.items.map((sk) => {
                  const unlocked = sk.unlock_level <= accountTokLevel;
                  const qual = getQualityStyle(sk.rarity);
                  const descBullets = toBullets(sk.description);

                  return (
                    <div
                      key={sk.id}
                      className={`flex flex-col justify-between rounded-2xl border p-4 shadow-parchment space-y-3 ${qual.cardBorder} ${qual.cardBg}`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          {/* CSS Circular Frame Overlapping Cleanly Over Square Asset */}
                          <div
                            className={`relative h-12 w-12 shrink-0 overflow-hidden rounded-full border-2 bg-vellum-300 shadow-parchment ${qual.ring}`}
                          >
                            {sk.icon_path ? (
                              <img
                                src={sk.icon_path}
                                alt={sk.name}
                                className="h-full w-full scale-[1.16] object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-bronze-600">
                                <Sparkles className="h-5 w-5" />
                              </div>
                            )}
                          </div>

                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="truncate font-display text-sm font-bold text-ink-900">
                                {sk.name}
                              </span>
                              <span
                                className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${qual.badge}`}
                              >
                                {sk.rarity}
                              </span>
                            </div>
                            <p className="text-[11px] font-medium text-ink-500">
                              Unlocks ToK Lv {sk.unlock_level}
                            </p>
                          </div>
                        </div>

                        {unlocked ? (
                          <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-[#2E7D52]/12 px-2 py-0.5 text-[10px] font-semibold text-[#1E5C39]">
                            <CheckCircle2 className="h-3 w-3" /> Unlocked
                          </span>
                        ) : (
                          <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-vellum-300 px-2 py-0.5 text-[10px] font-semibold text-ink-500">
                            <Lock className="h-3 w-3" /> Lv {sk.unlock_level}
                          </span>
                        )}
                      </div>

                      <ul className="space-y-1 text-xs leading-relaxed text-ink-700">
                        {descBullets.map((b, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-bronze-500" />
                            <span>{b}</span>
                          </li>
                        ))}
                      </ul>

                      <div className="space-y-2 border-t border-bronze-400/15 pt-2.5">
                        <div className="flex items-center justify-between text-[11px] text-ink-500">
                          <span>Unlock: {sk.unlock_cost.toLocaleString()} Soul Crystals</span>
                          <span>Lv 8 Max: {sk.max_cost_lv8.toLocaleString()}</span>
                        </div>

                        {sk.best_for.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[10px] font-bold uppercase text-ink-500">
                              Best on:
                            </span>
                            {sk.best_for.map((hero) => (
                              <button
                                key={hero}
                                onClick={() => handleFindImmortalByName(hero)}
                                className="rounded-md border border-bronze-400/30 bg-vellum-100 px-2 py-0.5 text-[11px] font-semibold text-ink-900 hover:border-bronze-500 hover:bg-vellum-300"
                              >
                                {hero}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* DRAGONS VIEW */}
      {section === 'dragons' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {dragons.map((dr) => {
            const elem = getElementStyle(dr.element);
            return (
              <div
                key={dr.id}
                className="rounded-2xl border border-bronze-400/25 bg-vellum-100 p-4 shadow-parchment space-y-3"
              >
                <div className="flex items-center justify-between gap-3 border-b border-bronze-400/15 pb-3">
                  <div className="flex items-center gap-3">
                    {dr.icon_path ? (
                      <img
                        src={dr.icon_path}
                        alt={dr.name}
                        className="h-12 w-12 rounded-xl border border-bronze-400/25 bg-vellum-200 p-1 object-contain"
                      />
                    ) : (
                      <Crown className="h-8 w-8 text-bronze-600" />
                    )}
                    <div>
                      <h2 className="font-display text-base font-bold text-ink-900">
                        {dr.name}
                      </h2>
                      <div className="flex items-center gap-2 text-xs">
                        <span className={`font-semibold ${elem.text}`}>{dr.element} Dragon</span>
                        <span className="text-ink-400">·</span>
                        <span className="text-ink-500">{dr.unlock_requirement}</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  {dr.skills.map((s) => (
                    <div
                      key={s.level}
                      className="rounded-xl border border-bronze-400/20 bg-vellum-200/60 px-3 py-2 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-ink-900">{s.name}</span>
                        <span className="rounded bg-vellum-100 px-2 py-0.5 text-[10px] font-bold text-bronze-700 border border-bronze-400/25">
                          Unlocks Lv {s.level}
                        </span>
                      </div>
                      <p className="mt-0.5 text-ink-700">{s.role}</p>
                    </div>
                  ))}
                </div>

                <ul className="space-y-1 border-t border-bronze-400/15 pt-2.5 text-[11px] text-ink-600">
                  <li className="flex items-start gap-2">
                    <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-bronze-600" />
                    <span>
                      <strong className="text-ink-800">Crystal Source:</strong> {dr.crystal_source}
                    </span>
                  </li>
                  {toBullets(dr.notes).map((line, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-bronze-500" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
