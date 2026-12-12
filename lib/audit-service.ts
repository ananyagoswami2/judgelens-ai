import {
  AuditIssue,
  AuditReport,
  DeterministicAuditBundle,
  DifficultyEstimate,
  ProblemInput,
  SuggestedCorrection,
  SuggestedTest,
} from '@/types/audit';
import { validateStructure } from './validators/structural';
import { analyzeComplexity } from './validators/complexity';
import { analyzeNumericSafety } from './validators/numeric-safety';
import { verifySamples } from './validators/samples';
import { runGeminiAudit } from './ai/client';
import { computeQualityScoring } from './scoring';

const SEVERITY_ORDER: Record<AuditIssue['severity'], number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
};

export function runDeterministicBundle(problem: ProblemInput): DeterministicAuditBundle {
  const structural = validateStructure(problem);
  const complexity = analyzeComplexity(problem);
  const numericSafety = analyzeNumericSafety(problem);
  const samples = verifySamples(problem);

  const issues: AuditIssue[] = [
    ...structural.issues,
    ...complexity.issues,
    ...numericSafety.issues,
    ...samples.issues,
  ];

  return {
    structural: structural.result,
    complexity: complexity.result,
    numericSafety: numericSafety.result,
    samples: samples.summary,
    issues,
  };
}

function deduplicateAndSortIssues(
  deterministicIssues: AuditIssue[],
  aiIssues: AuditIssue[]
): AuditIssue[] {
  const seenKeys = new Set<string>();
  const merged: AuditIssue[] = [];

  for (const issue of deterministicIssues) {
    const key = `${issue.category}:${issue.title.toLowerCase().slice(0, 40)}`;
    seenKeys.add(key);
    merged.push(issue);
  }

  for (const ai of aiIssues) {
    // Enforce server-side trust boundary: AI issues can never claim programmatic verification
    const sanitized: AuditIssue = {
      ...ai,
      source: 'ai',
      verificationStatus:
        ai.verificationStatus === 'programmatically_verified'
          ? 'ai_inferred'
          : ai.verificationStatus || 'ai_inferred',
    };
    const key = `${sanitized.category}:${sanitized.title.toLowerCase().slice(0, 40)}`;
    const isDuplicateOfDet = deterministicIssues.some(
      (d) =>
        d.category === sanitized.category &&
        (d.title.toLowerCase().includes('overflow') &&
          sanitized.title.toLowerCase().includes('overflow'))
    );
    if (!seenKeys.has(key) && !isDuplicateOfDet) {
      seenKeys.add(key);
      merged.push(sanitized);
    }
  }

  return merged.sort((a, b) => {
    const sevDiff = SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity];
    if (sevDiff !== 0) return sevDiff;
    if (a.source !== b.source) return a.source === 'deterministic' ? -1 : 1;
    return 0;
  });
}

function buildFallbackDifficulty(problem: ProblemInput): DifficultyEstimate {
  const proposed = problem.proposedDifficulty ?? null;
  return {
    estimatedMin: proposed ?? 800,
    estimatedMax: proposed ? Math.min(3500, proposed + 200) : 1200,
    confidence: 'low',
    justification:
      'AI semantic difficulty estimation is unavailable. Showing a fallback placeholder range based on proposed difficulty (not an AI or official Codeforces rating).',
    concepts: problem.intendedAlgorithm ? [problem.intendedAlgorithm] : [],
    proposedDifficulty: proposed,
    deltaFromProposed: proposed ? 0 : null,
    disclaimer:
      'Fallback estimate only (not an official Codeforces rating). Configure GEMINI_API_KEY for AI difficulty calibration.',
  };
}

