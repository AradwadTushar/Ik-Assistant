import { NextRequest, NextResponse } from 'next/server';
import {
  confirmAllHistoryForAccount,
  confirmSingleItem,
  createAccount,
  deleteAccount,
  getAccountFullState,
  getAllAccounts,
  getRecentAudits,
  updateAccountFields,
} from '@/lib/db';
import { ensureSeeded } from '@/lib/seed';

export async function GET(req: NextRequest) {
  ensureSeeded();
  const accountParam = req.nextUrl.searchParams.get('account');
  if (accountParam) {
    const full = getAccountFullState(accountParam);
    if (!full) {
      return NextResponse.json({ error: 'Account not found' }, { status: 404 });
    }
    const audits = getRecentAudits(full.account.id, 15);
    return NextResponse.json({ ...full, audits });
  }

  const accounts = getAllAccounts().map((a) => {
    const full = getAccountFullState(a.id)!;
    return {
      ...full,
      audits: getRecentAudits(a.id, 8),
    };
  });
  return NextResponse.json({ accounts });
}

export async function POST(req: NextRequest) {
  ensureSeeded();
  const body = await req.json();
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const serverNumber = Number(body.server_number);
  const role = typeof body.role === 'string' && body.role.trim() ? body.role.trim() : 'Alt Account';

  if (!name) {
    return NextResponse.json({ error: 'Account name is required' }, { status: 400 });
  }
  if (!Number.isFinite(serverNumber) || serverNumber <= 0) {
    return NextResponse.json({ error: 'Valid server number is required' }, { status: 400 });
  }

  try {
    const created = createAccount({
      name,
      server_number: serverNumber,
      role,
      linked_to: typeof body.linked_to === 'string' ? body.linked_to : null,
      alliance_name: typeof body.alliance_name === 'string' ? body.alliance_name : null,
      notes: typeof body.notes === 'string' ? body.notes : '',
      castle_level: typeof body.castle_level === 'number' ? body.castle_level : 1,
    });
    const full = getAccountFullState(created.id);
    return NextResponse.json({ ...full, audits: getRecentAudits(created.id, 8) }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to create account' },
      { status: 409 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  ensureSeeded();
  const body = await req.json();

  if (body.action === 'confirm_all' && body.account) {
    const count = confirmAllHistoryForAccount(body.account);
    const full = getAccountFullState(body.account);
    return NextResponse.json({ confirmed_count: count, ...full });
  }

  if (body.action === 'confirm_item' && body.itemType && typeof body.itemId === 'number') {
    const ok = confirmSingleItem(body.itemType, body.itemId);
    const full = body.account ? getAccountFullState(body.account) : null;
    return NextResponse.json({ ok, ...(full || {}) });
  }

  if (!body.account) {
    return NextResponse.json({ error: 'Missing account identifier' }, { status: 400 });
  }

  const updated = updateAccountFields(body.account, body.updates || {}, body.reason || 'Updated from Chronicle UI');
  if (!updated) {
    return NextResponse.json({ error: 'Account not found' }, { status: 404 });
  }
  const full = getAccountFullState(updated.id);
  return NextResponse.json(full);
}

export async function DELETE(req: NextRequest) {
  ensureSeeded();
  const accountParam = req.nextUrl.searchParams.get('account');
  if (!accountParam) {
    return NextResponse.json({ error: 'Missing account query parameter' }, { status: 400 });
  }
  const ok = deleteAccount(accountParam);
  if (!ok) {
    return NextResponse.json({ error: 'Cannot delete the last remaining account or account not found' }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
