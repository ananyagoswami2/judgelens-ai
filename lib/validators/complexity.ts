import { AuditIssue, ComplexityCheckResult, ProblemInput } from '@/types/audit';
import { parseConstraintNumber } from './structural';

const DEFAULT_OPS_PER_SECOND = 100_000_000; // 10^8 heuristic ops/sec
const MAX_CAPPED_OPS = 1e18;

/**
 * Normalizes complexity strings into canonical forms.
 */
export function normalizeComplexity(raw?: string): string {
  if (!raw) return 'unknown';
  const s = raw.trim().toLowerCase().replace(/\s+/g, '');
  if (s === 'o(1)') return 'O(1)';
  if (s === 'o(logn)' || s === 'o(log(n))') return 'O(log n)';
  if (s === 'o(n)') return 'O(n)';
  if (s === 'o(nlogn)' || s === 'o(n*logn)' || s === 'o(nlog(n))') return 'O(n log n)';
  if (s === 'o(n^2)' || s === 'o(n²)' || s === 'o(n*n)') return 'O(n^2)';
  if (s === 'o(n^3)' || s === 'o(n³)' || s === 'o(n*n*n)') return 'O(n^3)';
  if (s === 'o(2^n)' || s === 'o(2ⁿ)') return 'O(2^n)';
  if (s === 'o(n!)') return 'O(n!)';
  return raw.trim();
}

/**
 * Attempts to infer maxN from constraints text if maxN is not explicitly provided.
 */
export function inferMaxNFromConstraints(constraints?: string): number | null {
  if (!constraints) return null;
  const patterns = [
    /(?:1|0)\s*<=?\s*n\s*<=?\s*(\d+(?:\s*\*\s*10\^\d+|\^\d+|e\d+|,\d+)*)/i,
    /\bn\s*<=?\s*(\d+(?:\s*\*\s*10\^\d+|\^\d+|e\d+|,\d+)*)/i,
    /\|s\|\s*<=?\s*(\d+(?:\s*\*\s*10\^\d+|\^\d+|e\d+|,\d+)*)/i,
  ];
  for (const pat of patterns) {
    const m = constraints.replaceAll("≤","<=").replaceAll("×","*").match(pat);
    if (m && m[1]) {
      const parsed = parseConstraintNumber(m[1]);
      if (parsed !== null && parsed > 0) return parsed;
    }
  }
  return null;
}

/**
 * Attempts to infer test case count T from constraints text.
 */
export function inferTestCasesFromConstraints(constraints?: string): number {
  if (!constraints) return 1;
  const m = constraints.replaceAll("≤","<=").replaceAll("×","*").match(/\bt\s*<=?\s*(\d+(?:\s*\*\s*10\^\d+|\^\d+|e\d+|,\d+)*)/i);
  if (m && m[1]) {
    const parsed = parseConstraintNumber(m[1]);
    if (parsed !== null && parsed >= 1) return parsed;
  }
  return 1;
}

/**
 * Computes approximate operation count for a single test case of size n,
 * capped safely at MAX_CAPPED_OPS to avoid Infinity/NaN issues.
 */
export function estimateOperationsForN(n: number, canonicalComplexity: string): number | null {
  if (n <= 0 || !Number.isFinite(n)) return null;

  switch (canonicalComplexity) {
    case 'O(1)':
      return 1;
    case 'O(log n)':
      return Math.max(1, Math.ceil(Math.log2(n)));
    case 'O(n)':
      return n;
    case 'O(n log n)':
      return Math.min(MAX_CAPPED_OPS, Math.ceil(n * Math.max(1, Math.log2(n))));
    case 'O(n^2)': {
      const sq = n * n;
      return !Number.isFinite(sq) || sq > MAX_CAPPED_OPS ? MAX_CAPPED_OPS : sq;
    }
    case 'O(n^3)': {
      const cube = n * n * n;
      return !Number.isFinite(cube) || cube > MAX_CAPPED_OPS ? MAX_CAPPED_OPS : cube;
    }
    case 'O(2^n)': {
      if (n >= 60) return MAX_CAPPED_OPS;
      return Math.min(MAX_CAPPED_OPS, Math.pow(2, n));
    }
    case 'O(n!)': {
      if (n >= 20) return MAX_CAPPED_OPS;
      let fact = 1;
      for (let i = 2; i <= n; i++) {
        fact *= i;
        if (fact >= MAX_CAPPED_OPS) return MAX_CAPPED_OPS;
      }
      return fact;
    }
    default:
      return null;
  }
}

export function formatOpCount(ops: number): string {
  if (ops >= MAX_CAPPED_OPS) return '> 1.00e+18 (capped)';
  if (ops >= 1e6) return ops.toExponential(2);
  return ops.toLocaleString('en-US');
}

