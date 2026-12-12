import { NextRequest, NextResponse } from 'next/server';
import { AuditRequestSchema } from '@/lib/ai/schemas';
import { performFullAudit } from '@/lib/audit-service';

export const maxDuration = 60;
const MAX_BODY_BYTES = 512 * 1024; // 512 KB limit
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 20;

const requestLog = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  if (requestLog.size >= 4096) {
    for (const [key, entries] of requestLog) if (now - entries[entries.length-1] >= RATE_LIMIT_WINDOW_MS) requestLog.delete(key);
    if (requestLog.size >= 4096 && !requestLog.has(ip)) return true;
  }
  const timestamps = (requestLog.get(ip) ?? []).filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
  if (timestamps.length >= RATE_LIMIT_MAX_REQUESTS) {
    requestLog.set(ip, timestamps);
    return true;
  }
  timestamps.push(now);
  requestLog.set(ip, timestamps);
  return false;
}

export async function POST(req: NextRequest) {
  try {
    const ip =
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      req.headers.get('x-real-ip') ||
      'unknown';

    if (isRateLimited(ip)) {
      return NextResponse.json(
        { error: 'Rate limit exceeded. Please wait a minute before running another audit.' },
        { status: 429 }
      );
    }

    const contentLength = Number(req.headers.get('content-length') || 0);
    if (contentLength > MAX_BODY_BYTES) {
      return NextResponse.json(
        { error: 'Request payload too large (max 512 KB).' },
        { status: 413 }
      );
    }

    const reader = req.body?.getReader();
    let size = 0;
    const chunks: Uint8Array[] = [];
    while (reader) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.length;
      if (size > MAX_BODY_BYTES) {
        await reader.cancel();
        return NextResponse.json({error: "Request exceeds 512 KiB."}, {status:413});
      }
      chunks.push(chunk.value);
    }
    const rawBody = Buffer.concat(chunks).toString("utf8");
    let jsonBody: unknown;
    try {
      jsonBody = JSON.parse(rawBody);
    } catch {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
    }

    const parsed = AuditRequestSchema.safeParse(jsonBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: 'Validation failed',
          details: parsed.error.issues.map((i) => ({
            path: i.path.join('.'),
            message: i.message,
          })),
        },
        { status: 400 }
      );
    }

    const report = await performFullAudit(parsed.data.problem, {
      forceDemoFallback: parsed.data.forceDemoFallback,
    });

    return NextResponse.json(report, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: 'Internal server error while executing audit.' },
      { status: 500 }
    );
  }
}
