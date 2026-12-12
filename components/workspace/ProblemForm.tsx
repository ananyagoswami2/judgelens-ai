'use client';

import { useState, useRef } from 'react';
import dynamic from 'next/dynamic';
import { AlertCircle, CodeXml, Play, Plus, Send, ScanSearch, Trash2, Upload, Terminal, LoaderCircle } from 'lucide-react';
import { DEMO_PROBLEMS } from '@/lib/demo-data';
import { ProblemInputSchema } from '@/lib/ai/schemas';
import { ProblemFields } from './ProblemFields';
import type { ProblemInput, SampleCase, ProblemFamily } from '@/types/audit';
import { languages, maxCases, resultSchema, type Language, type Result } from '@/lib/playground';

const Editor = dynamic(()=>import('@/app/playground/editor'),{ssr:false,loading:()=> <p className="p-4">Loading editor…</p>});
type Entry = Result | {error:string};
const passed = (r?:Entry) => r && 'verdict' in r && r.verdict === 'Accepted';

const PROBLEM_FAMILIES: Array<{ value: ProblemFamily; label: string }> = [
  { value: 'auto_none', label: 'General problem · no built-in checker' },
  { value: 'array_sum', label: 'Array Sum (n, followed by n integers)' },
  { value: 'array_min_max', label: 'Array Min & Max (n, followed by n integers)' },
  { value: 'max_subarray_sum', label: 'Maximum Subarray Sum (n, followed by n integers)' },
  { value: 'two_sum_existence', label: 'Two-Sum Existence (n target, followed by n integers)' },
  { value: 'binary_search', label: 'Binary Search (n target, followed by n sorted integers)' },
  { value: 'gcd', label: 'Greatest Common Divisor (a b)' },
  { value: 'koko_eating_bananas', label: 'Koko Eating Bananas (n h, followed by n piles)' },
];

export const EMPTY_PROBLEM: ProblemInput = {
  title: '',
  statement: '',
  inputFormat: '',
  outputFormat: '',
  constraints: '',
  timeLimitMs: 1000,
  memoryLimitMb: 256,
  proposedDifficulty: null,
  intendedAlgorithm: '',
  expectedTimeComplexity: '',
  expectedSpaceComplexity: '',
  programmingLanguage: 'cpp',
  referenceSolution: '',
  editorial: '',
  testGenerationInfo: '',
  problemFamily: 'auto_none',
  maxN: null,
  testCasesCount: 1,
  aggregateMaxN: null,
  maxElementValue: null,
  minElementValue: null,
  samples: [
    {
      id: 'sample-1',
      input: '',
      expectedOutput: '',
      explanation: '',
    },
  ],
};

interface ProblemFormProps {
  problem: ProblemInput;
  onChange: (updated: ProblemInput) => void;
  onRunAudit: () => void;
  isAuditing: boolean;
  draftSavedAt?: string | null;
  onLoadDemo: (demoId: string) => void;
  demoMode:boolean;
  setDemoMode:(value:boolean)=>void;
  onClear: () => void;
}

