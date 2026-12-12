'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ShieldCheck,
  ArrowRight,
  FlaskConical,
  Cpu,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  BarChart3,
  FileCode2,
  Scale,
  Layers,
  Terminal,
} from 'lucide-react';
import { DEMO_PROBLEMS } from '@/lib/demo-data';

interface HealthStatus {
  status: string;
  aiConfigured: boolean;
  model: string;
}

export default function LandingPage() {
  const [health, setHealth] = useState<HealthStatus | null>(null);

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then(data => setHealth(typeof data?.aiConfigured === "boolean" && typeof data.model === "string" ? data : null))
      .catch(() => setHealth(null));
  }, []);

  return (
    <div className="space-y-12 pb-12">
      {/* Hero Section */}
      <section className="relative rounded-2xl border border-slate-800/90 bg-white p-8 sm:p-10 overflow-hidden">
        <div className="max-w-3xl space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>HOLOCRON 2026 • Pre-Publication CP Quality Assurance</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-stone-900">
            JudgeLens AI
            <span className="block text-xl sm:text-2xl font-medium text-indigo-400 mt-2">
              Better Problems. Fairer Contests.
            </span>
          </h1>

          <p className="text-base sm:text-lg text-slate-300 leading-relaxed">
            Write a problem, test your solution and audit both in one workspace. Check sample answers, integer bounds and runtime estimates, then ask Gemini to review your reasoning.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              href="/audit"
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 px-5 py-2.5 text-sm font-semibold text-white transition-colors"
            >
              <span>Open Workspace</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/audit?demo=demo-broken-array-sum"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 px-5 py-2.5 text-sm font-semibold text-slate-200 transition-colors"
            >
              <FlaskConical className="h-4 w-4 text-indigo-400" />
              <span>Try Demo</span>
            </Link>
            <Link href="/playground" className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 px-5 py-2.5 text-sm font-semibold text-slate-200">
              <span className="font-mono text-indigo-300">&lt;/&gt;</span> Coding starter
            </Link>
            {health && (
              <div className="inline-flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2 text-xs text-slate-300">
                <span
                  className={`h-2 w-2 rounded-full ${
                    health.aiConfigured ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                />
                <span>
                  {health.aiConfigured
                    ? `Gemini configured (${health.model})`
                    : 'Deterministic Mode (No GEMINI_API_KEY)'}
                </span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Hybrid Architecture */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-semibold text-stone-900">Hybrid Validation Architecture</h2>
            <p className="text-sm text-slate-400">
              AI findings are strictly separated from programmatically verified deterministic checks.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-emerald-500/25 bg-[#ffffff] p-6 space-y-3">
            <div className="flex items-center gap-2.5 text-emerald-400 font-semibold">
              <Cpu className="h-5 w-5" />
              <span>1. Deterministic Validation Engine</span>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed">
              Independent TypeScript analyzers execute without trusting LLM math. Every finding is
              tagged <code className="text-emerald-300 font-mono text-xs">programmatically_verified</code>.
            </p>
            <ul className="space-y-2 text-xs text-slate-300 pt-1">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                <span>Asymptotic Complexity &amp; Operation Budget Checker (O(1) to O(n!))</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                <span>BigInt Numeric Safety &amp; 32-bit/64-bit Overflow Detection</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                <span>Built-in Reference Sample Evaluators (7 supported problem families)</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                <span>Transparent Weighted Quality Scoring &amp; Publication Gate</span>
              </li>
            </ul>
          </div>

          <div className="rounded-xl border border-indigo-500/25 bg-[#ffffff] p-6 space-y-3">
            <div className="flex items-center gap-2.5 text-indigo-400 font-semibold">
              <Sparkles className="h-5 w-5" />
              <span>2. AI Semantic Auditing Service</span>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed">
              Server-side Gemini analysis with Zod schema validation and prompt-injection isolation.
              Tagged <code className="text-indigo-300 font-mono text-xs">ai_inferred</code>.
            </p>
            <ul className="space-y-2 text-xs text-slate-300 pt-1">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-indigo-400 shrink-0" />
                <span>Statement Ambiguity, Undefined Variables &amp; Notation Checks</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-indigo-400 shrink-0" />
                <span>Codeforces-Style Difficulty Calibration &amp; Concept Mapping</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-indigo-400 shrink-0" />
                <span>Editorial Proof Gaps &amp; Reference Solution Alignment</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-indigo-400 shrink-0" />
                <span>Adversarial Test Case &amp; Unintended Solution-Path Detection</span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Three-Step Workflow */}
      <section className="space-y-4">
        <h2 className="text-xl font-semibold text-stone-900">Three-Step QA Workflow</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            {
              step: '01',
              title: 'Submit Problem Package',
              desc: 'Enter statement, constraints, samples, reference solution, editorial, and test-gen notes — or load a preset demo.',
              icon: FileCode2,
            },
            {
              step: '02',
              title: 'Run Hybrid Audit',
              desc: 'Deterministic validators verify bounds, complexity, and samples while Gemini audits statement clarity, editorial, and difficulty.',
              icon: BarChart3,
            },
            {
              step: '03',
              title: 'Fix & Re-Audit',
              desc: 'Review evidence-backed findings, approve individual corrections, re-run the audit, and compare before-and-after scores.',
              icon: Layers,
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="rounded-xl border border-slate-800 bg-[#ffffff] p-5 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-indigo-400">STEP {item.step}</span>
                  <Icon className="h-4 w-4 text-slate-400" />
                </div>
                <h3 className="font-semibold text-stone-900">{item.title}</h3>
                <p className="text-xs text-slate-400 leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Preloaded Demo Scenarios */}
      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-semibold text-stone-900">Interactive Demo Scenarios</h2>
          <p className="text-sm text-slate-400">
            Test the deterministic and hybrid engines immediately with curated problem packages.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {DEMO_PROBLEMS.map((demo) => (
            <Link
              key={demo.id}
              href={`/audit?demo=${demo.id}`}
              className="group rounded-xl border border-slate-800 bg-[#ffffff] hover:border-indigo-500/50 p-5 flex flex-col justify-between transition-colors"
            >
              <div className="space-y-2">
                <div className="text-xs font-medium text-indigo-400">{demo.badge}</div>
                <h3 className="font-semibold text-stone-900 group-hover:text-indigo-300 transition-colors">
                  {demo.problem.title}
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed">{demo.shortDescription}</p>
              </div>
              <div className="pt-4 flex items-center gap-1.5 text-xs font-medium text-indigo-400">
                <Terminal className="h-3.5 w-3.5" />
                <span>Open in Workspace</span>
                <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* About & Contest Integrity */}
      <section id="about" className="rounded-xl border border-slate-800 bg-[#f4eee4] p-6 space-y-3">
        <div className="flex items-center gap-2 text-indigo-300 font-semibold">
          <Scale className="h-5 w-5" />
          <span>Competitive Programming Ecosystem &amp; Contest Integrity</span>
        </div>
        <p className="text-sm text-slate-300 leading-relaxed">
          JudgeLens AI is engineered exclusively for problem setters, coordinators, and contest
          reviewers conducting pre-publication quality assurance or authorized post-contest
          retrospectives. It does not integrate with live contests, scrape private submissions, or
          provide a general-purpose solution-generating chatbot. Run Code and Submit Code send your code and input to the public Judge0 sandbox.
          Run Audit uses static checks and, when enabled, Gemini.
        </p>
        <div className="flex items-center gap-2 text-xs text-amber-300/90 pt-1">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            Audit history and drafts are stored locally in your browser&apos;s LocalStorage.
          </span>
        </div>
      </section>
    </div>
  );
}
