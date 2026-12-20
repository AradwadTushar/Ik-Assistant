import { NextRequest, NextResponse } from 'next/server';
import {
  addChatMessage,
  clearChatHistory,
  createChatSession,
  deleteChatSession,
  getAccountByNameOrId,
  getAccountFullState,
  getChatHistory,
  getOrCreateLatestSession,
  getRecentAudits,
  listAccountMemories,
  listChatSessions,
  listStrategyPlans,
  renameChatSession,
  searchImmortals,
} from '@/lib/db';
import { askAssistant } from '@/lib/gemini';
import { maybeCompactAccountHistory } from '@/lib/memory';
import { ensureSeeded } from '@/lib/seed';
import type { ChatStreamEvent } from '@/lib/types';

export const dynamic = 'force-dynamic';

function parseIncomingImage(body: Record<string, unknown>): {
  imageDataUrl: string | null;
  imageBase64?: string;
  imageMimeType?: string;
} {
  const candidate =
    typeof body.imageDataUrl === 'string' && body.imageDataUrl.trim()
      ? body.imageDataUrl.trim()
      : typeof body.imageBase64 === 'string' && body.imageBase64.trim()
      ? body.imageBase64.trim()
      : '';

  if (!candidate) return { imageDataUrl: null };

  const dataUrlMatch = candidate.match(/^data:([^;]+);base64,(.+)$/s);
  if (dataUrlMatch) {
    return {
      imageDataUrl: candidate,
      imageMimeType: dataUrlMatch[1],
      imageBase64: dataUrlMatch[2],
    };
  }

  const mime = typeof body.imageMimeType === 'string' && body.imageMimeType ? body.imageMimeType : 'image/png';
  return {
    imageDataUrl: `data:${mime};base64,${candidate}`,
    imageMimeType: mime,
    imageBase64: candidate,
  };
}

export async function GET(req: NextRequest) {
  ensureSeeded();
  const accountParam = req.nextUrl.searchParams.get('account') || 'Oshawa';
  const sessionParam = req.nextUrl.searchParams.get('session_id');
  const account = getAccountByNameOrId(accountParam);
  if (!account) {
    return NextResponse.json({ error: 'Account not found' }, { status: 404 });
  }
  const latest = getOrCreateLatestSession(account.id);
  const activeSessionId =
    sessionParam && /^\d+$/.test(sessionParam) ? Number(sessionParam) : latest.id;
  const messages = getChatHistory(account.id, 80, activeSessionId);
  const sessions = listChatSessions(account.id, 50);
  const memories = listAccountMemories(account.id, { status: 'active', limit: 40 });
  const plans = listStrategyPlans(account.id, 'all');

  return NextResponse.json({
    account_id: account.id,
    account_name: account.name,
    active_session_id: activeSessionId,
    sessions,
    messages,
    memories,
    plans,
  });
}

export async function POST(req: NextRequest) {
  ensureSeeded();
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const accountParam = (body.account as string | number) || 'Oshawa';
    const userMessage = String(body.message || '').trim();
    const { imageDataUrl, imageBase64, imageMimeType } = parseIncomingImage(body);
    const wantsStream = req.nextUrl.searchParams.get('stream') === '1' || body.stream === true;

    if (!userMessage && !imageDataUrl) {
      return NextResponse.json({ error: 'Message or screenshot is required' }, { status: 400 });
    }

    const account = getAccountByNameOrId(accountParam);
    if (!account) {
      return NextResponse.json({ error: 'Account not found' }, { status: 404 });
    }

    let sessionId =
      typeof body.session_id === 'number' && Number.isFinite(body.session_id)
        ? body.session_id
        : getOrCreateLatestSession(account.id).id;

    // Auto-title fresh/generic session from the first meaningful user prompt
    const sessionsBefore = listChatSessions(account.id, 50);
    let targetSession = sessionsBefore.find((s) => s.id === sessionId);
    if (!targetSession) {
      targetSession = createChatSession(account.id, 'New Strategy Chat');
      sessionId = targetSession.id;
    }

    const effectivePrompt =
      userMessage ||
      'Analyze this Infinity Kingdom screenshot for the active account. Extract exact Immortals, stars, levels, ToK skills, currencies, or (i) info tooltip rules, compare against my saved state, and update or propose changes.';

    const existingMsgs = getChatHistory(account.id, 2, sessionId);
    if (
      existingMsgs.length === 0 &&
      (targetSession.title === 'New Strategy Chat' || targetSession.title === 'Strategy Session')
    ) {
      const autoTitle = effectivePrompt.replace(/\s+/g, ' ').slice(0, 44).trim();
      if (autoTitle) renameChatSession(sessionId, autoTitle);
    }

    const temperature = typeof body.temperature === 'number' ? body.temperature : undefined;

    const buildFinalPayload = async (onProgress?: (ev: ChatStreamEvent) => void) => {
      const result = await askAssistant({
        accountNameOrId: account.id,
        userMessage: effectivePrompt,
        sessionId,
        imageBase64,
        imageMimeType,
        temperature,
        onProgress,
      });

      const savedUserMsg = addChatMessage(
        account.id,
        'user',
        effectivePrompt,
        imageDataUrl,
        null,
        sessionId
      );
      const savedAssistantMsg = addChatMessage(
        account.id,
        'assistant',
        result.reply,
        null,
        result.toolActions,
        sessionId
      );

      void maybeCompactAccountHistory(account.id, account.name, process.env.GEMINI_API_KEY);

      const mentionedCards = result.mentionedImmortals
        .map((n) => searchImmortals(n)[0])
        .filter(Boolean);

      const fullState = getAccountFullState(account.id);
      const audits = getRecentAudits(account.id, 10);
      const memories = listAccountMemories(account.id, { status: 'active', limit: 40 });
      const sessions = listChatSessions(account.id, 50);
      const plans = listStrategyPlans(account.id, 'all');

      return {
        session_id: sessionId,
        sessions,
        userMessage: savedUserMsg,
        assistantMessage: savedAssistantMsg,
        toolActions: result.toolActions,
        mutatedAccount: result.mutatedAccount,
        mentionedCards,
        savedPlans: result.savedPlans,
        plans,
        accountState: fullState,
        audits,
        memories,
      };
    };

    if (!wantsStream) {
      const payload = await buildFinalPayload();
      return NextResponse.json(payload);
    }

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const push = (ev: ChatStreamEvent) => {
          controller.enqueue(encoder.encode(`${JSON.stringify(ev)}\n`));
        };
        try {
          const payload = await buildFinalPayload(push);
          push({ type: 'final', payload });
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Unexpected server error';
          push({ type: 'error', label: msg });
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'application/x-ndjson; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  ensureSeeded();
  const accountParam = req.nextUrl.searchParams.get('account') || 'Oshawa';
  const sessionParam = req.nextUrl.searchParams.get('session_id');
  const account = getAccountByNameOrId(accountParam);
  if (!account) {
    return NextResponse.json({ error: 'Account not found' }, { status: 404 });
  }
  if (sessionParam && /^\d+$/.test(sessionParam)) {
    deleteChatSession(Number(sessionParam));
  } else {
    clearChatHistory(account.id);
  }
  const latest = getOrCreateLatestSession(account.id);
  const sessions = listChatSessions(account.id, 50);
  return NextResponse.json({ cleared: true, active_session_id: latest.id, sessions });
}