export function ProblemForm({
  problem,
  onChange,
  onRunAudit,
  isAuditing,
  draftSavedAt,
  onLoadDemo,
  demoMode, setDemoMode, onClear,
}: ProblemFormProps) {

  const [busy,setBusy] = useState('');
  const [results,setResults] = useState<Record<number,Entry>>({});
  const [summary,setSummary] = useState('');
  const [selected,setIndex] = useState(0);
  const [files,setFiles] = useState<Record<string,string>>({});
  const testPanel = useRef<HTMLElement>(null);
  const index = Math.min(selected,Math.max(0,problem.samples.length-1));
  const cases = problem.samples.map(s=>({input:s.input,expected:s.expectedOutput}));
  const sample = problem.samples[index];
  const result = results[index];
  const language = problem.programmingLanguage || 'cpp';
  const supported = Object.hasOwn(languages,language);
  const source = problem.referenceSolution ?? '';
  const locked = !!busy || isAuditing;
  const missing = cases.findIndex(c=>!c.expected.trim());
  const codeReady = supported && !!source.trim() && source.length <= 50000 && !!sample;
  function invalidate(){
    setResults({});
    setSummary('');
  }
  function reset(){
    invalidate();
    setIndex(0);
    setFiles({});
  }
  function changeLanguage(next:string){
    setFiles({...files,[language]:source});
    invalidate();
    onChange({...problem,programmingLanguage:next,referenceSolution:files[next] ?? ''});
  }
  const [showImport, setShowImport] = useState(false);
  const [importJson, setImportJson] = useState('');
  const [importError, setImportError] = useState<string | null>(null);

  const updateField = <K extends keyof ProblemInput>(key: K, value: ProblemInput[K]) => {
    if(key==="referenceSolution" || key==="samples") invalidate();
    onChange({ ...problem, [key]: value });
  };

  const updateSample = (index: number, patch: Partial<SampleCase>) => {
    const next = [...problem.samples];
    next[index] = { ...next[index], ...patch };
    updateField('samples', next);
  };

  const addSample = () => {
    updateField('samples', [
      ...problem.samples,
      {
        id: `sample-${Date.now()}`,
        input: '',
        expectedOutput: '',
        explanation: '',
      },
    ]);
  };

  const removeSample = (index: number) => {
    updateField(
      'samples',
      problem.samples.filter((_, i) => i !== index)
    );
  };

  const handleImportJson = () => {
    try {
      const parsed = ProblemInputSchema.safeParse(JSON.parse(importJson));
      if (!parsed.success) {
        setImportError(parsed.error.issues[0].message);
        return;
      }
      reset(); onChange({ ...EMPTY_PROBLEM, ...parsed.data });
      setImportError(null);
      setShowImport(false);
      setImportJson('');
    } catch {
      setImportError('Invalid JSON syntax.');
    }
  };

  const canRun = problem.title.trim().length > 0 && problem.statement.trim().length > 0;


  async function execute(mode:'run'|'submit'){
    if(busy || !source.trim()) return;
    testPanel.current?.scrollIntoView({behavior:"smooth",block:"nearest"});
    const queue = mode==='run' ? [index] : cases.map((_,i)=>i);
    setResults({});
    setSummary('');
    const entries:Record<number,Entry>={};
    let completed=0;
    setBusy('Starting sandbox…');
    async function worker(){
      while(queue.length){
        const i = queue.shift()!;
        try {
          const res=await fetch('/api/execute',{method:'POST',headers:{'Content-Type':'application/json'},
            body:JSON.stringify({language,source,...cases[i],mode}),signal:AbortSignal.timeout(30000)});
          const data=await res.json();
          if(!res.ok) throw new Error(typeof data?.error==='string'?data.error:'Runner unavailable.');
          const parsed=resultSchema.safeParse(data);
          if(!parsed.success) throw new Error('Incomplete runner response. Please retry.');
          entries[i]=parsed.data;
        } catch(e) {
          entries[i]={error:e instanceof Error && e.name==='Error'?e.message:'Execution interrupted. Retry when connected.'};
        }
        completed++;
        setResults({...entries});
        setBusy(mode==='submit' ? 'Judging · '+completed+'/'+cases.length : 'Running…');
      }
    }
    try {
      await Promise.all([worker(),worker()]);
      if(mode==='submit'){
        const first=cases.findIndex((_,i)=>!passed(entries[i]));
        const count=Object.values(entries).filter(passed).length;
        if(first>=0) setIndex(first);
        const failed=entries[first];
        const label=first<0?'Accepted':failed && 'verdict' in failed?failed.verdict:'Incomplete';
        setSummary(label+' · '+count+'/'+cases.length+' visible cases passed');
      }
    } finally { setBusy(''); }
  }

  return <fieldset disabled={locked} className="studio min-w-0">
    <div className="studio-top">
      <div className="flex items-center gap-3 flex-wrap">
        <h1>Workspace</h1>
        {draftSavedAt && <span className="muted">Saved {draftSavedAt}</span>}
      </div>
      <div className="tools">
        <select aria-label="Load demo" value="" onChange={e=>{if(e.target.value){reset();onLoadDemo(e.target.value)}}}>
          <option value="">Load demo</option>
          {DEMO_PROBLEMS.map(d=><option value={d.id} key={d.id}>{d.badge}</option>)}
        </select>
        <button onClick={()=>setShowImport(!showImport)}><Upload size={15}/> Import JSON</button>
        <button onClick={()=>{if(confirm('Clear this problem, code and test cases?')){reset();onClear()}}}><Trash2 size={15}/> Clear</button>
      </div>
    </div>
          {/* JSON Import Drawer */}
      {showImport && (
        <div className="rounded-xl border border-indigo-500/30 bg-[#ffffff] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-stone-900">Import Problem JSON</h3>
            <button
              type="button"
              onClick={() => setShowImport(false)}
              className="text-xs text-slate-400 hover:text-stone-900"
            >
              Close
            </button>
          </div>
          <textarea
            value={importJson}
            onChange={(e) => setImportJson(e.target.value)}
            rows={5}
            placeholder='{"title": "...", "statement": "...", "constraints": "...", "samples": [...]}'
            className="w-full rounded-lg border border-slate-700 bg-slate-950 p-3 font-mono text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
          />
          {importError && (
            <p className="text-xs text-red-400 flex items-center gap-1.5">
              <AlertCircle className="h-3.5 w-3.5" />
              {importError}
            </p>
          )}
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleImportJson}
              className="rounded-lg bg-indigo-600 hover:bg-indigo-500 px-4 py-1.5 text-xs font-semibold text-white"
            >
              Apply JSON
            </button>
          </div>
        </div>
      )}


    <div className="studio-grid">
      <ProblemFields problem={problem} onChange={onChange}/>
      <section className="paper code-pane">
        <div className="pane-head">
          <h2><CodeXml size={18}/> Your code</h2>
          <select value={supported?language:'other'} aria-label="Programming language" onChange={e=>changeLanguage(e.target.value)}>
            {Object.entries(languages).map(([id,label])=><option key={id} value={id}>{label}</option>)}
            <option value="other">Other · audit only</option>
          </select>
        </div>
        {supported ? <Editor key={language} language={language as Language} source={source} locked={locked}
          onChange={s=>{if(s!==source) updateField('referenceSolution',s)}}/> :
          <textarea className="plain-code" aria-label="Reference solution" value={source} onChange={e=>updateField('referenceSolution',e.target.value)}/>}
        <div className="code-foot">
          <span>{language==='java'?'Use class Main':language==='javascript'?'Node.js 22':language==='cpp'?'GCC 14':language==='python'?'Python 3.12':'Static review only'}</span>
          <span>{source.length.toLocaleString('en-US')} characters</span>
        </div>
      </section>
    </div>
    <div className="studio-actions">
      <div className="tools">
        <button className="action" title="Run the selected case" disabled={!codeReady} onClick={()=>execute('run')}><Play size={15}/>Run Code</button>
        <button title="Compare all visible cases" className="action sand" disabled={!codeReady || missing>=0 || cases.length>maxCases} onClick={()=>execute('submit')}><Send size={15}/>Submit Code</button>
      </div>
      <div className="tools">
        <label className="mode"><input type="checkbox" checked={demoMode} onChange={e=>setDemoMode(e.target.checked)}/> Demo mode</label>
        <button className="action main-action" disabled={!canRun} onClick={onRunAudit}><ScanSearch size={17}/>{isAuditing?'Auditing…':'Run Audit'}</button>
      </div>
    </div>
    <div className="action-notes">
      <span>{!supported?'Select a supported language to run. ':source.length>50000?'Run limit is 50,000 characters. ':!source.trim()?'Enter code to run. ':''}Run and Submit send code and input to public Judge0. Keep secrets out.</span>
      <span>{!canRun?'Audit requires a title and statement. ':''}{demoMode?'Demo skips Gemini.':'Live audit sends your draft to Gemini.'} Audit never runs code.</span>
    </div>
    <section className="paper tests-pane" ref={testPanel}>
      <div className="pane-head">
        <h2><Terminal size={17}/> Test cases</h2>
        <div className="case-list">
          {cases.map((_,i)=><button key={i} aria-pressed={index===i} onClick={()=>setIndex(i)}>
            {results[i] && (passed(results[i])?'✓ ':('verdict' in results[i] && results[i].verdict==='Finished')?'• ':'! ')}Case {i+1}</button>)}
          <button disabled={cases.length>=25} onClick={()=>{setIndex(cases.length);addSample()}}><Plus size={14}/>Add case</button>
          {sample && <button title="Remove selected case" aria-label="Remove selected case" onClick={()=>{removeSample(index);setIndex(Math.max(0,index-1))}}><Trash2 size={15}/></button>}
        </div>
      </div>
      <div className="test-content">
        <div role="status" className="verdict">
          {busy && <span className="flex gap-2"><LoaderCircle className="animate-spin" size={16}/>{busy}</span>}
          {summary && <strong className={summary.startsWith('Accepted')?'ok':'warn'}>{summary}</strong>}
          {result && ('error' in result?<span className="warn">{result.error}</span>:<>
            <strong className={passed(result)||result.verdict==='Finished'?'ok':'warn'}>{result.verdict}</strong>
            <span>{result.seconds===null?'Time unavailable':Math.round(result.seconds*1000)+' ms'} · {result.memoryKB===null?'Memory unavailable':(result.memoryKB/1024).toFixed(2)+' MiB'}</span>
          </>)}
        </div>
        {sample ? <>
          <div className="test-data">
            <label>Custom input<textarea spellCheck={false} rows={3} maxLength={50000} placeholder="Standard input" value={sample.input} onChange={e=>updateSample(index,{input:e.target.value})}/></label>
            <label>Expected output<textarea rows={3} maxLength={50000} placeholder="Required for Submit" value={sample.expectedOutput} onChange={e=>updateSample(index,{expectedOutput:e.target.value})}/></label>
            <div>Actual output<pre>{result && 'output' in result?result.output||'(empty)':busy?'Running…':'Run Code to see the result.'}</pre></div>
          </div>
          {result && 'diagnostic' in result && result.diagnostic && <pre className="warn">{result.diagnostic}</pre>}
          <div className="test-settings">
            <label>Audit sample checker
                          <select
                value={problem.problemFamily ?? 'auto_none'}
                onChange={(e) => updateField('problemFamily', e.target.value as ProblemFamily)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-stone-900 focus:border-indigo-500 focus:outline-none"
              >
                {PROBLEM_FAMILIES.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </select>
            </label>
            <label>Case explanation (optional)<input value={sample.explanation??''} onChange={e=>updateSample(index,{explanation:e.target.value})} placeholder="Explain the expected answer"/></label>
          </div>
          <p className="muted">{cases.length>maxCases?'Submit supports up to five cases. You can still run one case or audit all samples.':missing>=0?'Enter expected output for case '+(missing+1)+' to enable Submit.':'Submit checks all visible cases.'} Run checks the selected case. Each run allows 3 CPU seconds and 256 MiB.</p>
        </>:<p>Add a case to run your code or compare outputs.</p>}
      </div>
    </section>
  </fieldset>;
}
