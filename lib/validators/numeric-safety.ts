import { AuditIssue, NumericSafetyResult, ProblemInput } from '@/types/audit';
import { inferMaxNFromConstraints } from './complexity';


const INT32_MAX = 2_147_483_647n;
const INT32_MIN = -2_147_483_648n;
const INT64_MAX = 9_223_372_036_854_775_807n;

/**
 * Attempts to extract maximum absolute element value from constraints text.
 */
export function inferMaxElementValueFromConstraints(constraints?: string): bigint | null {
  if (!constraints) return null;
  const text = constraints.replace(/\s+/g," ").replace(/\s*(<=?|\*|\^|≤|×)\s*/g,'$1').replaceAll(',','').replaceAll('≤','<=').replaceAll('×','*');
  const match = text.match(/(?<![\w.])(-?(?:\d+\*)?10\^\d+|-?\d+(?:e\d+)?)?<?=?\|?(?:a_?i|a\[i\]|x)\|?<=?(-?(?:\d+\*)?10\^\d+|-?\d+(?:e\d+)?)(?![\d.*^])/i);
  if (!match) return null;
  let bound = 0n;
  for (const token of [match[1], match[2]]) {
    if (!token) continue;
    const parts = token.replace('-', '').replace(/^(\d+)\*10\^/, '$1e').replace(/^10\^/, '1e').split(/e/i);
    if (parts[0].length > 128 || Number(parts[1]) > 128) return null;
    const value = BigInt(parts[0]) * 10n ** BigInt(parts[1] ?? 0);
    if (value > bound) bound = value;
  }
  return bound;
}

/**
 * Inspects C++ or Java reference code for 32-bit integer accumulator or variable risks.
 * Note: This is heuristic static pattern inspection of supplied code, clearly distinguished
 * from confirmed numeric constraint bounds.
 */
export function inspectCodeForInt32Risks(code?: string, language?: string): string[] {
  if (!code || !code.trim()) return [];
  const lang = (language || '').toLowerCase();
  const details: string[] = [];

  if (lang === 'cpp' || lang === 'c++' || (!lang && /#include\s*</.test(code))) {
    // Check for 32-bit accumulator patterns
    if (/\bint\s+(sum|ans|res|total|prod|product|cnt|dp)\b/.test(code)) {
      details.push(
        'C++ code declares 32-bit `int` accumulator/result variable (e.g., sum/ans/res/total/prod/dp).'
      );
    }
    if (/accumulate\s*\([^)]*,\s*0\s*\)/.test(code)) {
      details.push(
        'C++ `std::accumulate(..., 0)` uses 32-bit `int` initial value `0` instead of `0LL`.'
      );
    }

  } else if (lang === 'java' || (!lang && /\bpublic\s+class\b/.test(code))) {
    if (/\bint\s+(sum|ans|res|total|prod|product|cnt)\b/.test(code)) {
      details.push(
        'Java code declares 32-bit `int` accumulator/result variable (e.g., sum/ans/res/total/prod).'
      );
    }
    if (/Integer\.parseInt/.test(code) && !/\blong\b/.test(code) && !/BigInteger/.test(code)) {
      details.push('Java solution uses `Integer.parseInt` without `long` or `BigInteger`.');
    }
  }

  return details;
}

