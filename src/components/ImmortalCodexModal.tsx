'use client';

import React, { useState } from 'react';
import {
  ArrowRight,
  Compass,
  Crown,
  Gem,
  ShieldAlert,
  Sparkles,
  Swords,
  Users,
  X,
} from 'lucide-react';
import type { ImmortalKB } from '@/lib/types';
import {
  getClassIconPath,
  getElementStyle,
  getQualityStyle,
  getTroopIconPath,
  toBullets,
} from './theme';

interface ImmortalCodexModalProps {
  immortal: ImmortalKB;
  allImmortals?: ImmortalKB[];
  onSelectPartner?: (partner: ImmortalKB) => void;
  onClose: () => void;
}

export function ImmortalCodexModal({
  immortal,
  allImmortals = [],
  onSelectPartner,
  onClose,
}: ImmortalCodexModalProps) {
  const [section, setSection] = useState<'overview' | 'build'>('overview');
  const elem = getElementStyle(immortal.element);
  const quality = getQualityStyle(immortal.rarity);
  const troopIcon = getTroopIconPath(immortal.troop_type);
  const classIcon = getClassIconPath(immortal.role);

  const hasFullPortrait = Boolean(immortal.sprite_path);
  const isCollectorCard = Boolean(immortal.sprite_path?.includes('/images/portraits/'));
  const heroArtwork = immortal.sprite_path || immortal.portrait_path;
  const attrEntries = Object.entries(immortal.attributes || {});
  const acquireBullets = toBullets(immortal.acquisition_source);
  const loreBullets = toBullets(immortal.notes);

  const handlePartnerClick = (partnerName: string) => {
    if (!onSelectPartner || allImmortals.length === 0) return;
    const match = allImmortals.find(
      (i) => i.name.toLowerCase() === partnerName.toLowerCase()
    );
    if (match) {
      setSection('overview');
      onSelectPartner(match);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F242D]/55 p-3 sm:p-5 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className={`relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border bg-vellum-100 shadow-card ${quality.cardBorder}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Quality-Tinted Header */}
        <div
          className={`flex items-start justify-between gap-3 border-b border-bronze-400/20 bg-gradient-to-r ${quality.headerBg} px-5 py-4`}
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div
              className={`flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 bg-vellum-200 ${quality.ring}`}
            >
              {immortal.portrait_path ? (
                <img
                  src={immortal.portrait_path}
                  alt={immortal.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <Crown className="h-5 w-5 text-bronze-600" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${quality.badge}`}
                >
                  {quality.label}
                </span>
                <h2 className="truncate font-display text-xl font-bold text-ink-900">
                  {immortal.name}
                </h2>
              </div>
              <p className="mt-0.5 text-xs font-medium italic text-ink-500">
                {immortal.title || `${immortal.element} ${immortal.role} Commander`}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Close card"
            className="rounded-lg border border-bronze-400/25 bg-vellum-100 p-1.5 text-ink-500 hover:bg-vellum-300 hover:text-ink-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="overflow-y-auto px-5 py-4 space-y-4">
          {/* Portrait Card + Classification */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-[210px_1fr]">
            <div
              className={`relative flex flex-col items-center justify-between overflow-hidden rounded-2xl border bg-gradient-to-b ${
                isCollectorCard ? 'p-1.5' : 'min-h-[220px] p-3'
              } ${quality.frameBg} ${quality.cardBorder}`}
            >
              {heroArtwork ? (
                isCollectorCard ? (
                  <div className="aspect-[5/8] w-full overflow-hidden rounded-xl flex items-center justify-center">
                    <img
                      src={heroArtwork}
                      alt={immortal.name}
                      className="h-full w-full object-contain"
                    />
                  </div>
                ) : (
                  <div className="flex flex-1 w-full items-center justify-center overflow-hidden">
                    <img
                      src={heroArtwork}
                      alt={immortal.name}
                      className={
                        hasFullPortrait
                          ? 'max-h-[175px] w-auto object-contain drop-shadow-sm'
                          : 'h-32 w-32 rounded-2xl border-2 border-bronze-400/35 object-cover shadow-parchment'
                      }
                    />
                  </div>
                )
              ) : (
                <div className="flex h-32 w-32 items-center justify-center rounded-xl bg-vellum-300 text-bronze-600">
                  <Swords className="h-10 w-10" />
                </div>
              )}

              {/* Bottom Troop / Element / Class Chips */}
              <div className="mt-2 flex w-full flex-wrap items-center justify-center gap-1.5 px-1 pb-1 pt-1.5 text-[10px] font-medium text-ink-700">
                <span className="inline-flex items-center gap-1 rounded bg-vellum-100 px-1.5 py-0.5 border border-bronze-400/20">
                  {troopIcon && <img src={troopIcon} alt="" className="h-3.5 w-3.5 object-contain" />}
                  {immortal.troop_type}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 ${elem.bg} ${elem.border} ${elem.text}`}
                >
                  <img src={elem.iconPath} alt="" className="h-3.5 w-3.5 object-contain" />
                  {immortal.element}
                </span>
                <span className="inline-flex items-center gap-1 rounded bg-vellum-100 px-1.5 py-0.5 border border-bronze-400/20">
                  {classIcon && <img src={classIcon} alt="" className="h-3.5 w-3.5 object-contain" />}
                  {immortal.role}
                </span>
              </div>
            </div>

            <div className="flex flex-col justify-between space-y-3">
              {/* Affinity & Weakness */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div className="rounded-xl border border-[#2E7D52]/25 bg-[#2E7D52]/8 px-3 py-2">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#1E5C39]">
                    <Swords className="h-3.5 w-3.5" /> Strong Against
                  </div>
                  <p className="mt-0.5 text-xs font-medium text-ink-900">
                    {immortal.beats_element || 'Balanced'}
                  </p>
                </div>
                <div className="rounded-xl border border-[#B83830]/25 bg-[#B83830]/8 px-3 py-2">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#8F261F]">
                    <ShieldAlert className="h-3.5 w-3.5" /> Weak Against
                  </div>
                  <p className="mt-0.5 text-xs font-medium text-ink-900">
                    {immortal.weak_against_element || 'None'}
                  </p>
                </div>
              </div>

              {attrEntries.length > 0 && (
                <div className="rounded-xl border border-bronze-400/20 bg-vellum-200/75 p-3">
                  <div className="mb-2 text-[10px] font-bold uppercase tracking-wider text-ink-500">
                    Base Attributes (Lv 1)
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {attrEntries.map(([k, v]) => (
                      <div key={k} className="flex items-center justify-between rounded-lg bg-vellum-100 px-2 py-1 text-xs">
                        <span className="truncate text-ink-500">{k.replace('.', '')}</span>
                        <span className="font-semibold text-ink-900">{v}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex rounded-xl border border-bronze-400/25 bg-vellum-200 p-1 text-xs font-semibold">
                <button
                  onClick={() => setSection('overview')}
                  className={`flex-1 rounded-lg py-1.5 transition ${
                    section === 'overview'
                      ? 'bg-vellum-100 text-bronze-700 shadow-parchment'
                      : 'text-ink-500 hover:text-ink-900'
                  }`}
                >
                  Lore, Skill & Obtain
                </button>
                <button
                  onClick={() => setSection('build')}
                  className={`flex-1 rounded-lg py-1.5 transition ${
                    section === 'build'
                      ? 'bg-vellum-100 text-bronze-700 shadow-parchment'
                      : 'text-ink-500 hover:text-ink-900'
                  }`}
                >
                  Best Build & Partners
                </button>
              </div>
            </div>
          </div>

          {section === 'overview' ? (
            <div className="space-y-3">
              {(immortal.active_skill_name || immortal.active_skill_desc) && (
                <div className="rounded-xl border border-bronze-400/25 bg-vellum-200/80 p-3.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-bronze-700">
                    <Sparkles className="h-4 w-4" />
                    Active Skill: {immortal.active_skill_name || 'Innate Ultimate'}
                  </div>
                  <ul className="mt-2 space-y-1 text-xs leading-relaxed text-ink-700">
                    {toBullets(immortal.active_skill_desc).map((line, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-bronze-600" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="rounded-xl border border-bronze-400/20 bg-vellum-100 p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-ink-500">
                  <Compass className="h-3.5 w-3.5 text-bronze-600" /> Acquisition & Unlock Source
                </div>
                <ul className="mt-2 space-y-1 text-xs leading-relaxed text-ink-900">
                  {acquireBullets.map((line, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-bronze-600" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {loreBullets.length > 0 && (
                <div className="rounded-xl border border-bronze-400/20 bg-vellum-200/60 p-3.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-ink-500">
                    Background Lore & Notes
                  </div>
                  <ul className="mt-2 space-y-1 text-xs leading-relaxed text-ink-700">
                    {loreBullets.map((line, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-bronze-500" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-bronze-400/25 bg-vellum-200/75 p-3.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-bronze-700">
                    <Sparkles className="h-3.5 w-3.5" /> Recommended ToK Skills
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {(immortal.best_tok_skills || []).length > 0 ? (
                      immortal.best_tok_skills.map((s) => (
                        <span
                          key={s}
                          className="rounded-lg border border-bronze-400/30 bg-vellum-100 px-2.5 py-1 text-xs font-medium text-ink-900"
                        >
                          {s}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-ink-500">Role-dependent ToK setup</span>
                    )}
                  </div>
                </div>

                <div className="rounded-xl border border-bronze-400/25 bg-vellum-200/75 p-3.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-bronze-700">
                    <Crown className="h-3.5 w-3.5" /> Best Artifacts
                  </div>
                  <ul className="mt-2 space-y-1 text-xs text-ink-900">
                    {(immortal.best_artifacts || []).length > 0 ? (
                      immortal.best_artifacts.map((a) => (
                        <li key={a} className="flex items-start gap-1.5">
                          <ArrowRight className="mt-0.5 h-3 w-3 shrink-0 text-bronze-600" />
                          <span>{a}</span>
                        </li>
                      ))
                    ) : (
                      <li className="text-ink-500">Class-appropriate Epic Artifact</li>
                    )}
                  </ul>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-bronze-400/20 bg-vellum-100 p-3.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-ink-500">
                    <Gem className="h-3.5 w-3.5 text-bronze-600" /> Optimal Runes & Substats
                  </div>
                  <p className="mt-1 text-xs font-medium text-ink-900">
                    {immortal.best_runes || 'Role-appropriate Offense/Sustain Runes'}
                  </p>
                </div>
                <div className="rounded-xl border border-bronze-400/20 bg-vellum-100 p-3.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-ink-500">
                    Specialization Talent
                  </div>
                  <p className="mt-1 text-xs font-medium text-ink-900">
                    {immortal.best_talent || 'Class-matched Specialization'}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-bronze-400/25 bg-vellum-200/80 p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-bronze-700">
                  <Users className="h-3.5 w-3.5" /> Desired March Partners
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {(immortal.desired_partners || []).length > 0 ? (
                    immortal.desired_partners.map((pName) => {
                      const partner = allImmortals.find(
                        (i) => i.name.toLowerCase() === pName.toLowerCase()
                      );
                      return (
                        <button
                          key={pName}
                          onClick={() => handlePartnerClick(pName)}
                          className="inline-flex items-center gap-2 rounded-xl border border-bronze-400/30 bg-vellum-100 px-2.5 py-1.5 text-xs font-semibold text-ink-900 transition hover:border-bronze-500 hover:bg-vellum-300/60"
                        >
                          {partner?.portrait_path && (
                            <img
                              src={partner.portrait_path}
                              alt={pName}
                              className="h-5 w-5 rounded-md object-cover"
                            />
                          )}
                          <span>{pName}</span>
                        </button>
                      );
                    })
                  ) : (
                    <span className="text-xs text-ink-500">Flexible element synergy</span>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
