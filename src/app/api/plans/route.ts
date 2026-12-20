import { NextRequest, NextResponse } from 'next/server';
import {
  deleteStrategyPlan,
  getAccountByNameOrId,
  listStrategyPlans,
  toggleStrategyPlanStage,
  updateStrategyPlanStatus,
  upsertStrategyPlan,
} from '@/lib/db';
import { ensureSeeded } from '@/lib/seed';
import type { PlanStatus, PlanType } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  ensureSeeded();
  const accountParam = req.nextUrl.searchParams.get('account') || 'Oshawa';
  const statusParam = (req.nextUrl.searchParams.get('status') || 'all') as PlanStatus | 'all';
  const account = getAccountByNameOrId(accountParam);
  if (!account) {
    return NextResponse.json({ error: 'Account not found' }, { status: 404 });
  }
  const plans = listStrategyPlans(account.id, statusParam);
  return NextResponse.json({ account_id: account.id, plans });
}

export async function POST(req: NextRequest) {
  ensureSeeded();
  const body = await req.json();
  const accountParam = body.account || 'Oshawa';
  const account = getAccountByNameOrId(accountParam);
  if (!account) {
    return NextResponse.json({ error: 'Account not found' }, { status: 404 });
  }
  const title = String(body.title || '').trim();
  if (!title) {
    return NextResponse.json({ error: 'title is required' }, { status: 400 });
  }
  const plan = upsertStrategyPlan(account.id, {
    id: typeof body.id === 'number' ? body.id : undefined,
    plan_type: (body.plan_type || 'event') as PlanType,
    title,
    event_name: typeof body.event_name === 'string' ? body.event_name : '',
    target_date: typeof body.target_date === 'string' ? body.target_date : '',
    summary: typeof body.summary === 'string' ? body.summary : '',
    resources: Array.isArray(body.resources) ? body.resources : [],
    stages: Array.isArray(body.stages) ? body.stages : [],
    status: (body.status || 'active') as PlanStatus,
  });
  return NextResponse.json({ plan });
}

export async function PATCH(req: NextRequest) {
  ensureSeeded();
  const body = await req.json();
  const planId = Number(body.id);
  if (!Number.isFinite(planId)) {
    return NextResponse.json({ error: 'Valid numeric plan id is required' }, { status: 400 });
  }
  if (typeof body.stage_id === 'string' && typeof body.completed === 'boolean') {
    const plan = toggleStrategyPlanStage(planId, body.stage_id, body.completed);
    if (!plan) return NextResponse.json({ error: 'Plan not found' }, { status: 404 });
    return NextResponse.json({ plan });
  }
  if (typeof body.status === 'string') {
    const plan = updateStrategyPlanStatus(planId, body.status as PlanStatus);
    if (!plan) return NextResponse.json({ error: 'Plan not found' }, { status: 404 });
    return NextResponse.json({ plan });
  }
  return NextResponse.json({ error: 'Provide stage_id+completed or status' }, { status: 400 });
}

export async function DELETE(req: NextRequest) {
  ensureSeeded();
  const idParam = req.nextUrl.searchParams.get('id');
  if (!idParam || !/^\d+$/.test(idParam)) {
    return NextResponse.json({ error: 'Valid numeric id is required' }, { status: 400 });
  }
  const deleted = deleteStrategyPlan(Number(idParam));
  return NextResponse.json({ deleted });
}