function buildDeterministicFallbackTests(
  problem: ProblemInput,
  det: DeterministicAuditBundle
): SuggestedTest[] {
  const tests: SuggestedTest[] = [];
  if (problem.problemFamily === "array_sum" && det.numericSafety.exceedsInt32 && det.numericSafety.maxN && det.numericSafety.maxElementValue) {
    tests.push({
      input: `${Math.min(5, det.numericSafety.maxN)}\n${Array(Math.min(5, det.numericSafety.maxN))
        .fill('1000000000')
        .join(' ')}`,
      expectedOutput: null,
      targetMisconception: '32-bit integer overflow in accumulator',
      explanation:
        'Tests whether the solution overflows signed 32-bit `int` when summing large elements.',
      constraintCompliant: false,
      verificationStatus: 'unverified',
    });
  }
  if (det.complexity.riskLevel === 'critical' || det.complexity.riskLevel === 'high_risk') {
    tests.push({
      input: `Maximal stress case with n = ${det.complexity.maxN ?? 200000}`,
      expectedOutput: null,
      targetMisconception: `Quadratic/suboptimal ${det.complexity.complexity} TLE bottleneck`,
      explanation: `Maximal input size n = ${det.complexity.maxN} exposes solutions exceeding the ${problem.timeLimitMs}ms time limit.`,
      constraintCompliant: false,
      verificationStatus: 'unverified',
    });
  }
  return tests;
}

function buildDeterministicFallbackCorrections(
  problem: ProblemInput,
  det: DeterministicAuditBundle
): SuggestedCorrection[] {
  const corrections: SuggestedCorrection[] = [];
  for (const item of det.samples.results) {
    if (item.status === 'verified_mismatch' && item.computedOutput) {
      corrections.push({
        id: `corr-sample-${item.index}`,
        field: `samples[${item.index - 1}].expectedOutput`,
        originalText: item.expectedOutput,
        revisedText: item.computedOutput,
        reason: `Deterministic reference evaluator computed "${item.computedOutput}" instead of "${item.expectedOutput}".`,
      });
    }
  }
  if (det.numericSafety.exceedsInt32 && problem.outputFormat && !/64-bit|long long/i.test(problem.outputFormat)) {
    corrections.push({
      id: 'corr-output-64bit',
      field: 'outputFormat',
      originalText: problem.outputFormat,
      revisedText: `${problem.outputFormat.trim()} Note: the answer may exceed the 32-bit integer range; use 64-bit integers.`,
      reason: 'Deterministic numeric safety check confirmed worst-case sum exceeds 2^31 - 1.',
    });
  }
  return corrections;
}

