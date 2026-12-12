import { publicationLabels } from './publication';
import { AuditReport } from '@/types/audit';

export function buildMarkdownReport(report: AuditReport): string {
  const lines: string[] = [];
  lines.push(`# JudgeLens AI Audit Report: ${report.problemTitle}`);
  lines.push('');
  lines.push(`- **Audit Date:** ${new Date(report.createdAt).toLocaleString()}`);
  lines.push(`- **Mode:** ${report.mode}`);
  lines.push(`- **Deterministic Quality Score:** ${report.qualityScore}/100`);
  lines.push(`- **Audit Coverage:** ${report.auditCoverage}%`);
  lines.push(
    `- **Publication Readiness:** ${publicationLabels[report.publicationStatus]} — ${report.publicationReadinessReason}`
  );
  lines.push(
    `- **${report.aiAvailable ? 'AI Difficulty Estimate' : 'Placeholder range (AI unavailable)'}:** ${report.difficulty.estimatedMin}–${report.difficulty.estimatedMax} (Confidence: ${report.difficulty.confidence})`
  );
  if (report.difficulty.proposedDifficulty != null) {
    lines.push(`- **Proposed Difficulty:** ${report.difficulty.proposedDifficulty}`);
  }
  lines.push('');
  lines.push('## Summary');
  lines.push(report.summary);
  lines.push('');
  lines.push('## Findings');
  if (report.issues.length === 0) {
    lines.push('No issues detected.');
  } else {
    report.issues.forEach((issue, idx) => {
      lines.push(
        `### ${idx + 1}. [${issue.severity.toUpperCase()}] ${issue.title} (${issue.source} • ${issue.verificationStatus})`
      );
      lines.push(`- **Category:** ${issue.category}`);
      lines.push(`- **Evidence:** ${issue.evidence}`);
      lines.push(`- **Explanation:** ${issue.explanation}`);
      lines.push(`- **Impact:** ${issue.impact}`);
      lines.push(`- **Recommendation:** ${issue.recommendation}`);
      lines.push('');
    });
  }

  if (report.suggestedCorrections.length > 0) {
    lines.push('## Recommended Corrections');
    report.suggestedCorrections.forEach((c, idx) => {
      lines.push(`### Correction ${idx + 1}: \`${c.field}\``);
      lines.push(`- **Reason:** ${c.reason}`);
      lines.push(`- **Original:** \`${c.originalText}\``);
      lines.push(`- **Revised:** \`${c.revisedText}\``);
      lines.push('');
    });
  }

  if (report.suggestedTests.length > 0) {
    lines.push('## Suggested Adversarial Test Cases');
    report.suggestedTests.forEach((t, idx) => {
      lines.push(`### Test ${idx + 1}: ${t.targetMisconception} (${t.verificationStatus})`);
      lines.push(`- **Explanation:** ${t.explanation}`);
      lines.push('```');
      lines.push(t.input);
      lines.push('```');
      if (t.expectedOutput != null) {
        lines.push(`Expected Output: \`${t.expectedOutput}\``);
      }
      lines.push('');
    });
  }

  lines.push('## Limitations');
  report.limitations.forEach((l) => lines.push(`- ${l}`));

  return lines.join('\n');
}

export function downloadFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
