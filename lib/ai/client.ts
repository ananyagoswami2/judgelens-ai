import { AIResponsePayload, AIResponseSchema } from './schemas';
import { buildAuditPrompt, SYSTEM_INSTRUCTION } from './prompts';
import { DeterministicAuditBundle, ProblemInput } from '@/types/audit';

export type AIClientResult =
  | { ok: true; data: AIResponsePayload; model: string }
  | {
      ok: false;
      reason: 'missing_api_key' | 'timeout' | 'invalid_response' | 'api_error';
      error: string;
    };

const DEFAULT_TIMEOUT_MS = 25000;

export function getGeminiConfig(): { apiKey: string | undefined; model: string } {
  return {
    apiKey: process.env.GEMINI_API_KEY?.trim() || undefined,
    model: process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite',
  };
}

function stripMarkdownFences(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('```')) {
    return trimmed.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  }
  return trimmed;
}

async function callGeminiOnce(
  apiKey: string,
  model: string,
  prompt: string,
  timeoutMs: number
): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model.replace(/^models\//, '')) + ':generateContent',
      {
        method: 'POST', cache: 'no-store', redirect: 'error',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json' }
        })
      }
    );
    if (!response.ok) {
      const body = await response.text();
      const reason = /API_KEY_INVALID|API key not valid|API key expired/i.test(body) ? 'API_KEY_INVALID'
        : /SERVICE_DISABLED|has not been used in project/i.test(body) ? 'SERVICE_DISABLED'
        : /API_KEY_\w+_BLOCKED/i.test(body) ? 'KEY_RESTRICTED'
        : /reported as leaked/i.test(body) ? 'KEY_REVOKED'
        : /limit: 0\b/i.test(body) ? 'ZERO_QUOTA'
        : /billing.*required/i.test(body) ? 'BILLING_REQUIRED'
        : 'PROVIDER_ERROR';
      throw Object.assign(new Error(reason), { status: response.status });
    }
    const payload = await response.json();
    const candidate = payload?.candidates?.[0];
    if (payload?.promptFeedback?.blockReason || candidate?.finishReason === 'SAFETY') throw new Error('BLOCKED');
    const text = candidate?.content?.parts
      ?.filter((part: {thought?: boolean}) => !part.thought)
      .map((part: {text?: string}) => part.text ?? '').join('');
    if (!text) throw new Error('EMPTY_RESPONSE');
    return text;
  } catch (error) {
    if (controller.signal.aborted) throw new Error('AI_TIMEOUT');
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Runs semantic CP audit using Google Gemini API with strict Zod validation
 * and one bounded retry for recoverable failures.
 */
export async function runGeminiAudit(
  problem: ProblemInput,
  deterministic: DeterministicAuditBundle,
  options?: { timeoutMs?: number }
): Promise<AIClientResult> {
  const { apiKey, model } = getGeminiConfig();
  if (!apiKey) {
    return {
      ok: false,
      reason: 'missing_api_key',
      error: 'GEMINI_API_KEY is not configured on the server.',
    };
  }

  const timeoutMs = options?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const prompt = buildAuditPrompt(problem, deterministic);
  const maxAttempts = 2; // 1 initial + 1 bounded retry

  let lastReason: 'timeout' | 'invalid_response' | 'api_error' = 'api_error';
  let lastError = 'Unknown AI error';

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const rawText = await callGeminiOnce(apiKey, model, prompt, timeoutMs);
      const cleaned = stripMarkdownFences(rawText);
      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(cleaned);
      } catch {
        lastReason = 'invalid_response';
        lastError = 'Gemini returned malformed JSON.';
        continue; // Retry once on malformed JSON
      }

      const validated = AIResponseSchema.safeParse(parsedJson);
      if (!validated.success) {
        lastReason = 'invalid_response';
        lastError = "Invalid report structure.";
        continue; // Retry once on schema mismatch
      }

      return { ok: true, data: validated.data, model };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('AI_TIMEOUT')) {
        lastReason = 'timeout';
        lastError = "Gemini timed out.";
        // Do not retry on timeout to stay within API route latency budget
        break;
      }
      lastReason = 'api_error';
      const status = err instanceof Error && 'status' in err ? err.status : undefined;
      const notices = new Map([
        ['SERVICE_DISABLED', 'Enable the Generative Language API for the Google project.'],
        ['KEY_RESTRICTED', 'Key restrictions prevent server access to Gemini.'],
        ['KEY_REVOKED', 'Google disabled a leaked key. Replace it in production.'],
        ['ZERO_QUOTA', 'Gemini reports zero quota for this model. Check project limits.'],
        ['BILLING_REQUIRED', 'Google requires billing for this project or model.'],
        ['BLOCKED', 'Gemini blocked the request.'],
      ]);
      if (notices.has(msg)) {
        lastError = notices.get(msg)!;
        break;
      }
      if (msg === 'API_KEY_INVALID') {
        lastError = 'Gemini rejected the configured API key.';
        break;
      }
      if (status === 429 || status === 403 || status === 401 || status === 400 || status === 404) {
        lastError = status === 429 ? 'Gemini quota or rate limit reached (429).' :
          status === 404 ? 'Gemini model unavailable (404).' :
          status === 400 ? 'Gemini rejected the request (400).' :
          'Gemini access denied. Check key and project permissions.';
        break;
      }
      lastError = typeof status === "number" ? "Gemini returned HTTP " + status : msg === "EMPTY_RESPONSE" ? "Gemini returned no content." : "Could not reach Gemini.";
      // Retry once for transient API/rate-limit errors
    }
  }

  return {
    ok: false,
    reason: lastReason,
    error: lastError,
  };
}
