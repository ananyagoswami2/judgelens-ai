import { refreshPublication } from './publication';
import { z } from 'zod';
import { ReportSchema } from './report-schema';
import { ProblemInputSchema } from './ai/schemas';
import { AuditHistoryEntry, AuditReport, ProblemInput } from '@/types/audit';

const HISTORY_KEY = 'judgelens_audit_history_v1';
const DRAFT_KEY = 'judgelens_problem_draft_v1';
const MAX_HISTORY_ITEMS = 30;

export function loadAuditHistory(): AuditHistoryEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap(item => {
      if (typeof item?.title !== 'string' || !ProblemInputSchema.safeParse(item.problem).success) return [];
      // Older entries predate the four-state verdict. Reuse their original evidence.
      const candidate = {publicationStatus:'partially_verified', ...item.report};
      if (!ReportSchema.safeParse(candidate).success) return [];
      const report = refreshPublication(candidate);
      return [{...item, report, publicationReady:report.publicationReady}];
    });
  } catch {
    return [];
  }
}

export function saveAuditToHistory(problem: ProblemInput, report: AuditReport): AuditHistoryEntry[] {
  if (typeof window === 'undefined') return [];
  const entry: AuditHistoryEntry = {
    id: report.id,
    title: report.problemTitle,
    createdAt: report.createdAt,
    qualityScore: report.qualityScore,
    difficultyMin: report.difficulty.estimatedMin,
    difficultyMax: report.difficulty.estimatedMax,
    issueCount: report.stats.totalIssues,
    publicationReady: report.publicationReady,
    mode: report.mode,
    problem,
    report,
  };
  const existing = loadAuditHistory().filter((item) => item.id !== entry.id);
  const updated = [entry, ...existing].slice(0, MAX_HISTORY_ITEMS);
  try {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
  } catch {
    // Ignore quota errors gracefully
  }
  return updated;
}

export function deleteHistoryEntry(id: string): AuditHistoryEntry[] {
  if (typeof window === 'undefined') return [];
  const updated = loadAuditHistory().filter((item) => item.id !== id);
  try {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
  } catch {
    // Ignore
  }
  return updated;
}

export function clearAuditHistory(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(HISTORY_KEY);
  } catch {
    // Ignore
  }
}

export function saveDraftProblem(problem: ProblemInput): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify(problem));
  } catch {
    // Ignore
  }
}

export function loadDraftProblem(): ProblemInput | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const draft = JSON.parse(raw);
    return ProblemInputSchema.extend({title:z.string(), statement:z.string()}).safeParse(draft).data ?? null;
  } catch {
    return null;
  }
}

export function clearDraftProblem(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(DRAFT_KEY);
  } catch {
    // Ignore
  }
}
