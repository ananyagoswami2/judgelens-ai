import { describe, it, expect, vi, afterEach } from 'vitest';
import { analyzeComplexity, estimateOperationsForN } from '@/lib/validators/complexity';
import { analyzeNumericSafety } from '@/lib/validators/numeric-safety';
import { evaluateSampleForFamily, verifySamples } from '@/lib/validators/samples';
import { computeQualityScoring } from '@/lib/scoring';
import { AIResponseSchema } from '@/lib/ai/schemas';
import { runGeminiAudit } from '@/lib/ai/client';
import { performFullAudit, runDeterministicBundle } from '@/lib/audit-service';
import { DEMO_PROBLEMS } from '@/lib/demo-data';
import { ProblemInput } from '@/types/audit';

const baseProblem: ProblemInput = {
  title: 'Test Problem',
  statement: 'Compute something.',
  inputFormat: 'n followed by n integers',
  outputFormat: 'single integer',
  constraints: '1 <= n <= 100',
  timeLimitMs: 1000,
  memoryLimitMb: 256,
  proposedDifficulty: 1000,
  expectedTimeComplexity: 'O(n)',
  programmingLanguage: 'cpp',
  samples: [{ id: 's1', input: '3\n1 2 3', expectedOutput: '6' }],
  problemFamily: 'array_sum',
};

