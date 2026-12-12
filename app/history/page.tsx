'use client';

import React, { useEffect, useState } from 'react';
import { PublicationBadge } from '@/components/shared/PublicationBadge';
import Link from 'next/link';
import {
  History,
  Trash2,
  ExternalLink,
  HardDrive,
  FileSearch,
} from 'lucide-react';
import { AuditHistoryEntry } from '@/types/audit';
import { clearAuditHistory, deleteHistoryEntry, loadAuditHistory } from '@/lib/storage';
import { useToast } from '@/components/shared/ToastProvider';

export default function HistoryPage() {
  const { showToast } = useToast();
  const [entries, setEntries] = useState<AuditHistoryEntry[]>([]);

  useEffect(() => {
    const id = setTimeout(() => {
      setEntries(loadAuditHistory());
    }, 0);
    return () => clearTimeout(id);
  }, []);

  const handleDelete = (id: string) => {
    setEntries(deleteHistoryEntry(id));
    showToast('Deleted audit entry', 'info');
  };

  const handleClearAll = () => {
    clearAuditHistory();
    setEntries([]);
    showToast('Cleared all local audit history', 'info');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-stone-900 flex items-center gap-2.5">
            <History className="h-6 w-6 text-indigo-400" />
            <span>Audit History</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1 flex items-center gap-1.5">
            <HardDrive className="h-3.5 w-3.5 text-slate-500" />
            <span>
              All audit reports and drafts are stored locally in your browser&apos;s LocalStorage.
            </span>
          </p>
        </div>

        {entries.length > 0 && (
          <button
            type="button"
            onClick={handleClearAll}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 bg-red-950/20 hover:bg-red-950/40 px-3.5 py-2 text-xs font-medium text-red-300"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear History
          </button>
        )}
      </div>

      {entries.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-[#ffffff] p-10 text-center space-y-3">
          <FileSearch className="h-10 w-10 text-slate-600 mx-auto" />
          <div className="text-sm font-medium text-slate-300">No local audits recorded yet</div>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Run an audit on a problem or load one of the demo scenarios to see reports saved here.
          </p>
          <div className="pt-2">
            <Link
              href="/audit"
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-xs font-semibold text-white"
            >
              Start New Audit
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {entries.map((entry) => (
            <div
              key={entry.id}
              className="rounded-xl border border-slate-800 bg-[#ffffff] p-4 flex flex-wrap items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h3 className="text-sm font-semibold text-stone-900">{entry.title}</h3>
                  <PublicationBadge status={entry.report.publicationStatus} />
                </div>
                <div className="text-xs text-slate-400 flex flex-wrap items-center gap-3">
                  <span>{new Date(entry.createdAt).toLocaleString()}</span>
                  <span>•</span>
                  <span>
                    Score: <strong className="text-slate-200">{entry.qualityScore}/100</strong>
                  </span>
                  <span>•</span>
                  <span>
                    {entry.mode === "live_ai_plus_deterministic" ? "AI difficulty" : entry.mode === "curated_demo" ? "Demo placeholder" : "Fallback placeholder"}{' '}
                    <strong className="text-slate-200">
                      {entry.difficultyMin}–{entry.difficultyMax}
                    </strong>
                  </span>
                  <span>•</span>
                  <span>{entry.issueCount} issue(s)</span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Link
                  href={`/audit?historyId=${encodeURIComponent(entry.id)}`}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600/20 border border-indigo-500/40 hover:bg-indigo-600/30 px-3 py-1.5 text-xs font-medium text-indigo-300"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  View Report
                </Link>
                <button
                  type="button"
                  onClick={() => handleDelete(entry.id)}
                  className="rounded-lg border border-slate-700 bg-slate-900 hover:bg-red-950/40 hover:border-red-500/40 p-1.5 text-slate-400 hover:text-red-300"
                  aria-label="Delete report"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