export function analyzeNumericSafety(problem: ProblemInput): {
  result: NumericSafetyResult;
  issues: AuditIssue[];
} {
  const issues: AuditIssue[] = [];
  const language = (problem.programmingLanguage || 'unknown').toLowerCase();

  const maxNNum = problem.maxN ?? inferMaxNFromConstraints(problem.constraints);
  let maxAbsVal: bigint | null = null;
  if (problem.maxElementValue != null && Number.isFinite(problem.maxElementValue)) {
    const absMax = Math.abs(Math.trunc(problem.maxElementValue));
    const absMin =
      problem.minElementValue != null && Number.isFinite(problem.minElementValue)
        ? Math.abs(Math.trunc(problem.minElementValue))
        : 0;
    maxAbsVal = BigInt(Math.max(absMax, absMin));
  } else {
    maxAbsVal = inferMaxElementValueFromConstraints(problem.constraints);
  }

  const codeRiskDetails = inspectCodeForInt32Risks(problem.referenceSolution, language);
  const codeRiskDetected = codeRiskDetails.length > 0;

  if (maxAbsVal === null || maxNNum === null) {
    return {
      result: {
        assessed: false,
        maxElementValue: null,
        maxN: null,
        estimatedMaxSum: null,
        estimatedMaxProduct: null,
        exceedsInt32: false,
        exceedsInt64: false,
        language,
        codeRiskDetected,
        codeRiskDetails,
        riskLevel: 'not_assessed',
        explanation:
          'Numeric safety bounds could not be assessed because the size or element bound is missing.',
      },
      issues,
    };
  }

  const nBig = maxNNum !== null ? BigInt(Math.trunc(maxNNum)) : 1n;
  const valBig = maxAbsVal !== null ? maxAbsVal : 0n;

  const sumRelevant = !problem.problemFamily || ['array_sum','max_subarray_sum','auto_none'].includes(problem.problemFamily);
  const estimatedMaxSum = sumRelevant ? nBig * valBig : null;
  const estimatedMaxProduct = maxAbsVal !== null ? valBig * valBig : null;

  const sumExceedsInt32 = estimatedMaxSum !== null && (estimatedMaxSum > INT32_MAX || -estimatedMaxSum < INT32_MIN);
  const valExceedsInt32 = valBig > INT32_MAX;
  const exceedsInt32 = sumExceedsInt32 || valExceedsInt32;

  const sumExceedsInt64 = estimatedMaxSum !== null && estimatedMaxSum > INT64_MAX;
  const valExceedsInt64 = valBig > INT64_MAX;
  const exceedsInt64 = sumExceedsInt64 || valExceedsInt64;

  let riskLevel: NumericSafetyResult['riskLevel'] = 'safe';
  if (exceedsInt64) {
    riskLevel = 'critical';
  } else if (exceedsInt32 && codeRiskDetected) {
    riskLevel = 'critical';
  } else if (exceedsInt32) {
    riskLevel = 'warning';
  } else if (codeRiskDetected) {
    riskLevel = 'warning';
  }

  if (exceedsInt32) {
    const isCodeConfirmedRisk = codeRiskDetected;
    issues.push({
      id: 'det-numeric-int32-overflow',
      category: 'constraints_complexity',
      severity: isCodeConfirmedRisk ? 'critical' : 'medium',
      title: isCodeConfirmedRisk
        ? '32-bit sum bound exceeded with possible narrow accumulator'
        : 'Potential 32-bit integer overflow from constraint bounds',
      evidence: `Confirmed bounds: maxN=${nBig.toString()}, max|a_i|=${valBig.toString()}, worst-case sum=${estimatedMaxSum?.toString() ?? "N/A"} (value or sum exceeds 2^31 - 1 = ${INT32_MAX.toString()}).${
        codeRiskDetails.length > 0 ? ` Inferred code risk: ${codeRiskDetails.join(' ')}` : ''
      }`,
      explanation:
        'Using BigInt arithmetic on the stated bounds, aggregate sums or values exceed the signed 32-bit integer limit (2,147,483,647).',
      impact:
        'Solutions using 32-bit `int` accumulators in C++ or Java will silently overflow and produce Wrong Answer on large tests.',
      recommendation:
        'Use 64-bit integers (`long long` / `0LL` in C++, `long` in Java) in the reference solution and explicitly note 64-bit output requirements in the editorial/output format.',
      source: 'deterministic',
      verificationStatus: 'programmatically_verified',
    });
  }

  if (exceedsInt64) {
    issues.push({
      id: 'det-numeric-int64-overflow',
      category: 'constraints_complexity',
      severity: 'critical',
      title: 'Numeric bounds exceed signed 64-bit integer range',
      evidence: `Worst-case sum ${estimatedMaxSum?.toString() ?? valBig.toString()} > 2^63 - 1 (${INT64_MAX.toString()}).`,
      explanation:
        'Values or aggregate sums exceed standard 64-bit signed integer limits (`long long` / `long`).',
      impact: 'Even 64-bit integer types will overflow unless modular arithmetic or arbitrary-precision integers are used.',
      recommendation:
        'Either tighten constraints, specify a modulus (e.g., 10^9 + 7), or require arbitrary-precision / `__int128` arithmetic.',
      source: 'deterministic',
      verificationStatus: 'programmatically_verified',
    });
  }

  const explanationParts = [
    `Confirmed constraint bounds: maxN=${maxNNum ?? 'unknown'}, max|val|=${maxAbsVal?.toString() ?? 'unknown'}.`,
    estimatedMaxSum !== null ? `Estimated max sum = ${estimatedMaxSum.toString()}.` : '',
    exceedsInt32 ? 'Exceeds signed 32-bit integer range.' : 'Fits within signed 32-bit integer range.',
    exceedsInt64 ? 'Exceeds signed 64-bit integer range!' : '',
    codeRiskDetails.length > 0 ? `Inferred code behavior: ${codeRiskDetails.join(' ')}` : '',
  ].filter(Boolean);

  return {
    result: {
      assessed: true,
      maxElementValue: maxAbsVal?.toString() ?? null,
      maxN: maxNNum,
      estimatedMaxSum: estimatedMaxSum?.toString() ?? null,
      estimatedMaxProduct: estimatedMaxProduct?.toString() ?? null,
      exceedsInt32,
      exceedsInt64,
      language,
      codeRiskDetected,
      codeRiskDetails,
      riskLevel,
      explanation: explanationParts.join(' '),
    },
    issues,
  };
}
