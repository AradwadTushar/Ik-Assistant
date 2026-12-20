import { NextRequest, NextResponse } from 'next/server';
import {
  createChatSession,
  deleteChatSession,
  getAccountByNameOrId,
  getOrCreateLatestSession,
  listChatSessions,
  renameChatSession,
} from '@/lib/db';
import { ensureSeeded } from '@/lib/seed';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  ensureSeeded();
  const accountParam = req.nextUrl.searchParams.get('account') || 'Oshawa';
  const account = getAccountByNameOrId(accountParam);
  if (!account) {
    return NextResponse.json({ error: 'Account not found' }, { status: 404 });
  }
  getOrCreateLatestSession(account.id);
  const sessions = listChatSessions(account.id, 50);
  return NextResponse.json({ account_id: account.id, sessions });
}

export async function POST(req: NextRequest) {
  ensureSeeded();
  const body = await req.json();
  const accountParam = body.account || 'Oshawa';
  const account = getAccountByNameOrId(accountParam);
  if (!account) {
    return NextResponse.json({ error: 'Account not found' }, { status: 404 });
  }
  const title = typeof body.title === 'string' && body.title.trim() ? body.title.trim() : 'New Strategy Chat';
  const session = createChatSession(account.id, title);
  return NextResponse.json({ session }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  ensureSeeded();
  const body = await req.json();
  const sessionId = Number(body.id);
  const title = String(body.title || '').trim();
  if (!Number.isFinite(sessionId) || !title) {
    return NextResponse.json({ error: 'id and title are required' }, { status: 400 });
  }
  const ok = renameChatSession(sessionId, title);
  return NextResponse.json({ ok });
}

export async function DELETE(req: NextRequest) {
  ensureSeeded();
  const idParam = req.nextUrl.searchParams.get('id');
  if (!idParam || !/^\d+$/.test(idParam)) {
    return NextResponse.json({ error: 'Valid numeric id is required' }, { status: 400 });
  }
  const deleted = deleteChatSession(Number(idParam));
  return NextResponse.json({ deleted });
}
