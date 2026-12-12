'use client';

import { useState } from 'react';
import type { ProblemInput } from '@/types/audit';

const COMPLEXITY_OPTIONS = [
  '',
  'O(1)',
  'O(log n)',
  'O(n)',
  'O(n log n)',
  'O(n^2)',
  'O(n^3)',
  'O(2^n)',
  'O(n!)',
  'other',
];

const limits = [
  ['timeLimitMs','Time limit (ms)'],['memoryLimitMb','Memory (MiB)'],
  ['maxN','Maximum n'],['testCasesCount','Test cases'],
  ['aggregateMaxN','Sum of n'],['proposedDifficulty','Difficulty rating'],
  ['minElementValue','Minimum element'],['maxElementValue','Maximum element'],
] as const;
const tabs = {statement:'Problem',constraints:'Limits',solution:'Analysis'};
export function ProblemFields({problem,onChange}:{problem:ProblemInput;onChange:(updated: ProblemInput)=>void}) {
  const [activeTab,setActiveTab]=useState<keyof typeof tabs>('statement');
  const updateField = <K extends keyof ProblemInput>(key: K, value: ProblemInput[K]) => {
    onChange({ ...problem, [key]: value });
  };
  return (<section className="paper problem-pane">
    <div className="pane-head tabs">
      {(Object.keys(tabs) as (keyof typeof tabs)[]).map(key=>
        <button key={key} aria-pressed={activeTab===key} onClick={()=>setActiveTab(key)}>{tabs[key]}</button>
      )}
    </div>
    <div className="problem-fields space-y-4" key={activeTab}>
        {activeTab === 'statement' && (
          <>
            <div>
              <div className="flex justify-between mb-1.5">
                <label className="text-xs font-medium text-slate-300">
                  Problem Title <span className="text-red-400">*</span>
                </label>
                <span className="text-[11px] text-slate-500">{problem.title.length} chars</span>
              </div>
              <input aria-label="title"
                type="text"
                value={problem.title}
                onChange={(e) => updateField('title', e.target.value)}
                placeholder="e.g., Subarray Resource Sum"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-stone-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1.5">
                <label className="text-xs font-medium text-slate-300">
                  Problem Statement <span className="text-red-400">*</span>
                </label>
                <span className="text-[11px] text-slate-500">{problem.statement.length} chars</span>
              </div>
              <textarea aria-label="statement"
                rows={4}
                value={problem.statement}
                onChange={(e) => updateField('statement', e.target.value)}
                placeholder="Describe the problem clearly, including all definitions and edge behaviors..."
                className="w-full rounded-lg border border-slate-700 bg-slate-950 p-3 text-sm text-slate-200 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="paired">
              <div>
                <div className="flex justify-between mb-1.5">
                  <label className="text-xs font-medium text-slate-300">Input Format</label>
                  <span className="text-[11px] text-slate-500">
                    {problem.inputFormat.length} chars
                  </span>
                </div>
                <textarea aria-label="input format"
                  rows={2}
                  value={problem.inputFormat}
                  onChange={(e) => updateField('inputFormat', e.target.value)}
                  placeholder="First line contains N..."
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 p-3 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1.5">
                  <label className="text-xs font-medium text-slate-300">Output Format</label>
                  <span className="text-[11px] text-slate-500">
                    {problem.outputFormat.length} chars
                  </span>
                </div>
                <textarea aria-label="output format"
                  rows={2}
                  value={problem.outputFormat}
                  onChange={(e) => updateField('outputFormat', e.target.value)}
                  placeholder="Print a single integer..."
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 p-3 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>
          </>
        )}

        {activeTab === 'constraints' && (
          <>
            <div>
              <div className="flex justify-between mb-1.5">
                <label className="text-xs font-medium text-slate-300">Constraints Text</label>
                <span className="text-[11px] text-slate-500">{problem.constraints.length} chars</span>
              </div>
              <textarea aria-label="constraints"
                rows={3}
                value={problem.constraints}
                onChange={(e) => updateField('constraints', e.target.value)}
                placeholder="1 <= N <= 2 * 10^5&#10;-10^9 <= A_i <= 10^9"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 p-3 font-mono text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="paired">
              {limits.map(([key,label])=><label key={key}>{label}
                <input type="number" value={problem[key]??''} placeholder="Optional"
                  onChange={e=>updateField(key,e.target.value===''?(['timeLimitMs','memoryLimitMb'].includes(key)?0:null):Number(e.target.value))}/>
              </label>)}
            </div>
          </>
        )}
        {activeTab==='solution' && (
          <div className="space-y-4">
            <label>Intended algorithm
              <input value={problem.intendedAlgorithm??''} onChange={e=>updateField('intendedAlgorithm',e.target.value)} placeholder="e.g. Two pointers"/>
            </label>
            <div className="paired">
              <label>Time complexity
                <select value={problem.expectedTimeComplexity??''} onChange={e=>updateField('expectedTimeComplexity',e.target.value)}>
                  {COMPLEXITY_OPTIONS.map(c=><option value={c} key={c}>{c||'Choose…'}</option>)}
                </select>
              </label>
              <label>Space complexity<input value={problem.expectedSpaceComplexity??''} placeholder="e.g. O(1)" onChange={e=>updateField('expectedSpaceComplexity',e.target.value)}/></label>
            </div>
            <div className="space-y-4">
              <div>
                <div className="flex justify-between mb-1.5">
                  <label className="text-xs font-medium text-slate-300">Editorial (Optional)</label>
                  <span className="text-[11px] text-slate-500">
                    {(problem.editorial ?? '').length} chars
                  </span>
                </div>
                <textarea aria-label="editorial"
                  rows={3} value={problem.editorial ?? ''}
                  onChange={(e) => updateField('editorial', e.target.value)}
                  placeholder="Explain the proof of correctness, complexity, and edge cases..."
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 p-3 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1.5">
                  <label className="text-xs font-medium text-slate-300">
                    Test-Generation Info (Optional)
                  </label>
                  <span className="text-[11px] text-slate-500">
                    {(problem.testGenerationInfo ?? '').length} chars
                  </span>
                </div>
                <textarea aria-label="test generation info"
                  rows={3} value={problem.testGenerationInfo ?? ''}
                  onChange={(e) => updateField('testGenerationInfo', e.target.value)}
                  placeholder="Describe test generators, stress cases, anti-greedy/anti-hash tests..."
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 p-3 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
