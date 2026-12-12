import type { AuditReport, PublicationStatus } from '@/types/audit';

export const publicationLabels: Record<PublicationStatus, string> = {
  passed: 'Passed',
  needs_improvement: 'Needs Improvement',
  partially_verified: 'Partially Verified',
  blocked: 'Blocked',
};

type Evidence = Pick<AuditReport, 'issues' | 'categoryAssessments' | 'aiAvailable'>;

export function assessPublication({issues, categoryAssessments, aiAvailable}: Evidence) {
  function verdict(publicationStatus: PublicationStatus, publicationReadinessReason: string) {
    return { publicationStatus, publicationReady: publicationStatus === 'passed', publicationReadinessReason };
  }

  // Only exact checks can establish a contradiction. Budget estimates and static
  // code patterns are actionable risks, even when their arithmetic is verified.
  const blockers = issues.filter(i => i.severity === 'critical' && i.source === 'deterministic'
    && i.verificationStatus === 'programmatically_verified'
    && (i.category === 'sample_correctness' || i.id === 'det-struct-minmax-contradiction'
      || i.id.startsWith('det-struct-text-range-')));
  if (blockers.length) {
    return verdict('blocked', `${blockers.length} programmatically verified critical issue(s). ${blockers[0].title}. Review the evidence before publishing.`);
  }

  const missing = categoryAssessments.filter(c => c.status === 'not_assessed');
  const coreMissing = missing.filter(c => ['sample_correctness','constraints_complexity'].includes(c.category));
  const findings = issues.filter(i => !/^det-struct-(nosamples|empty-sample-)/.test(i.id));
  const urgent = findings.find(i => i.severity === 'critical' || i.severity === 'high');
  const finding = urgent ?? findings[0];
  const failed = categoryAssessments.find(c => c.status === 'fail');
  const warning = categoryAssessments.find(c => c.status === 'warning');
  if (failed || urgent || (!missing.length && (finding || warning))) {
    const focus = finding ? (finding.source === 'ai' ? 'Review the AI suggestion — ' : 'Review the finding — ') + finding.title
      : 'Review ' + (failed ?? warning)?.label;
    return verdict('needs_improvement', focus + (missing.length ? '. Some checks remain unassessed.' : '.'));
  }
  if (missing.length || !aiAvailable || new Set(categoryAssessments.map(c => c.category)).size < 8) {
    const steps: string[] = [];
    if (coreMissing.some(c => c.category === 'sample_correctness')) steps.push('Provide complete samples and select a supported problem family.');
    if (coreMissing.some(c => c.category === 'constraints_complexity')) steps.push('Add a maximum input size and supported time complexity.');
    if (!aiAvailable) steps.push('Only deterministic checks ran. Use live AI for semantic checks.');
    else if (missing.length) steps.push('Unassessed checks include ' + missing.map(c=>c.label).join(', ') + '.');
    if (finding || warning) steps.push('Review the additional findings.');
    return verdict('partially_verified', steps.join(' ') || 'Some checks were not recorded.');
  }
  return verdict('passed', 'All assessed categories passed. No unresolved findings.');
}

export function refreshPublication(report: AuditReport): AuditReport {
  const summary = report.aiAvailable ? report.summary :
    report.summary.replace('Critical issues block publication.', 'Semantic assessment was skipped.');
  return {...report, ...assessPublication(report), summary};
}
