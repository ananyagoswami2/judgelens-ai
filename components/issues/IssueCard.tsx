'use client';

import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Cpu,
  Sparkles,
  Copy,
  Check,
  AlertOctagon,
  AlertTriangle,
  Info,
} from 'lucide-react';
import { AuditIssue } from '@/types/audit';
import { CATEGORY_LABELS } from '@/lib/categories';

export function IssueCard({ issue }: { issue: AuditIssue }) {
  const [expanded, setExpanded] = useState(issue.severity === 'critical');
  const [copied, setCopied] = useState(false);

  const severityStyles: Record<AuditIssue['severity'], string> = {
    critical: 'border-red-500/40 bg-red-500/10 text-red-300',
    high: 'border-orange-500/40 bg-orange-500/10 text-orange-300',
    medium: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
    low: 'border-indigo-500/40 bg-indigo-500/10 text-indigo-300',
  };

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(issue.recommendation);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-[#ffffff] overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        className="w-full text-left px-5 py-4 flex items-start justify-between gap-4 hover:bg-slate-900/50 transition-colors"
      >
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold uppercase ${severityStyles[issue.severity]}`}
            >
              {issue.severity === 'critical' ? (
                <AlertOctagon className="h-3 w-3" />
              ) : issue.severity === 'medium' || issue.severity === 'high' ? (
                <AlertTriangle className="h-3 w-3" />
              ) : (
                <Info className="h-3 w-3" />
              )}
              {issue.severity}
            </span>

            <span className="rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 text-[11px] text-slate-300">
              {CATEGORY_LABELS[issue.category] ?? issue.category}
            </span>

            {issue.source === 'deterministic' ? (
              <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] text-emerald-300">
                <Cpu className="h-3 w-3" />
                Deterministic • Verified
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-md border border-indigo-500/30 bg-indigo-500/10 px-2 py-0.5 text-[11px] text-indigo-300">
                <Sparkles className="h-3 w-3" />
                AI • {issue.verificationStatus === 'ai_inferred' ? 'AI-Inferred' : 'Unverified'}
              </span>
            )}
          </div>

          <h4 className="text-sm font-semibold text-stone-900">{issue.title}</h4>
        </div>

        <div className="text-slate-400 pt-1 shrink-0">
          {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </div>
      </button>

      {expanded && (
        <div className="px-5 pb-5 pt-2 border-t border-slate-800/80 space-y-3 text-xs">
          <div>
            <div className="font-semibold text-slate-400 uppercase tracking-wider text-[10px] mb-1">
              Evidence
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3 font-mono text-slate-200 whitespace-pre-wrap">
              {issue.evidence || 'No direct quote supplied.'}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <div className="font-semibold text-slate-400 uppercase tracking-wider text-[10px] mb-1">
                Explanation
              </div>
              <p className="text-slate-300 leading-relaxed">{issue.explanation}</p>
            </div>
            <div>
              <div className="font-semibold text-slate-400 uppercase tracking-wider text-[10px] mb-1">
                Potential Impact
              </div>
              <p className="text-slate-300 leading-relaxed">{issue.impact}</p>
            </div>
          </div>

          <div className="rounded-lg border border-indigo-500/25 bg-indigo-950/20 p-3 flex items-start justify-between gap-3">
            <div>
              <div className="font-semibold text-indigo-300 uppercase tracking-wider text-[10px] mb-1">
                Recommended Correction
              </div>
              <p className="text-slate-200 leading-relaxed">{issue.recommendation}</p>
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 px-2.5 py-1.5 text-[11px] text-slate-300 shrink-0"
            >
              {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
