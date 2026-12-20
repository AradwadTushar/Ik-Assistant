import {
  archiveStaleMemories,
  getUncompactedMessagesForSummary,
  saveConversationSummary,
  setMemoryEmbedding,
  upsertAccountMemory,
} from './db';
import type { MemoryCategory } from './types';

export async function embedText(text: string, apiKey?: string): Promise<number[] | null> {
  if (!apiKey || !text.trim()) return null;
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: { parts: [{ text: text.slice(0, 1200) }] },
        }),
        signal: AbortSignal.timeout(1500),
      }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as { embedding?: { values?: number[] } };
    const values = json?.embedding?.values;
    return Array.isArray(values) && values.length > 0 ? values : null;
  } catch {
    return null;
  }
}

export async function backfillMemoryEmbedding(
  memoryId: number,
  text: string,
  apiKey?: string
): Promise<void> {
  const vec = await embedText(text, apiKey);
  if (vec) setMemoryEmbedding(memoryId, vec);
}

/**
 * Periodically folds older uncompacted chat_messages (> keepRecentCount back)
 * into a compressed episodic summary in conversation_summaries and extracts
 * any durable user goals, inventory milestones, or corrections into account_memories.
 */
export async function maybeCompactAccountHistory(
  accountId: number,
  accountName: string,
  apiKey?: string
): Promise<{ compactedCount: number; memoriesExtracted: number }> {
  const older = getUncompactedMessagesForSummary(accountId, 6);
  if (older.length === 0) {
    return { compactedCount: 0, memoriesExtracted: 0 };
  }

  const startId = older[0].id;
  const endId = older[older.length - 1].id;
  const transcript = older
    .map((m) => `[${m.role.toUpperCase()}]: ${m.content.slice(0, 500)}`)
    .join('\n');

  let summaryText = `Rolled up ${older.length} earlier conversation turns for ${accountName}.`;
  let decisions: string[] = [];
  let memoriesExtracted = 0;

  if (apiKey) {
    try {
      const prompt = `Compress this Infinity Kingdom coaching conversation slice for account "${accountName}" into crisp JSON:
{
  "summary": "2-4 sentence summary preserving decisions, target marches/heroes, event coins, and unresolved blockers",
  "decisions": ["short bullet decision 1", "short bullet decision 2"],
  "durable_memories": [
    {
      "memory_key": "snake_case_key",
      "category": "goal|constraint|inventory|decision|correction|preference",
      "summary": "concise factual statement under 150 chars",
      "detail": "optional key detail",
      "importance": 7
    }
  ]
}
Return ONLY valid JSON. Only extract facts explicitly confirmed by the user or verified tool checks.

CONVERSATION:
${transcript}`;

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.1, responseMimeType: 'application/json' },
          }),
          signal: AbortSignal.timeout(8000),
        }
      );
      if (res.ok) {
        const json = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text;
        if (rawText) {
          const parsed = JSON.parse(rawText) as {
            summary?: string;
            decisions?: string[];
            durable_memories?: Array<{
              memory_key?: string;
              category?: MemoryCategory;
              summary?: string;
              detail?: string;
              importance?: number;
            }>;
          };
          if (parsed.summary) summaryText = parsed.summary;
          if (Array.isArray(parsed.decisions)) decisions = parsed.decisions.map(String).slice(0, 6);
          if (Array.isArray(parsed.durable_memories)) {
            for (const dm of parsed.durable_memories.slice(0, 5)) {
              if (!dm.summary) continue;
              const vec = await embedText(`${dm.category}: ${dm.summary} ${dm.detail || ''}`, apiKey);
              const saved = upsertAccountMemory(accountId, {
                memory_key: dm.memory_key || dm.summary,
                category: dm.category || 'goal',
                summary: dm.summary,
                detail: dm.detail || '',
                importance: typeof dm.importance === 'number' ? dm.importance : 7,
                source: 'model',
                embedding: vec,
              });
              if (saved) memoriesExtracted++;
            }
          }
        }
      }
    } catch {
      // Fall back cleanly to deterministic summary below if offline/timed out
    }
  }

  saveConversationSummary(accountId, startId, endId, summaryText, decisions);
  archiveStaleMemories(accountId, 120);
  return { compactedCount: older.length, memoriesExtracted };
}
