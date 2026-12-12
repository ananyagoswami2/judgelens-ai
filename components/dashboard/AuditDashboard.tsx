'use client';

import { PublicationBadge } from '@/components/shared/PublicationBadge';
import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Cpu,
  Sparkles,
  Download,
  Printer,
  Copy,
  Check,
  RefreshCw,
  ArrowRightLeft,
  Wrench,
  Filter,
} from 'lucide-react';
import {
  AuditCategory,
  AuditReport,
  IssueSeverity,
  ProblemInput,
  SuggestedCorrection,
  VerificationStatus,
} from '@/types/audit';
import { AuditCharts, CircularScore, DifficultyRangeBar } from '@/components/charts/AuditCharts';
import { IssueCard } from '@/components/issues/IssueCard';
import { CATEGORY_LABELS } from '@/lib/categories';
import { buildMarkdownReport, downloadFile } from '@/lib/export';
import { useToast } from '@/components/shared/ToastProvider';

interface AuditDashboardProps {
  originalProblem: ProblemInput;
  report: AuditReport;
  previousReport?: AuditReport | null;
  onReAuditWithRevised: (revisedProblem: ProblemInput) => Promise<void>;
  isReAuditing?: boolean;
}

export function AuditDashboard({
  originalProblem,
  report,
  previousReport,
  onReAuditWithRevised,
  isReAuditing = false,
}: AuditDashboardProps) {
  const { showToast } = useToast();
  const [subTab, setSubTab] = useState<'overview' | 'issues' | 'tests' | 'fix'>('overview');

  // Issue filters
  const [severityFilter, setSeverityFilter] = useState<'all' | IssueSeverity>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | AuditCategory>('all');
  const [verificationFilter, setVerificationFilter] = useState<'all' | VerificationStatus>('all');

  // Fix & Re-Audit state (never silently overwrites originalProblem)
  const [revisedProblem, setRevisedProblem] = useState<ProblemInput>(() =>
    JSON.parse(JSON.stringify(originalProblem))
  );
  const [appliedCorrectionIds, setAppliedCorrectionIds] = useState<Record<string, boolean>>({});
  const [copiedTestIdx, setCopiedTestIdx] = useState<number | null>(null);

  const filteredIssues = useMemo(() => {
    return report.issues.filter((issue) => {
      if (severityFilter !== 'all' && issue.severity !== severityFilter) return false;
      if (categoryFilter !== 'all' && issue.category !== categoryFilter) return false;
      if (verificationFilter !== 'all' && issue.verificationStatus !== verificationFilter) {
        return false;
      }
      return true;
    });
  }, [report.issues, severityFilter, categoryFilter, verificationFilter]);

  const handleApplyCorrection = (corr: SuggestedCorrection) => {
    const next: ProblemInput = JSON.parse(JSON.stringify(revisedProblem));

    const match = corr.field.match(/^samples\[(\d+)\]\.(input|expectedOutput|explanation)$/);
    const target = match ? next.samples[Number(match[1])] : next;
    const field = match ? match[2] : corr.field;
    if (!target || (!match && !['title','statement','inputFormat','outputFormat','editorial','testGenerationInfo','constraints','intendedAlgorithm','referenceSolution','expectedTimeComplexity','expectedSpaceComplexity'].includes(field))) {
      return showToast('Edit this field manually in the workspace.', 'error');
    }
    const current = String(Reflect.get(target,field) ?? '');
    if (current !== corr.originalText && (!corr.originalText || !current.includes(corr.originalText))) {
      return showToast('Original text changed. Review the draft manually.', 'error');
    }
    Reflect.set(target, field, current.replace(corr.originalText, () => corr.revisedText));
    setRevisedProblem(next);
    setAppliedCorrectionIds((prev) => ({ ...prev, [corr.id]: true }));
    showToast(`Applied correction to ${corr.field} in revised draft`, 'success');
  };

  const handleExportJson = () => {
    downloadFile(
      `${report.problemTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-audit.json`,
      JSON.stringify(report, null, 2),
      'application/json'
    );
    showToast('Downloaded JSON audit report', 'success');
  };

  const handleExportMarkdown = () => {
    const md = buildMarkdownReport(report);
    downloadFile(
      `${report.problemTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-audit.md`,
      md,
      'text/markdown'
    );
    showToast('Downloaded Markdown audit report', 'success');
  };

  const handlePrint = () => {
    window.print();
  };

  const resolvedIssueCount = useMemo(() => {
    if (!previousReport) return null;
    const currentTitles = new Set(report.issues.map((i) => i.title));
    return previousReport.issues.filter((i) => !currentTitles.has(i.title)).length;
  }, [previousReport, report.issues]);

  return (
    <div className="space-y-6">
      {/* AI Fallback Notice Banner */}
      {!report.aiAvailable && report.aiErrorNotice && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-950/30 p-4 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-100 space-y-1">
            <div className="font-semibold">Semantic AI Analysis Unavailable — Deterministic Results Preserved</div>
            <p className="text-amber-200/80">{report.aiErrorNotice}</p>
          </div>
        </div>
      )}

      {/* Before & After Comparison Banner if Re-Audited */}
      {previousReport && (
        <div className="rounded-xl border border-indigo-500/40 bg-indigo-950/25 p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <ArrowRightLeft className="h-5 w-5 text-indigo-400" />
            <div>
              <div className="text-xs font-semibold text-indigo-200">
                Before &amp; After Re-Audit Comparison
              </div>
              <div className="text-xs text-slate-300">
                Score changed from{' '}
                <strong className="text-stone-900">{previousReport.qualityScore}</strong> →{' '}
                <strong className="text-emerald-300">{report.qualityScore}</strong> (
                {report.qualityScore - previousReport.qualityScore >= 0 ? '+' : ''}
                {report.qualityScore - previousReport.qualityScore} pts) •{' '}
                {resolvedIssueCount ?? 0} previous issue(s) resolved, {report.stats.totalIssues}{' '}
                remaining.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Top Action & Export Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-stone-900">{report.problemTitle}</h2>
          <p className="text-xs text-slate-400">
            Audited {new Date(report.createdAt).toLocaleString()} • Mode:{' '}
            <span className="text-slate-200 font-medium">{report.mode === 'curated_demo' ? 'Demo · deterministic checks only' : report.aiAvailable ? 'Live AI + deterministic' : 'Deterministic only'}</span>
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200"
          >
            <Download className="h-3.5 w-3.5" /> JSON
          </button>
          <button
            type="button"
            onClick={handleExportMarkdown}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200"
          >
            <Download className="h-3.5 w-3.5" /> Markdown
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200"
          >
            <Printer className="h-3.5 w-3.5" /> Print / PDF
          </button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-800 bg-[#ffffff] p-5 flex items-center gap-4">
          <CircularScore score={report.qualityScore} />
          <div className="space-y-1">
            <div className="text-xs text-slate-400">Quality Score · deterministic only</div>
            <details className="text-xs text-slate-400"><summary>How scoring works</summary>Assessed complexity and samples are weighted 20 and 15. Each starts at 100 and loses 45/25/12/5 for critical/high/medium/low findings. No assessed checks yields zero.</details>
            <div className="text-sm font-semibold text-stone-900">
              Coverage: {report.auditCoverage}%
            </div>
            <div
              className="mt-1">
              <PublicationBadge status={report.publicationStatus} />
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#ffffff] p-5 space-y-2 md:col-span-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">
              {report.aiAvailable ? 'AI difficulty estimate · unofficial' : 'Placeholder range · AI unavailable'}
            </span>
            <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300 capitalize">
              Confidence: {report.difficulty.confidence}
            </span>
          </div>
          <DifficultyRangeBar
            estimatedMin={report.difficulty.estimatedMin}
            estimatedMax={report.difficulty.estimatedMax}
            proposed={report.difficulty.proposedDifficulty}
          />
          <p className="text-xs text-slate-400 line-clamp-2">{report.difficulty.justification}</p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#ffffff] p-5 grid grid-cols-2 gap-3 text-center">
          <div className="rounded-lg bg-red-500/10 border border-red-500/20 p-2">
            <div className="text-lg font-bold text-red-400">{report.stats.criticalCount}</div>
            <div className="text-[11px] text-slate-400">Critical</div>
          </div>
          <div className="rounded-lg bg-amber-500/10 border border-amber-500/20 p-2">
            <div className="text-lg font-bold text-amber-400">
              {report.stats.highCount + report.stats.mediumCount}
            </div>
            <div className="text-[11px] text-slate-400">Warnings</div>
          </div>
          <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/20 p-2">
            <div className="text-lg font-bold text-emerald-400">{report.stats.verifiedCount}</div>
            <div className="text-[11px] text-slate-400">Verified</div>
          </div>
          <div className="rounded-lg bg-indigo-500/10 border border-indigo-500/20 p-2">
            <div className="text-lg font-bold text-indigo-400">{report.stats.aiSuggestedCount}</div>
            <div className="text-[11px] text-slate-400">AI-Suggested</div>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-800 bg-[#ffffff] p-4 text-sm flex flex-wrap items-center gap-3">
        <strong>Audit completed</strong>
        <span className="text-slate-300 flex-1 min-w-[180px]">{report.publicationReadinessReason}</span>
        {report.issues.length > 0 && (
          <button type="button" onClick={() => {
            setSeverityFilter('all');
            setCategoryFilter('all');
            setVerificationFilter('all');
            setSubTab('issues');
          }} className="text-indigo-300 hover:underline">
            Review findings ({report.issues.length})
          </button>
        )}
      </div>

      {/* Dashboard Sub-Tabs */}
      <div className="no-print flex flex-wrap gap-2 border-b border-slate-800 pb-2">
        {[
          { id: 'overview' as const, label: 'Overview & Charts' },
          { id: 'issues' as const, label: `Findings (${report.issues.length})` },
          { id: 'tests' as const, label: `Adversarial Tests (${report.suggestedTests.length})` },
          { id: 'fix' as const, label: `Fix & Re-Audit (${report.suggestedCorrections.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors ${
              subTab === t.id
                ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/40'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50 border border-transparent'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Overview & Charts */}
      {subTab === 'overview' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-800 bg-[#ffffff] p-5 space-y-2">
            <h3 className="text-sm font-semibold text-stone-900">Executive Summary</h3>
            <p className="text-sm text-slate-300 leading-relaxed">{report.summary}</p>
            {report.difficulty.concepts.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-2">
                {report.difficulty.concepts.map((c) => (
                  <span
                    key={c}
                    className="rounded-md border border-indigo-500/30 bg-indigo-500/10 px-2 py-0.5 text-[11px] text-indigo-300"
                  >
                    {c}
                  </span>
                ))}
              </div>
            )}
          </div>

          <AuditCharts report={report} />

          {/* Deterministic Engine Deep Dive */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="rounded-xl border border-slate-800 bg-[#ffffff] p-5 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
                <Cpu className="h-4 w-4" />
                <span>Complexity Analyzer (Heuristic)</span>
              </div>
              <div className="text-sm font-semibold text-stone-900">
                {report.deterministic.complexity.complexity} •{' '}
                <span className="capitalize">{report.deterministic.complexity.riskLevel.replace('_', ' ')}</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                {report.deterministic.complexity.explanation}
              </p>
              <p className="text-[11px] text-slate-500">
                {report.deterministic.complexity.heuristicDisclaimer}
              </p>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#ffffff] p-5 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
                <Cpu className="h-4 w-4" />
                <span>BigInt Numeric Safety</span>
              </div>
              <div className="text-sm font-semibold text-stone-900">
                {report.deterministic.numericSafety.exceedsInt32
                  ? 'Exceeds 32-bit Int Range'
                  : report.deterministic.numericSafety.assessed
                    ? 'Within 32-bit Int Range'
                    : 'Not Assessed'}
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                {report.deterministic.numericSafety.explanation}
              </p>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#ffffff] p-5 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
                <Cpu className="h-4 w-4" />
                <span>Deterministic Sample Verification</span>
              </div>
              <div className="text-sm font-semibold text-stone-900">
                {report.deterministic.samples.familySupported
                  ? `${report.deterministic.samples.verifiedCount}/${report.deterministic.samples.totalSamples} Verified`
                  : 'Family Not Selected'}
              </div>
              <div className="space-y-1.5 pt-1">
                {report.deterministic.samples.results.map((s) => (
                  <div
                    key={s.sampleId}
                    className="flex items-center justify-between text-xs border-b border-slate-800/60 pb-1"
                  >
                    <span className="text-slate-300">Sample #{s.index}</span>
                    <span
                      className={
                        s.status === 'verified_match'
                          ? 'text-emerald-400'
                          : s.status === 'verified_mismatch'
                            ? 'text-red-400 font-semibold'
                            : 'text-slate-400'
                      }
                    >
                      {s.status === 'verified_match'
                        ? 'Match'
                        : s.status === 'verified_mismatch'
                          ? `Mismatch (got ${s.computedOutput})`
                          : 'Unverified'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Category Assessments */}
          <div className="rounded-xl border border-slate-800 bg-[#ffffff] p-5 space-y-3">
            <h3 className="text-sm font-semibold text-stone-900">Category Assessments</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {report.categoryAssessments.map((cat) => (
                <div
                  key={cat.category}
                  className="rounded-lg border border-slate-800 bg-slate-950/50 p-3.5 flex items-start justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-stone-900">{cat.label}</span>
                      <span className="text-[10px] text-slate-500">({cat.weight}%)</span>
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">{cat.explanation}</p>
                  </div>
                  <span
                    className={`shrink-0 rounded px-2 py-0.5 text-[11px] font-semibold uppercase ${
                      cat.status === 'pass'
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : cat.status === 'warning'
                          ? 'bg-amber-500/15 text-amber-300'
                          : cat.status === 'fail'
                            ? 'bg-red-500/15 text-red-300'
                            : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {cat.score !== null ? `${cat.score}%` : 'N/A'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Issues Tab */}
      {subTab === 'issues' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-800 bg-[#ffffff] p-4 flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5 text-xs text-slate-400">
              <Filter className="h-3.5 w-3.5" />
              <span>Filters:</span>
            </div>
            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value as 'all' | IssueSeverity)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200"
            >
              <option value="all">All Severities</option>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'all' | AuditCategory)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200"
            >
              <option value="all">All Categories</option>
              {(Object.keys(CATEGORY_LABELS) as AuditCategory[]).map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>

            <select
              value={verificationFilter}
              onChange={(e) =>
                setVerificationFilter(e.target.value as 'all' | VerificationStatus)
              }
              className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200"
            >
              <option value="all">All Verification Statuses</option>
              <option value="programmatically_verified">Programmatically Verified</option>
              <option value="ai_inferred">AI-Inferred</option>
              <option value="unverified">Unverified</option>
            </select>
          </div>

          {filteredIssues.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-[#ffffff] p-8 text-center text-sm text-slate-400">
              No issues match the selected filters.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredIssues.map((issue) => (
                <IssueCard key={issue.id} issue={issue} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Adversarial Tests Tab */}
      {subTab === 'tests' && (
        <div className="space-y-3">
          {report.suggestedTests.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-[#ffffff] p-8 text-center text-sm text-slate-400">
              No adversarial test recommendations were generated for this run.
            </div>
          ) : (
            report.suggestedTests.map((t, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-slate-800 bg-[#ffffff] p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-stone-900">
                      Test #{idx + 1}: {t.targetMisconception}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded border border-indigo-500/30 bg-indigo-500/10 px-2 py-0.5 text-[10px] text-indigo-300">
                      <Sparkles className="h-3 w-3" /> {t.verificationStatus}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(t.input);
                      setCopiedTestIdx(idx);
                      setTimeout(() => setCopiedTestIdx(null), 1500);
                    }}
                    className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-slate-300"
                  >
                    {copiedTestIdx === idx ? (
                      <Check className="h-3 w-3 text-emerald-400" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    Copy Input
                  </button>
                </div>
                <p className="text-xs text-slate-400">{t.explanation}</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <pre className="rounded-lg border border-slate-800 bg-slate-950 p-3 font-mono text-xs text-slate-200 overflow-x-auto">
                    {t.input}
                  </pre>
                  {t.expectedOutput != null && (
                    <pre className="rounded-lg border border-slate-800 bg-slate-950 p-3 font-mono text-xs text-emerald-300 overflow-x-auto">
                      Expected: {t.expectedOutput}
                    </pre>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Fix & Re-Audit Workspace Tab */}
      {subTab === 'fix' && (
        <div className="space-y-5">
          <div className="rounded-xl border border-slate-800 bg-[#ffffff] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-stone-900 flex items-center gap-2">
                  <Wrench className="h-4 w-4 text-indigo-400" />
                  Fix &amp; Re-Audit Workspace
                </h3>
                <p className="text-xs text-slate-400">
                  Approve individual corrections into a revised draft. Your original submission is
                  never silently overwritten.
                </p>
              </div>
              <button
                type="button"
                disabled={isReAuditing}
                onClick={() => onReAuditWithRevised(revisedProblem)}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 px-4 py-2 text-xs font-semibold text-white"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isReAuditing ? 'animate-spin' : ''}`} />
                <span>{isReAuditing ? 'Re-Auditing...' : 'Re-Run Audit on Revised Problem'}</span>
              </button>
            </div>

            {report.suggestedCorrections.length > 0 && (
              <div className="space-y-3">
                <div className="text-xs font-semibold text-slate-300">
                  Suggested Corrections ({report.suggestedCorrections.length})
                </div>
                {report.suggestedCorrections.map((corr) => {
                  const isApplied = Boolean(appliedCorrectionIds[corr.id]);
                  return (
                    <div
                      key={corr.id}
                      className="rounded-lg border border-slate-800 bg-slate-950/60 p-4 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs text-indigo-300">{corr.field}</span>
                        <button
                          type="button"
                          onClick={() => handleApplyCorrection(corr)}
                          disabled={isApplied}
                          className={`rounded-md px-3 py-1 text-xs font-medium ${
                            isApplied
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                              : 'bg-indigo-600 hover:bg-indigo-500 text-white'
                          }`}
                        >
                          {isApplied ? 'Approved & Applied' : 'Approve & Apply'}
                        </button>
                      </div>
                      <p className="text-xs text-slate-400">{corr.reason}</p>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs font-mono">
                        <div className="rounded border border-red-500/20 bg-red-950/20 p-2.5 text-red-200 whitespace-pre-wrap">
                          - {corr.originalText}
                        </div>
                        <div className="rounded border border-emerald-500/20 bg-emerald-950/20 p-2.5 text-emerald-200 whitespace-pre-wrap">
                          + {corr.revisedText}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Direct Editable Revised Fields */}
            <div className="pt-3 border-t border-slate-800 space-y-3">
              <div className="text-xs font-semibold text-slate-300">
                Edit Revised Problem Before Re-Auditing
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Revised Statement
                  </label>
                  <textarea
                    rows={4}
                    value={revisedProblem.statement}
                    onChange={(e) =>
                      setRevisedProblem({ ...revisedProblem, statement: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 p-2.5 text-xs text-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Revised Output Format
                  </label>
                  <textarea
                    rows={4}
                    value={revisedProblem.outputFormat}
                    onChange={(e) =>
                      setRevisedProblem({ ...revisedProblem, outputFormat: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 p-2.5 text-xs text-slate-200"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Revised Reference Solution
                </label>
                <textarea
                  rows={5}
                  value={revisedProblem.referenceSolution ?? ''}
                  onChange={(e) =>
                    setRevisedProblem({ ...revisedProblem, referenceSolution: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 p-2.5 font-mono text-xs text-emerald-200"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Limitations */}
      <div className="rounded-xl border border-slate-800 bg-[#f4eee4] p-4 space-y-1.5">
        <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
          Audit Limitations
        </div>
        <ul className="list-disc list-inside text-xs text-slate-400 space-y-1">
          {report.limitations.map((lim, i) => (
            <li key={i}>{lim}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