export async function performFullAudit(
  problem: ProblemInput,
  options?: { forceDemoFallback?: boolean; aiTimeoutMs?: number }
): Promise<AuditReport> {
  const deterministic = runDeterministicBundle(problem);
  const aiResult = options?.forceDemoFallback
    ? ({
        ok: false,
        reason: 'missing_api_key',
        error: 'Demo fallback mode requested; AI semantic call skipped.',
      } as const)
    : await runGeminiAudit(problem, deterministic, { timeoutMs: options?.aiTimeoutMs });

  const aiAvailable = aiResult.ok;
  const aiErrorNotice = aiResult.ok
    ? undefined
    : `Semantic AI analysis unavailable (${aiResult.error}). Deterministic validation results are preserved below.`;

  const aiIssues: AuditIssue[] = aiResult.ok
    ? aiResult.data.issues.map((i, idx) => ({
        ...i,
        id: `ai-${idx + 1}`,
        source: 'ai',
        verificationStatus: 'ai_inferred',
      }))
    : [];

  const mergedIssues = deduplicateAndSortIssues(deterministic.issues, aiIssues);

  const aiAssessments = aiResult.ok ? aiResult.data.categoryAssessments : [];
  const scoring = computeQualityScoring(problem, mergedIssues, aiAssessments, aiAvailable);

  const proposed = problem.proposedDifficulty ?? null;
  let difficulty: DifficultyEstimate;
  if (aiResult.ok) {
    const mid = Math.round((aiResult.data.difficulty.estimatedMin + aiResult.data.difficulty.estimatedMax) / 2);
    difficulty = {
      estimatedMin: Math.min(aiResult.data.difficulty.estimatedMin, aiResult.data.difficulty.estimatedMax),
      estimatedMax: Math.max(aiResult.data.difficulty.estimatedMin, aiResult.data.difficulty.estimatedMax),
      confidence: aiResult.data.difficulty.confidence,
      justification: aiResult.data.difficulty.justification,
      concepts: aiResult.data.difficulty.concepts,
      proposedDifficulty: proposed,
      deltaFromProposed: proposed != null ? mid - proposed : null,
      disclaimer:
        'AI-estimated Codeforces-style difficulty range based on algorithmic concepts and complexity; not an official Codeforces rating.',
    };
  } else {
    difficulty = buildFallbackDifficulty(problem);
  }

  const suggestedTests: SuggestedTest[] = aiResult.ok
    ? aiResult.data.suggestedTests.map((t) => ({
        ...t,
        constraintCompliant: false,
        verificationStatus:
          t.verificationStatus === 'programmatically_verified' ? 'ai_inferred' : t.verificationStatus,
      }))
    : buildDeterministicFallbackTests(problem, deterministic);

  const suggestedCorrections: SuggestedCorrection[] = aiResult.ok
    ? aiResult.data.suggestedCorrections.map((c, idx) => ({
        id: `corr-ai-${idx + 1}`,
        field: c.field,
        originalText: c.originalText,
        revisedText: c.revisedText,
        reason: c.reason,
      }))
    : buildDeterministicFallbackCorrections(problem, deterministic);

  const limitations: string[] = [
    'Complexity operation estimates are heuristic approximations and not measured judge execution times.',
    'Arbitrary user-submitted reference code is never executed on the server.',
    ...(aiResult.ok
      ? aiResult.data.limitations
      : ['AI semantic analysis did not run; statement clarity, editorial, and unintended solution paths were not semantically evaluated.']),
  ];

  // Ensure missing optional sections are noted in limitations
  if (!problem.editorial?.trim()) {
    limitations.push('Editorial was not provided; editorial quality was not assessed.');
  }
  if (!problem.testGenerationInfo?.trim()) {
    limitations.push('Test-generation information was not provided; test coverage was not assessed.');
  }

  const criticalCount = mergedIssues.filter((i) => i.severity === 'critical').length;
  const highCount = mergedIssues.filter((i) => i.severity === 'high').length;
  const mediumCount = mergedIssues.filter((i) => i.severity === 'medium').length;
  const lowCount = mergedIssues.filter((i) => i.severity === 'low').length;
  const verifiedCount = mergedIssues.filter(
    (i) => i.verificationStatus === 'programmatically_verified'
  ).length;
  const aiSuggestedCount = mergedIssues.filter((i) => i.source === 'ai').length;

  const summary = aiResult.ok
    ? aiResult.data.summary
    : `Deterministic audit completed for "${problem.title}". Found ${deterministic.issues.length} deterministic finding(s). Semantic assessment was skipped.`;

  return {
    id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    problemTitle: problem.title,
    createdAt: new Date().toISOString(),
    mode: options?.forceDemoFallback ? 'curated_demo' : aiResult.ok ? 'live_ai_plus_deterministic' : 'deterministic_only_fallback',
    aiAvailable,
    aiErrorNotice,
    qualityScore: scoring.qualityScore,
    auditCoverage: scoring.auditCoverage,
    publicationStatus: scoring.publicationStatus,
    publicationReady: scoring.publicationReady,
    publicationReadinessReason: scoring.publicationReadinessReason,
    summary,
    difficulty,
    categoryAssessments: scoring.categoryAssessments,
    issues: mergedIssues,
    suggestedTests,
    suggestedCorrections,
    deterministic,
    limitations: Array.from(new Set(limitations)),
    stats: {
      criticalCount,
      highCount,
      mediumCount,
      lowCount,
      verifiedCount,
      aiSuggestedCount,
      totalIssues: mergedIssues.length,
    },
  };
}
