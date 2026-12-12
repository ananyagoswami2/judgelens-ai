import { assessPublication } from './publication';
import { analyzeComplexity } from './validators/complexity';
import { verifySamples } from './validators/samples';
import {
  AuditCategory,
  AuditIssue,
  CategoryAssessment,
  IssueSeverity,
  ProblemInput,
} from '@/types/audit';

export const CATEGORY_WEIGHTS: Record<AuditCategory, { label: string; weight: number }> = {
  statement_clarity: { label: 'Statement Clarity', weight: 15 },
  constraints_complexity: { label: 'Constraints & Complexity', weight: 20 },
  sample_correctness: { label: 'Sample Correctness', weight: 15 },
  editorial_quality: { label: 'Editorial Quality', weight: 15 },
  edge_case_coverage: { label: 'Edge-Case Coverage', weight: 10 },
  test_coverage: { label: 'Test Coverage', weight: 10 },
  difficulty_calibration: { label: 'Difficulty Calibration', weight: 10 },
  unintended_solutions: { label: 'Unintended Solution Paths', weight: 5 },
};

export const SEVERITY_DEDUCTIONS: Record<IssueSeverity, number> = {
  critical: 45,
  high: 25,
  medium: 12,
  low: 5,
};

/**
 * Determines which categories can be assessed given the supplied problem fields
 * and whether AI semantic analysis ran.
 */
export function determineAssessedCategories(
  problem: ProblemInput,
  aiAvailable: boolean
): Set<AuditCategory> {
  const assessed = new Set<AuditCategory>();

  // Constraints & complexity + sample correctness can be assessed deterministically
  if (analyzeComplexity(problem).result.assessed) {
    assessed.add('constraints_complexity');
  }
  const samples = verifySamples(problem).summary;
  if (samples.totalSamples && samples.verifiedCount + samples.mismatchCount === samples.totalSamples) {
    assessed.add('sample_correctness');
  }

  if (aiAvailable) {
    assessed.add('statement_clarity');
    assessed.add('edge_case_coverage');
    assessed.add('unintended_solutions');
    if (problem.editorial?.trim()) {
      assessed.add('editorial_quality');
    }
    if (problem.testGenerationInfo?.trim()) {
      assessed.add('test_coverage');
    }
    if (problem.proposedDifficulty != null) {
      assessed.add('difficulty_calibration');
    }
  }

  return assessed;
}

export function computeQualityScoring(
  problem: ProblemInput,
  issues: AuditIssue[],
  aiAssessments: Array<{ category: AuditCategory; status: CategoryAssessment['status']; explanation: string }>,
  aiAvailable: boolean
): {
  qualityScore: number;
  auditCoverage: number;
  categoryAssessments: CategoryAssessment[];
  publicationStatus: import('@/types/audit').PublicationStatus;
  publicationReady: boolean;
  publicationReadinessReason: string;
} {
  const assessedCategories = determineAssessedCategories(problem, aiAvailable);
  const aiMap = new Map(aiAssessments.map((a) => [a.category, a]));

  const categoryAssessments: CategoryAssessment[] = [];
  let weightedScoreSum = 0;
  let assessedWeightSum = 0;
  const totalWeight = 100;

  (Object.keys(CATEGORY_WEIGHTS) as AuditCategory[]).forEach((cat) => {
    const meta = CATEGORY_WEIGHTS[cat];
    const isAssessed = assessedCategories.has(cat);
    const catIssues = issues.filter((i) => i.category === cat && i.source === "deterministic");
    const aiEntry = aiMap.get(cat);

    const measured = cat === "constraints_complexity" || cat === "sample_correctness";
    if (!isAssessed || (!measured && (!aiEntry || aiEntry.status === "not_assessed"))) {
      let reason = 'Not assessed due to missing input information.';
      if (cat === 'editorial_quality' && !problem.editorial?.trim()) {
        reason = 'Not assessed: no editorial was provided.';
      } else if (cat === 'test_coverage' && !problem.testGenerationInfo?.trim()) {
        reason = 'Not assessed: no test-generation information was provided.';
      } else if (cat === 'difficulty_calibration' && problem.proposedDifficulty == null) {
        reason = 'Not assessed: no proposed difficulty rating was provided.';
      } else if (!measured && !aiAvailable) {
        reason = 'Not assessed: AI semantic analysis is unavailable.';
      }

      categoryAssessments.push({
        category: cat,
        label: meta.label,
        status: 'not_assessed',
        score: null,
        weight: meta.weight,
        explanation: reason,
      });
      return;
    }

    if (!measured && aiEntry) {
      categoryAssessments.push({category: cat, ...meta, status: aiEntry.status, score:null, explanation:"AI assessment (unverified) — " + aiEntry.explanation});
      return;
    }
    let catScore = 100;
    for (const issue of catIssues) {
      catScore -= SEVERITY_DEDUCTIONS[issue.severity];
    }
    catScore = Math.max(0, Math.min(100, catScore));

    let status: CategoryAssessment['status'] = 'pass';
    if (catIssues.some((i) => i.severity === 'critical' || i.severity === 'high') || catScore < 60) {
      status = 'fail';
    } else if (catIssues.length > 0 || catScore < 90) {
      status = 'warning';
    }

    const explanation =
      (catIssues.length === 0
        ? `No issues detected in ${meta.label.toLowerCase()}.`
        : `${catIssues.length} issue(s) detected affecting ${meta.label.toLowerCase()}.`);

    categoryAssessments.push({
      category: cat,
      label: meta.label,
      status,
      score: catScore,
      weight: meta.weight,
      explanation,
    });

    weightedScoreSum += catScore * meta.weight;
    assessedWeightSum += meta.weight;
  });

  const qualityScore =
    assessedWeightSum > 0 ? Math.round(weightedScoreSum / assessedWeightSum) : 0;
  const auditCoverage = Math.round((categoryAssessments.reduce((sum,c) => sum + (c.status === "not_assessed" ? 0 : c.weight),0) / totalWeight) * 100);

  return {
    qualityScore,
    auditCoverage,
    categoryAssessments,
    ...assessPublication({issues, categoryAssessments, aiAvailable}),
  };
}
