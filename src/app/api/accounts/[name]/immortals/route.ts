import { NextRequest, NextResponse } from 'next/server';
import {
  deleteMarchImmortal,
  getAccountFullState,
  updateMarchImmortalState,
  upsertMarchImmortal,
} from '@/lib/db';
import { ensureSeeded } from '@/lib/seed';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ name: string }> }
) {
  ensureSeeded();
  const { name } = await context.params;
  const accountName = decodeURIComponent(name);
  const body = await req.json();

  if (!body.immortal_name) {
    return NextResponse.json({ error: 'immortal_name is required' }, { status: 400 });
  }

  if (body.upsert && typeof body.march_slot === 'number' && typeof body.position === 'string') {
    const res = upsertMarchImmortal(accountName, {
      march_slot: body.march_slot,
      position: body.position,
      immortal_name: body.immortal_name,
      stars: typeof body.stars === 'number' ? body.stars : 0,
      level: typeof body.level === 'number' ? body.level : 1,
      affinity_level: typeof body.affinity_level === 'number' ? body.affinity_level : 0,
      radiance_level: typeof body.radiance_level === 'number' ? body.radiance_level : 0,
      immortal_class: typeof body.immortal_class === 'string' ? body.immortal_class : '',
      equipment_summary: typeof body.equipment_summary === 'string' ? body.equipment_summary : '',
      equipment_resonance: typeof body.equipment_resonance === 'string' ? body.equipment_resonance : '',
      boost_tier: typeof body.boost_tier === 'string' ? body.boost_tier : 'Blue',
      specialization: typeof body.specialization === 'string' ? body.specialization : '',
      artifact_name: typeof body.artifact_name === 'string' ? body.artifact_name : '',
      artifact_tier: typeof body.artifact_tier === 'string' ? body.artifact_tier : '',
      tok_skills: Array.isArray(body.tok_skills) ? body.tok_skills : [],
    });
    const full = getAccountFullState(accountName);
    return NextResponse.json({ ...res, ...full });
  }

  const res = updateMarchImmortalState(
    accountName,
    body.immortal_name,
    {
      stars: typeof body.stars === 'number' ? body.stars : undefined,
      level: typeof body.level === 'number' ? body.level : undefined,
      affinity_level: typeof body.affinity_level === 'number' ? body.affinity_level : undefined,
      radiance_level: typeof body.radiance_level === 'number' ? body.radiance_level : undefined,
      immortal_class: typeof body.immortal_class === 'string' ? body.immortal_class : undefined,
      equipment_summary: typeof body.equipment_summary === 'string' ? body.equipment_summary : undefined,
      equipment_resonance: typeof body.equipment_resonance === 'string' ? body.equipment_resonance : undefined,
      boost_tier: typeof body.boost_tier === 'string' ? body.boost_tier : undefined,
      specialization: typeof body.specialization === 'string' ? body.specialization : undefined,
      artifact_name: typeof body.artifact_name === 'string' ? body.artifact_name : undefined,
      artifact_tier: typeof body.artifact_tier === 'string' ? body.artifact_tier : undefined,
      tok_skills: Array.isArray(body.tok_skills) ? body.tok_skills : undefined,
      confirmed_state: body.confirmed_state || 'confirmed',
      march_slot: typeof body.march_slot === 'number' ? body.march_slot : undefined,
    },
    body.reason || 'Updated via March Editor'
  );

  const full = getAccountFullState(accountName);
  return NextResponse.json({ ...res, ...full });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ name: string }> }
) {
  ensureSeeded();
  const { name } = await context.params;
  const accountName = decodeURIComponent(name);
  const marchSlotParam = req.nextUrl.searchParams.get('march_slot');
  const position = req.nextUrl.searchParams.get('position');

  if (!marchSlotParam || !position) {
    return NextResponse.json({ error: 'march_slot and position are required' }, { status: 400 });
  }
  const res = deleteMarchImmortal(accountName, Number(marchSlotParam), position);
  const full = getAccountFullState(accountName);
  return NextResponse.json({ ...res, ...full });
}
