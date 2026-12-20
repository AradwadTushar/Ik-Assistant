import { NextRequest, NextResponse } from 'next/server';
import { listCurrencies, upsertCurrencyRule } from '@/lib/db';
import { ensureSeeded } from '@/lib/seed';
import type { CarryoverStatus } from '@/lib/types';

export async function GET() {
  ensureSeeded();
  const currencies = listCurrencies();
  return NextResponse.json({ currencies });
}

export async function POST(req: NextRequest) {
  ensureSeeded();
  const body = await req.json();
  if (!body.currency_name || !body.event_name || !body.carryover_status) {
    return NextResponse.json(
      { error: 'currency_name, event_name, and carryover_status are required' },
      { status: 400 }
    );
  }
  const saved = upsertCurrencyRule({
    currency_name: String(body.currency_name),
    event_name: String(body.event_name),
    carryover_status: body.carryover_status as CarryoverStatus,
    f2p_cap_notes: body.f2p_cap_notes || '',
    strategy_notes: body.strategy_notes || '',
    source_url: body.source_url || 'User verified in-game (i) tooltip',
    verified_by_user: true,
  });
  return NextResponse.json({ currency: saved, currencies: listCurrencies() });
}
