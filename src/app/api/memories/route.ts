import { NextRequest, NextResponse } from 'next/server';
import {
  deleteAccountMemory,
  getAccountByNameOrId,
  listAccountMemories,
  updateAccountMemoryStatus,
  upsertAccountMemory,
} from '@/lib/db';
import { ensureSeeded } from '@/lib/seed';
import type { MemoryCategory, MemoryStatus } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  ensureSeeded();
  const accountParam = req.nextUrl.searchParams.get('account') || 'Oshawa';
  const statusParam = (req.nextUrl.searchParams.get('status') || 'all') as MemoryStatus | 'all';
  const account = getAccountByNameOrId(accountParam);
  if (!account) {
    return NextResponse.json({ error: 'Account not found' }, { status: 404 });
  }
  const memories = listAccountMemories(account.id, { status: statusParam, limit: 100 });
  return NextResponse.json({ account_id: account.id, account_name: account.name, memories });
}

export async function POST(req: NextRequest) {
  ensureSeeded();
  const body = await req.json();
  const accountParam = body.account || 'Oshawa';
  const account = getAccountByNameOrId(accountParam);
  if (!account) {
    return NextResponse.json({ error: 'Account not found' }, { status: 404 });
  }
  const summary = String(body.summary || '').trim();
  if (!summary) {
    return NextResponse.json({ error: 'summary is required' }, { status: 400 });
  }
  const saved = upsertAccountMemory(account.id, {
    memory_key: String(body.memory_key || summary),
    category: (body.category || 'goal') as MemoryCategory,
    summary,
    detail: typeof body.detail === 'string' ? body.detail : '',
    importance: typeof body.importance === 'number' ? body.importance : 7,
    status: (body.status || 'active') as MemoryStatus,
  });
  return NextResponse.json({ memory: saved });
}

export async function PATCH(req: NextRequest) {
  ensureSeeded();
  const body = await req.json();
  const accountParam = body.account || 'Oshawa';
  const account = getAccountByNameOrId(accountParam);
  if (!account) {
    return NextResponse.json({ error: 'Account not found' }, { status: 404 });
  }
  if (typeof body.id === 'number' && body.status) {
    const updated = updateAccountMemoryStatus(account.id, body.id, body.status as MemoryStatus);
    if (!updated) return NextResponse.json({ error: 'Memory not found' }, { status: 404 });
    return NextResponse.json({ memory: updated });
  }
  return NextResponse.json({ error: 'id and status are required' }, { status: 400 });
}

export async function DELETE(req: NextRequest) {
  ensureSeeded();
  const idParam = req.nextUrl.searchParams.get('id');
  if (!idParam || !/^\d+$/.test(idParam)) {
    return NextResponse.json({ error: 'Valid numeric id is required' }, { status: 400 });
  }
  const deleted = deleteAccountMemory(Number(idParam));
  return NextResponse.json({ deleted });
}
