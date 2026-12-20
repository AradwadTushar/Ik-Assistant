import { NextRequest, NextResponse } from 'next/server';
import { getServerClock, listServerClocks, upsertServerClock } from '@/lib/db';
import { parseServerAgeInput } from '@/lib/events-schedule';
import { ensureSeeded } from '@/lib/seed';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  ensureSeeded();
  const serverParam = req.nextUrl.searchParams.get('server');
  if (serverParam && /^\d+$/.test(serverParam)) {
    const clock = getServerClock(Number(serverParam));
    return NextResponse.json({ server: clock });
  }
  return NextResponse.json({ servers: listServerClocks() });
}

export async function POST(req: NextRequest) {
  ensureSeeded();
  const body = await req.json();
  const serverNumber = Number(body.server_number);
  if (!Number.isFinite(serverNumber) || serverNumber <= 0) {
    return NextResponse.json({ error: 'Valid positive server_number is required' }, { status: 400 });
  }

  let ageSeconds: number | null = null;
  if (typeof body.server_age_text === 'string') {
    ageSeconds = parseServerAgeInput(body.server_age_text);
  } else if (typeof body.server_age_seconds === 'number') {
    ageSeconds = body.server_age_seconds;
  }

  if (ageSeconds === null || ageSeconds < 0) {
    return NextResponse.json(
      { error: 'Invalid server age format. Use DD HH:MM:SS (e.g. "48D 18:47:32").' },
      { status: 400 }
    );
  }

  const saved = upsertServerClock({
    server_number: serverNumber,
    server_age_seconds: ageSeconds,
    anchor_utc: new Date().toISOString(),
    season_label: typeof body.season_label === 'string' ? body.season_label : undefined,
    notes: typeof body.notes === 'string' ? body.notes : undefined,
  });

  return NextResponse.json({ server: saved });
}