export function analyzeComplexity(
  problem: ProblemInput,
  opsPerSecond: number = DEFAULT_OPS_PER_SECOND
): { result: ComplexityCheckResult; issues: AuditIssue[] } {
  const issues: AuditIssue[] = [];
  const canonical = normalizeComplexity(problem.expectedTimeComplexity);
  const maxN = problem.maxN ?? inferMaxNFromConstraints(problem.constraints);
  const testCases = problem.testCasesCount ?? inferTestCasesFromConstraints(problem.constraints);
  const aggregateN = problem.aggregateMaxN ?? null;

  const timeLimitSec = Math.max(0.001, (problem.timeLimitMs || 1000) / 1000);
  const operationBudget = Math.round(opsPerSecond * timeLimitSec);
  const heuristicDisclaimer =
    'Operation estimates are heuristic approximations based on asymptotic growth and a configurable operation budget, not measured execution times.';

  if (maxN === null || canonical === 'unknown') {
    return {
      result: {
        assessed: false,
        maxN,
        testCases,
        aggregateN,
        complexity: canonical,
        estimatedOperations: 'Not assessed',
        estimatedOperationsNumeric: null,
        operationBudget,
        riskLevel: 'not_assessed',
        assumptions: [
          maxN === null ? 'Maximum input size (n) could not be determined.' : `n = ${maxN}`,
          canonical === 'unknown'
            ? 'Expected time complexity was not specified.'
            : `Complexity = ${canonical}`,
        ],
        explanation:
          'Provide both expected time complexity and maximum input size (either in constraints or numeric hints) to run deterministic complexity analysis.',
        heuristicDisclaimer,
      },
      issues,
    };
  }

  // If aggregateMaxN is supplied (e.g., sum of n across all test cases <= 2*10^5),
  // compute using aggregateN for linear/nlogn or worst-case single test for superlinear.
  const perCaseOps = estimateOperationsForN(maxN, canonical);
  if (perCaseOps === null) {
    return {
      result: {
        assessed: false,
        maxN,
        testCases,
        aggregateN,
        complexity: canonical,
        estimatedOperations: 'Unsupported notation',
        estimatedOperationsNumeric: null,
        operationBudget,
        riskLevel: 'not_assessed',
        assumptions: [`Custom complexity notation "${canonical}" is not in the deterministic table.`],
        explanation: `Deterministic complexity checker supports O(1), O(log n), O(n), O(n log n), O(n^2), O(n^3), O(2^n), and O(n!).`,
        heuristicDisclaimer,
      },
      issues,
    };
  }

  let totalOps: number;
  const assumptions: string[] = [
    `Heuristic budget: ${opsPerSecond.toExponential(0)} ops/sec * ${timeLimitSec}s = ${formatOpCount(operationBudget)} ops`,
  ];

  if (aggregateN !== null && aggregateN > 0) {
    const full = Math.min(testCases, Math.floor(aggregateN / maxN));
    const remaining = full < testCases ? aggregateN % maxN : 0;
    // Constant and logarithmic work is incurred per case even with a sum cap.
    totalOps = Math.min(MAX_CAPPED_OPS, canonical === "O(1)" || canonical === "O(log n)"
      ? perCaseOps * Math.min(testCases, aggregateN)
      : full * perCaseOps + (estimateOperationsForN(remaining, canonical) ?? 0));
    assumptions.push("Estimated upper bound with sum(n) <= " + aggregateN + " and at most " + testCases + " cases.");
  } else {
    totalOps = Math.min(MAX_CAPPED_OPS, perCaseOps * testCases);
    assumptions.push(
      `Assumed maxN = ${maxN.toLocaleString('en-US')} across ${testCases} test case(s) (no aggregate sum cap provided).`
    );
  }

  const ratio = totalOps / operationBudget;
  let riskLevel: ComplexityCheckResult['riskLevel'] = 'safe';
  if (ratio > 10) {
    riskLevel = 'critical';
  } else if (ratio > 1) {
    riskLevel = 'high_risk';
  } else if (ratio > 0.3) {
    riskLevel = 'borderline';
  }

  const formattedOps = formatOpCount(totalOps);
  const explanation = `Estimated ~${formattedOps} operations for ${canonical} with n=${maxN.toLocaleString('en-US')} and T=${testCases} against a heuristic budget of ${formatOpCount(operationBudget)} ops (${problem.timeLimitMs} ms).`;

  if (riskLevel === 'critical' || riskLevel === 'high_risk') {
    issues.push({
      id: 'det-complexity-tle-risk',
      category: 'constraints_complexity',
      severity: riskLevel === 'critical' ? 'critical' : 'high',
      title: `Estimated ${canonical} work exceeds heuristic budget at n = ${maxN.toLocaleString('en-US')}`,
      evidence: `Estimated ~${formattedOps} operations vs heuristic budget of ${formatOpCount(operationBudget)} ops (${problem.timeLimitMs} ms).`,
      explanation: `${explanation} ${heuristicDisclaimer}`,
      impact: 'The intended reference solution is likely to receive Time Limit Exceeded (TLE) on maximal test cases.',
      recommendation:
        'Either optimize the intended algorithm (e.g., from O(n^2) to O(n log n) or O(n)), reduce maxN in constraints, or increase the time limit if appropriate.',
      source: 'deterministic',
      verificationStatus: 'programmatically_verified',
    });
  } else if (riskLevel === 'borderline') {
    issues.push({
      id: 'det-complexity-borderline',
      category: 'constraints_complexity',
      severity: 'medium',
      title: `Borderline time budget for ${canonical} at n = ${maxN.toLocaleString('en-US')}`,
      evidence: `Estimated ~${formattedOps} operations (${Math.round(ratio * 100)}% of heuristic budget).`,
      explanation: `${explanation} Constant factors or slower languages (e.g., Python) could approach the time limit.`,
      impact: 'Intended solutions with high constant factors may face tight TLE margins.',
      recommendation: 'Verify constant factors or consider increasing the time limit slightly (e.g., to 2000 ms).',
      source: 'deterministic',
      verificationStatus: 'programmatically_verified',
    });
  }

  return {
    result: {
      assessed: true,
      maxN,
      testCases,
      aggregateN,
      complexity: canonical,
      estimatedOperations: formattedOps,
      estimatedOperationsNumeric: totalOps,
      operationBudget,
      riskLevel,
      assumptions,
      explanation,
      heuristicDisclaimer,
    },
    issues,
  };
}
