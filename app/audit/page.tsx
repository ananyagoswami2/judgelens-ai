'use client';

import { starter, languages, type Language } from '@/lib/playground';
import { z } from 'zod';
import { ReportSchema } from '@/lib/report-schema';
import React, { Suspense, useEffect, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { AuditReport, ProblemInput } from '@/types/audit';
import { EMPTY_PROBLEM, ProblemForm } from '@/components/workspace/ProblemForm';
import { AuditDashboard } from '@/components/dashboard/AuditDashboard';
import { DEMO_PROBLEMS } from '@/lib/demo-data';
import {
  clearDraftProblem,
  loadAuditHistory,
  loadDraftProblem,
  saveAuditToHistory,
  saveDraftProblem,
} from '@/lib/storage';
import { useToast } from '@/components/shared/ToastProvider';
import { AlertCircle, ArrowLeft } from 'lucide-react';

function AuditWorkspaceContent() {
  const coding = usePathname() === '/playground';
  const [revision,setRevision] = useState(0);
  const searchParams = useSearchParams();
  const { showToast } = useToast();

  const [demoMode,setDemoMode] = useState(false);
  const [problem, setProblem] = useState<ProblemInput>(EMPTY_PROBLEM);
  const [report, setReport] = useState<AuditReport | null>(null);
  const [previousReport, setPreviousReport] = useState<AuditReport | null>(null);
  const [isAuditing, setIsAuditing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'form' | 'results'>('form');

  // Initialize from ?demo=, ?historyId=, or saved draft
  useEffect(() => {
    const demoId = searchParams.get('demo');
    const historyId = searchParams.get('historyId');

    const timer = setTimeout(() => {
      setRevision(n=>n+1);
      setDraftSavedAt(null);
      setReport(null);
      setPreviousReport(null);
      setViewMode('form');
      setErrorMsg(null);
      setDemoMode(false);
      if (historyId) {
        const history = loadAuditHistory();
        const found = history.find((h) => h.id === historyId);
        if (found) {
          setDemoMode(found.report.mode === "curated_demo");
          setProblem(found.problem);
          setReport(found.report);
          setPreviousReport(null);
          setViewMode('results');
          return;
        }
      }

      if (demoId) {
        const demo = DEMO_PROBLEMS.find((d) => d.id === demoId);
        if (demo) {
          setDemoMode(true);
          setProblem(JSON.parse(JSON.stringify(demo.problem)));
          setReport(null);
          setPreviousReport(null);
          setViewMode('form');
          return;
        }
      }

      const draft = loadDraftProblem();
      if (draft) {
        setProblem(draft);
        try {setDemoMode(sessionStorage.getItem('jl-deterministic')==='true')} catch {}
      } else if(coding) {
        const initial = DEMO_PROBLEMS[2].problem;
        let language:Language='python';
        let solution=starter.python;
        let samples=initial.samples;
        try {
          const old=z.object({language:z.enum(['cpp','java','javascript','python']),
            files:z.record(z.string(),z.string()),cases:z.array(z.object({input:z.string(),expected:z.string()}))})
            .safeParse(JSON.parse(sessionStorage.getItem('jl-playground')??'null'));
          if(old.success && Object.hasOwn(languages,old.data.language)){
            language=old.data.language;
            solution=old.data.files[language]??'';
            samples=old.data.cases.map((s,i)=>({id:'case-'+i,input:s.input,expectedOutput:s.expected}));
          }
        } catch {}
        setProblem({...EMPTY_PROBLEM,title:'Array sum',statement:'Read n, then n integers. Print their sum.',
          inputFormat:initial.inputFormat,outputFormat:initial.outputFormat,constraints:initial.constraints,
          expectedTimeComplexity:'O(n)',problemFamily:'array_sum',programmingLanguage:language,referenceSolution:solution,samples});
      } else setProblem(EMPTY_PROBLEM);
    }, 0);

    return () => clearTimeout(timer);
  }, [searchParams,coding]);

  const handleProblemChange = (updated: ProblemInput) => {
    try {sessionStorage.setItem('jl-deterministic',String(demoMode))} catch {}
    setProblem(updated);
    setReport(null);
    setPreviousReport(null);
    setErrorMsg(null);
    saveDraftProblem(updated);
    setDraftSavedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
  };

  const executeAudit = async (targetProblem: ProblemInput, isReAudit = false) => {
    window.scrollTo(0,0);
    setIsAuditing(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(65000),
        body: JSON.stringify({ problem: targetProblem, forceDemoFallback: demoMode }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.details?.[0]?.message || data?.error || `Audit failed with status ${res.status}`);
      }

      if (!ReportSchema.safeParse(data).success) throw new Error("Invalid audit response. Please retry.");
      const newReport = data as AuditReport;
      if (isReAudit && report) {
        setPreviousReport(report);
      } else {
        setPreviousReport(null);
      }
      setReport(newReport);
      setProblem(targetProblem);
      if(isReAudit) {setRevision(n=>n+1);saveDraftProblem(targetProblem);}
      saveAuditToHistory(targetProblem, newReport);
      setViewMode('results');
      showToast('Audit completed successfully', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to run audit.';
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setIsAuditing(false);
    }
  };

  const handleLoadDemo = (demoId: string) => {
    const demo = DEMO_PROBLEMS.find((d) => d.id === demoId);
    if (!demo) return;
    const copy = JSON.parse(JSON.stringify(demo.problem)) as ProblemInput;
    setDemoMode(true);
    setErrorMsg(null);
    handleProblemChange(copy);
    try {sessionStorage.setItem('jl-deterministic','true')} catch {}
    setRevision(n=>n+1);
    setReport(null);
    setPreviousReport(null);
    setViewMode('form');
    showToast(`Loaded ${demo.badge}`, 'info');
  };

  const handleClear = () => {
    setDemoMode(false);
    setProblem(EMPTY_PROBLEM);
    clearDraftProblem();
    setRevision(n=>n+1);
    setDraftSavedAt(null);
    setReport(null);
    setPreviousReport(null);
    setErrorMsg(null);
    showToast('Cleared workspace form', 'info');
  };

  return (
    <div className="space-y-6">
      {report && !isAuditing && <button
        type="button" className="return-link no-print"
        onClick={()=>{setViewMode(viewMode==='form'?'results':'form');window.scrollTo(0,0)}}>
        <ArrowLeft size={16}/>{viewMode==='results'?'Back to workspace':'View last audit'}
      </button>}
      {errorMsg && (
        <div className="rounded-xl border border-red-500/40 bg-red-950/30 p-4 flex items-center gap-3 text-xs text-red-200">
          <AlertCircle className="h-4 w-4 text-red-400 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {isAuditing && (
        <div className="rounded-xl border border-indigo-500/30 bg-[#ffffff] p-6 space-y-4 animate-pulse">
          <div className="h-4 w-56 rounded bg-slate-800" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="h-24 rounded-lg bg-slate-900" />
            <div className="h-24 rounded-lg bg-slate-900" />
            <div className="h-24 rounded-lg bg-slate-900" />
          </div>
          <div className="text-xs text-indigo-300">
            Checking complexity, integer bounds and samples…
          </div>
        </div>
      )}

      <div hidden={isAuditing || viewMode !== 'form'}>
        <ProblemForm key={revision}
          demoMode={demoMode}
          setDemoMode={value=>{setDemoMode(value);try{sessionStorage.setItem('jl-deterministic',String(value))}catch{}}}
          problem={problem}
          onChange={handleProblemChange}
          onRunAudit={() => executeAudit(problem, false)}
          isAuditing={isAuditing}
          draftSavedAt={draftSavedAt}
          onLoadDemo={handleLoadDemo}
          onClear={handleClear}
        />
      </div>

      {!isAuditing && viewMode === 'results' && report && (
        <AuditDashboard
          originalProblem={problem}
          report={report}
          previousReport={previousReport}
          onReAuditWithRevised={(revised) => executeAudit(revised, true)}
          isReAuditing={isAuditing}
        />
      )}
    </div>
  );
}

export default function AuditPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-slate-800 bg-[#ffffff] p-8 text-sm text-slate-400">
          Loading Audit Workspace...
        </div>
      }
    >
      <AuditWorkspaceContent />
    </Suspense>
  );
}