describe('JudgeLens AI Deterministic & Audit Engine', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('1. Detects critical complexity bottleneck for n = 200000 with O(n^2)', () => {
    const demo2 = DEMO_PROBLEMS[1].problem;
    const { result, issues } = analyzeComplexity(demo2);
    expect(result.assessed).toBe(true);
    expect(result.maxN).toBe(200000);
    expect(result.estimatedOperationsNumeric).toBe(40_000_000_000);
    expect(result.riskLevel).toBe('critical');
    expect(issues.some((i) => i.severity === 'critical' && i.verificationStatus === 'programmatically_verified')).toBe(
      true
    );
  });

  it('caps extremely large exponential/factorial operations safely', () => {
    expect(estimateOperationsForN(100, 'O(2^n)')).toBe(1e18);
    expect(estimateOperationsForN(25, 'O(n!)')).toBe(1e18);
  });

  it('2. Detects array sum exceeding signed 32-bit integer range using BigInt', () => {
    const demo1 = DEMO_PROBLEMS[0].problem;
    const { result, issues } = analyzeNumericSafety(demo1);
    expect(result.assessed).toBe(true);
    expect(result.exceedsInt32).toBe(true);
    expect(result.estimatedMaxSum).toBe('100000000000000'); // 10^5 * 10^9
    expect(result.codeRiskDetected).toBe(true);
    expect(issues.some((i) => i.id === 'det-numeric-int32-overflow' && i.severity === 'critical')).toBe(true);
  });

  it('3. Detects incorrect expected sample output deterministically', () => {
    const demo1 = DEMO_PROBLEMS[0].problem;
    const { summary, issues } = verifySamples(demo1);
    expect(summary.familySupported).toBe(true);
    expect(summary.verifiedCount).toBe(1);
    expect(summary.mismatchCount).toBe(1);
    expect(summary.results[1].status).toBe('verified_mismatch');
    expect(summary.results[1].computedOutput).toBe('3000000000');
    expect(issues.some((i) => i.severity === 'critical' && i.verificationStatus === 'programmatically_verified')).toBe(
      true
    );
  });

  it('supports additional built-in problem families deterministically', () => {
    expect(evaluateSampleForFamily('two_sum_existence', '4 9\n2 7 11 15')).toEqual({ ok: true, output: 'YES' });
    expect(evaluateSampleForFamily('binary_search', '5 7\n1 3 5 7 9')).toEqual({ ok: true, output: '3' });
    expect(evaluateSampleForFamily('gcd', '48 18')).toEqual({ ok: true, output: '6' });
    expect(evaluateSampleForFamily('koko_eating_bananas', '4 8\n3 6 7 11')).toEqual({ ok: true, output: '4' });
    expect(evaluateSampleForFamily('max_subarray_sum', '5\n-2 1 -3 4 -1')).toEqual({ ok: true, output: '4' });
    expect(evaluateSampleForFamily('array_min_max', '4\n5 -2 9 1')).toEqual({ ok: true, output: '-2 9' });
  });

  it('4 & 5. Marks missing editorial and missing test-generation info as not_assessed', () => {
    const incomplete: ProblemInput = {
      ...baseProblem,
      editorial: '',
      testGenerationInfo: '',
    };
    const scoring = computeQualityScoring(
      incomplete,
      [],
      [
        { category: 'statement_clarity', status: 'pass', explanation: 'Clear' },
        { category: 'edge_case_coverage', status: 'pass', explanation: 'Covered' },
        { category: 'difficulty_calibration', status: 'pass', explanation: 'Calibrated' },
        { category: 'unintended_solutions', status: 'pass', explanation: 'None' },
      ],
      true
    );
    const edCat = scoring.categoryAssessments.find((c) => c.category === 'editorial_quality');
    const testCat = scoring.categoryAssessments.find((c) => c.category === 'test_coverage');

    expect(edCat?.status).toBe('not_assessed');
    expect(edCat?.score).toBeNull();
    expect(testCat?.status).toBe('not_assessed');
    expect(testCat?.score).toBeNull();
    expect(scoring.auditCoverage).toBe(75); // 100 - 15 (editorial) - 10 (test_coverage)
  });

  it('6. Rejects invalid AI response via Zod schema', () => {
    const invalidPayload = {
      summary: 'Missing difficulty and assessments',
      issues: 'not-an-array',
    };
    const parsed = AIResponseSchema.safeParse(invalidPayload);
    expect(parsed.success).toBe(false);
  });

  it('7. Handles missing GEMINI_API_KEY gracefully while preserving deterministic results', async () => {
    vi.stubEnv('GEMINI_API_KEY', '');
    const demo1 = DEMO_PROBLEMS[0].problem;
    const report = await performFullAudit(demo1);

    expect(report.aiAvailable).toBe(false);
    expect(report.mode).toBe('deterministic_only_fallback');
    expect(report.aiErrorNotice).toContain('GEMINI_API_KEY');
    expect(report.deterministic.numericSafety.exceedsInt32).toBe(true);
    expect(report.deterministic.samples.mismatchCount).toBe(1);
    expect(report.publicationReady).toBe(false);
  });

  it('8. Handles AI request timeout gracefully', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'fake-key-for-timeout-test');
    vi.stubGlobal('fetch', (_url:string, init:RequestInit) => new Promise((_,reject) =>
      init.signal?.addEventListener('abort', () => reject(new Error('aborted')), {once:true})));
    const det = runDeterministicBundle(baseProblem);
    // Pass 1ms timeout to trigger timeout path deterministically without waiting
    const res = await runGeminiAudit(baseProblem, det, { timeoutMs: 1 });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.reason).toBe('timeout');
    }
  });

  it('9. Marks unsupported / auto_none sample verification family as unverified', () => {
    const unsupported: ProblemInput = {
      ...baseProblem,
      problemFamily: 'auto_none',
    };
    const { summary } = verifySamples(unsupported);
    expect(summary.familySupported).toBe(false);
    expect(summary.verifiedCount).toBe(0);
    expect(summary.results[0].status).toBe('unverified');
    expect(summary.results[0].verificationStatus).toBe('unverified');
  });

  it('10. Prevents publication readiness when a critical verified issue exists regardless of score', () => {
    const criticalIssue = {
      id: 'det-sample-mismatch-1',
      category: 'sample_correctness' as const,
      severity: 'critical' as const,
      title: 'Sample mismatch',
      evidence: 'Expected 10, got 11',
      explanation: 'Mismatch',
      impact: 'WA',
      recommendation: 'Fix',
      source: 'deterministic' as const,
      verificationStatus: 'programmatically_verified' as const,
    };
    const scoring = computeQualityScoring(
      { ...baseProblem, editorial: 'Valid editorial', testGenerationInfo: 'Strong tests' },
      [criticalIssue],
      [],
      true
    );
    expect(scoring.qualityScore).toBeGreaterThan(70); // Only 15% category impacted
    expect(scoring.publicationReady).toBe(false);
    expect(scoring.publicationReadinessReason).toContain('programmatically verified critical issue');
  });
});
