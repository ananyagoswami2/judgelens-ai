'use client';

import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
  CartesianGrid,
} from 'recharts';
import { AuditReport } from '@/types/audit';

export function CircularScore({ score }: { score: number }) {
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, score));
  const offset = circumference - (clamped / 100) * circumference;

  const strokeColor =
    clamped >= 80 ? '#43816a' : clamped >= 60 ? '#ad7428' : '#b64a3e';

  return (
    <div className="relative inline-flex items-center justify-center">
      <svg className="h-28 w-28 -rotate-90" viewBox="0 0 100 100">
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="transparent"
          stroke="#e8e2d9"
          strokeWidth="8"
        />
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="transparent"
          stroke={strokeColor}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-500"
        />
      </svg>
      <div className="absolute flex flex-col items-center">
        <span className="text-2xl font-bold text-stone-900">{clamped}</span>
        <span className="text-[10px] uppercase tracking-wider text-slate-400">/ 100</span>
      </div>
    </div>
  );
}

export function DifficultyRangeBar({
  estimatedMin,
  estimatedMax,
  proposed,
}: {
  estimatedMin: number;
  estimatedMax: number;
  proposed?: number | null;
}) {
  const minScale = 600;
  const maxScale = 3500;
  const toPct = (val: number) =>
    Math.max(0, Math.min(100, ((val - minScale) / (maxScale - minScale)) * 100));

  const leftPct = toPct(estimatedMin);
  const rightPct = toPct(estimatedMax);
  const widthPct = Math.max(3, rightPct - leftPct);
  const proposedPct = proposed != null ? toPct(proposed) : null;

  return (
    <div className="space-y-2">
      <div className="flex justify-between text-[11px] font-mono text-slate-400">
        <span>800</span>
        <span>1400</span>
        <span>2000</span>
        <span>2600</span>
        <span>3200+</span>
      </div>
      <div className="relative h-4 rounded-full bg-slate-900 border border-slate-800 overflow-hidden">
        <div
          className="absolute top-0 bottom-0 bg-indigo-500/60 border-x border-indigo-400 rounded-full"
          style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
        />
        {proposedPct !== null && (
          <div
            className="absolute top-0 bottom-0 w-1 bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.9)]"
            style={{ left: `${proposedPct}%` }}
            title={`Proposed: ${proposed}`}
          />
        )}
      </div>
      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-indigo-500/70 border border-indigo-400" />
          Range: <strong className="text-slate-200">{estimatedMin}–{estimatedMax}</strong>
        </span>
        {proposed != null && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-1 bg-amber-400" />
            Proposed: <strong className="text-amber-300">{proposed}</strong>
          </span>
        )}
      </div>
    </div>
  );
}

export function AuditCharts({ report }: { report: AuditReport }) {
  const categoryData = report.categoryAssessments.filter(c => c.score !== null).map((c) => ({
    name: c.label.replace('Constraints & Complexity', 'Constraints').replace('Unintended Solution Paths', 'Unintended'),
    score: c.score ?? 0,
    assessed: c.status !== 'not_assessed',
  }));

  const severityData = [
    { name: 'Critical', count: report.stats.criticalCount, color: '#b64a3e' },
    { name: 'High', count: report.stats.highCount, color: '#ce7135' },
    { name: 'Medium', count: report.stats.mediumCount, color: '#ad7428' },
    { name: 'Low', count: report.stats.lowCount, color: '#8d7856' },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div className="rounded-xl border border-slate-800 bg-[#ffffff] p-5">
        <h3 className="text-sm font-semibold text-stone-900 mb-1">Category Quality Scores</h3>
        <p className="text-xs text-slate-400 mb-4">
          Unassessed categories are shown at 0 (not counted in normalized score).
        </p>
        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={categoryData} layout="vertical" margin={{ left: 10, right: 16 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e8e2d9" horizontal={false} />
              <XAxis type="number" domain={[0, 100]} stroke="#605c54" fontSize={11} />
              <YAxis type="category" dataKey="name" width={115} stroke="#655f55" fontSize={11} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#ffffff',
                  borderColor: '#ded6c7',
                  borderRadius: '8px',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="score" radius={[0, 4, 4, 0]}>
                {categoryData.map((entry, index) => (
                  <Cell
                    key={`cell-${index}`}
                    fill={
                      !entry.assessed
                        ? '#ded6c7'
                        : entry.score >= 80
                          ? '#43816a'
                          : entry.score >= 60
                            ? '#ad7428'
                            : '#b64a3e'
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-xl border border-slate-800 bg-[#ffffff] p-5">
        <h3 className="text-sm font-semibold text-stone-900 mb-1">Issue Severity Distribution</h3>
        <p className="text-xs text-slate-400 mb-4">
          Breakdown of {report.stats.totalIssues} detected issue(s) across severity tiers.
        </p>
        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={severityData} margin={{ top: 10, right: 16, left: -10, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e8e2d9" vertical={false} />
              <XAxis dataKey="name" stroke="#655f55" fontSize={12} />
              <YAxis allowDecimals={false} stroke="#605c54" fontSize={11} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#ffffff',
                  borderColor: '#ded6c7',
                  borderRadius: '8px',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                {severityData.map((entry, idx) => (
                  <Cell key={`sev-${idx}`} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
