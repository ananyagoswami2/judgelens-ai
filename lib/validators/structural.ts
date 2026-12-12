import { AuditIssue, ProblemInput, StructuralValidationResult } from '@/types/audit';

/**
 * Extracts a number from constraint expressions like "2 * 10^5", "10^9", "2e5", "200,000".
 */
export function parseConstraintNumber(raw: string): number | null {
  const cleaned = raw.replace(/,/g, '').trim();
  // Match a * 10^b or 10^b
  const powMatch = cleaned.match(/^(?:(\d+(?:\.\d+)?)\s*\*\s*)?10\s*\^\s*(\d+)$/i);
  if (powMatch) {
    const coeff = powMatch[1] ? parseFloat(powMatch[1]) : 1;
    const exp = parseInt(powMatch[2], 10);
    if (exp > 18) return Number.MAX_SAFE_INTEGER;
    return coeff * Math.pow(10, exp);
  }
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

/**
 * Checks structural completeness, invalid numeric bounds, duplicate samples,
 * and missing optional sections.
 */
export function validateStructure(problem: ProblemInput): {
  result: StructuralValidationResult;
  issues: AuditIssue[];
} {
  const missingRequired: string[] = [];
  const missingOptional: string[] = [];
  const warnings: string[] = [];
  const issues: AuditIssue[] = [];

  if (!problem.title?.trim()) missingRequired.push('title');
  if (!problem.statement?.trim()) missingRequired.push('statement');

  if (!problem.inputFormat?.trim()) missingOptional.push('inputFormat');
  if (!problem.outputFormat?.trim()) missingOptional.push('outputFormat');
  if (!problem.constraints?.trim()) missingOptional.push('constraints');
  if (!problem.intendedAlgorithm?.trim()) missingOptional.push('intendedAlgorithm');
  if (!problem.expectedTimeComplexity?.trim()) missingOptional.push('expectedTimeComplexity');
  if (!problem.referenceSolution?.trim()) missingOptional.push('referenceSolution');
  if (!problem.editorial?.trim()) missingOptional.push('editorial');
  if (!problem.testGenerationInfo?.trim()) missingOptional.push('testGenerationInfo');
  if (problem.proposedDifficulty == null) missingOptional.push('proposedDifficulty');

  if (!problem.timeLimitMs || problem.timeLimitMs <= 0) {
    warnings.push('Time limit is missing or non-positive.');
    issues.push({
      id: 'det-struct-timelimit',
      category: 'constraints_complexity',
      severity: 'high',
      title: 'Missing or invalid time limit',
      evidence: `timeLimitMs = ${problem.timeLimitMs}`,
      explanation: 'A valid positive time limit (in milliseconds) is required to evaluate algorithm feasibility.',
      impact: 'Contestants and judges cannot determine whether a solution meets performance requirements.',
      recommendation: 'Specify a positive time limit (e.g., 1000 ms or 2000 ms).',
      source: 'deterministic',
      verificationStatus: 'programmatically_verified',
    });
  }

  if (!problem.memoryLimitMb || problem.memoryLimitMb <= 0) {
    warnings.push('Memory limit is missing or non-positive.');
    issues.push({
      id: 'det-struct-memlimit',
      category: 'constraints_complexity',
      severity: 'medium',
      title: 'Missing or invalid memory limit',
      evidence: `memoryLimitMb = ${problem.memoryLimitMb}`,
      explanation: 'A valid positive memory limit (in MB) is required for space complexity evaluation.',
      impact: 'Memory-heavy solutions may behave unpredictably across judge environments.',
      recommendation: 'Specify a standard memory limit (e.g., 256 MB or 512 MB).',
      source: 'deterministic',
      verificationStatus: 'programmatically_verified',
    });
  }

  // Check samples
  if (!problem.samples || problem.samples.length === 0) {
    warnings.push('No sample test cases provided.');
    issues.push({
      id: 'det-struct-nosamples',
      category: 'sample_correctness',
      severity: 'high',
      title: 'No sample test cases provided',
      evidence: 'samples.length === 0',
      explanation: 'Every competitive programming problem needs at least one sample input/output pair.',
      impact: 'Contestants cannot verify their understanding of the input/output format before submitting.',
      recommendation: 'Add at least 1–2 representative sample test cases with clear explanations.',
      source: 'deterministic',
      verificationStatus: 'programmatically_verified',
    });
  } else {
    const seenInputs = new Set<string>();
    problem.samples.forEach((s, idx) => {
      if (!s.input.trim() || !s.expectedOutput.trim()) {
        warnings.push(`Sample #${idx + 1} has empty input or expected output.`);
        issues.push({
          id: `det-struct-empty-sample-${idx + 1}`,
          category: 'sample_correctness',
          severity: 'high',
          title: `Sample #${idx + 1} is incomplete`,
          evidence: `Sample #${idx + 1}: input length=${s.input.trim().length}, output length=${s.expectedOutput.trim().length}`,
          explanation: 'A sample case must have both non-empty input and non-empty expected output.',
          impact: 'Incomplete samples confuse contestants and prevent automated sample validation.',
          recommendation: `Populate both input and expected output for Sample #${idx + 1}.`,
          source: 'deterministic',
          verificationStatus: 'programmatically_verified',
        });
      }
      const normInput = s.input.trim();
      if (normInput && seenInputs.has(normInput)) {
        warnings.push(`Duplicate sample input detected at Sample #${idx + 1}.`);
        issues.push({
          id: `det-struct-dup-sample-${idx + 1}`,
          category: 'sample_correctness',
          severity: 'low',
          title: `Duplicate sample input at Sample #${idx + 1}`,
          evidence: `Sample #${idx + 1} duplicates an earlier sample input.`,
          explanation: 'Having identical sample inputs wastes sample budget without demonstrating new edge cases.',
          impact: 'Reduced sample diversity for contestants.',
          recommendation: 'Replace the duplicate sample with a distinct boundary or corner case.',
          source: 'deterministic',
          verificationStatus: 'programmatically_verified',
        });
      }
      seenInputs.add(normInput);
    });
  }

  // Check contradictory min/max structured fields
  if (
    problem.minElementValue != null &&
    problem.maxElementValue != null &&
    problem.minElementValue > problem.maxElementValue
  ) {
    warnings.push('Minimum element value exceeds maximum element value.');
    issues.push({
      id: 'det-struct-minmax-contradiction',
      category: 'constraints_complexity',
      severity: 'critical',
      title: 'Contradictory element value bounds',
      evidence: `minElementValue (${problem.minElementValue}) > maxElementValue (${problem.maxElementValue})`,
      explanation: 'The configured minimum element value is strictly greater than the maximum element value.',
      impact: 'No valid test input can satisfy contradictory bounds.',
      recommendation: 'Ensure minElementValue <= maxElementValue.',
      source: 'deterministic',
      verificationStatus: 'programmatically_verified',
    });
  }

  // Check textual contradictory bounds in constraints like "100 <= n <= 10"
  if (problem.constraints) {
    const rangeRegex = /(?<![\d.])(-?(?:\d+\s*\*\s*)?10\^\d+|-?\d+(?:e\d+)?)\s*<=\s*([a-zA-Z_]\w*)\s*<=\s*(-?(?:\d+\s*\*\s*)?10\^\d+|-?\d+(?:e\d+)?)(?![\d.*^])/gi;
    let match: RegExpExecArray | null;
    while ((match = rangeRegex.exec(problem.constraints)) !== null) {
      const low = parseConstraintNumber(match[1]);
      const varName = match[2];
      const high = parseConstraintNumber(match[3]);
      if (low !== null && high !== null && low > high) {
        issues.push({
          id: `det-struct-text-range-${varName}`,
          category: 'constraints_complexity',
          severity: 'critical',
          title: `Contradictory constraint range for "${varName}"`,
          evidence: `Found "${match[0]}" in constraints`,
          explanation: `Lower bound (${low}) is greater than upper bound (${high}) for variable ${varName}.`,
          impact: 'The problem statement defines an empty valid input domain.',
          recommendation: `Fix the bounds for ${varName} so lower bound <= upper bound.`,
          source: 'deterministic',
          verificationStatus: 'programmatically_verified',
        });
      }
    }
  }

  // Check invalid negative maxN
  if (problem.maxN != null && problem.maxN <= 0) {
    issues.push({
      id: 'det-struct-invalid-maxn',
      category: 'constraints_complexity',
      severity: 'high',
      title: 'Invalid maximum input size (maxN <= 0)',
      evidence: `maxN = ${problem.maxN}`,
      explanation: 'Maximum input size must be a positive integer.',
      impact: 'Complexity and numeric safety checks cannot run reliably.',
      recommendation: 'Set maxN to a positive integer matching the problem constraints.',
      source: 'deterministic',
      verificationStatus: 'programmatically_verified',
    });
  }

  return {
    result: {
      valid: missingRequired.length === 0,
      missingRequired,
      missingOptional,
      warnings,
    },
    issues,
  };
}
