import { NextRequest, NextResponse } from 'next/server';
import {
  addMarch,
  deleteMarch,
  deleteMarchPlan,
  getAccountFullState,
  pinMarchPlan,
  toggleMarchPlan,
  updateMarchDetails,
} from '@/lib/db';
import { ensureSeeded } from '@/lib/seed';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ name: string }> }
) {
  ensureSeeded();
  const { name } = await context.params;
  const accountName = decodeURIComponent(name);
  const body = await req.json();

  if (body.action === 'pin_plan') {
    if (!body.title || typeof body.title !== 'string') {
      return NextResponse.json({ error: 'Plan title is required' }, { status: 400 });
    }
    const plan = pinMarchPlan(accountName, {
      march_slot: typeof body.march_slot === 'number' ? body.march_slot : 1,
      title: body.title,
      detail: typeof body.detail === 'string' ? body.detail : '',
      source: 'user',
    });
    if (!plan) {
      return NextResponse.json({ error: 'Could not pin plan for account/march' }, { status: 404 });
    }
    const full = getAccountFullState(accountName);
    return NextResponse.json({ plan, ...full });
  }

  const march = addMarch(accountName, {
    name: typeof body.name === 'string' ? body.name : 'New March',
    element: typeof body.element === 'string' ? body.element : 'Water',
    dragon_name: typeof body.dragon_name === 'string' ? body.dragon_name : '',
    dragon_level: typeof body.dragon_level === 'number' ? body.dragon_level : 1,
    power: typeof body.power === 'number' ? body.power : 0,
    troop_capacity: typeof body.troop_capacity === 'number' ? body.troop_capacity : 0,
    purpose: typeof body.purpose === 'string' ? body.purpose : '',
  });
  if (!march) {
    return NextResponse.json({ error: 'Account not found' }, { status: 404 });
  }
  const full = getAccountFullState(accountName);
  return NextResponse.json({ march, ...full });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ name: string }> }
) {
  ensureSeeded();
  const { name } = await context.params;
  const accountName = decodeURIComponent(name);
  const body = await req.json();

  if (body.action === 'toggle_plan' && typeof body.plan_id === 'number') {
    const ok = toggleMarchPlan(body.plan_id, Boolean(body.completed));
    const full = getAccountFullState(accountName);
    return NextResponse.json({ ok, ...full });
  }

  if (typeof body.march_id !== 'number') {
    return NextResponse.json({ error: 'march_id is required' }, { status: 400 });
  }

  const ok = updateMarchDetails(body.march_id, {
    name: typeof body.name === 'string' ? body.name : undefined,
    element: typeof body.element === 'string' ? body.element : undefined,
    power: typeof body.power === 'number' ? body.power : undefined,
    troop_capacity: typeof body.troop_capacity === 'number' ? body.troop_capacity : undefined,
    dragon_name: typeof body.dragon_name === 'string' ? body.dragon_name : undefined,
    dragon_level: typeof body.dragon_level === 'number' ? body.dragon_level : undefined,
    dragon_skills: Array.isArray(body.dragon_skills) ? body.dragon_skills : undefined,
    purpose: typeof body.purpose === 'string' ? body.purpose : undefined,
  });

  const full = getAccountFullState(accountName);
  return NextResponse.json({ ok, ...full });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ name: string }> }
) {
  ensureSeeded();
  const { name } = await context.params;
  const accountName = decodeURIComponent(name);
  const marchIdParam = req.nextUrl.searchParams.get('march_id');
  const planIdParam = req.nextUrl.searchParams.get('plan_id');

  if (marchIdParam) {
    const ok = deleteMarch(Number(marchIdParam));
    const full = getAccountFullState(accountName);
    return NextResponse.json({ ok, ...full });
  }

  if (!planIdParam) {
    return NextResponse.json({ error: 'march_id or plan_id is required' }, { status: 400 });
  }
  const ok = deleteMarchPlan(Number(planIdParam));
  const full = getAccountFullState(accountName);
  return NextResponse.json({ ok, ...full });
}
