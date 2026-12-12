import {
  AuditIssue,
  ProblemFamily,
  ProblemInput,
  SampleCheckItem,
  SampleVerificationSummary,
} from '@/types/audit';

function tokenizeInts(text: string): bigint[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  const parts = trimmed.split(/\s+/);
  const nums: bigint[] = [];
  for (const p of parts) {
    if (p.length > 128) throw new Error("Integer exceeds evaluator precision policy (128 characters).");
    if (!/^-?\d+$/.test(p)) {
      throw new Error(`Invalid integer token: "${p}"`);
    }
    nums.push(BigInt(p));
  }
  return nums;
}

function gcdBigInt(a: bigint, b: bigint): bigint {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x;
}

/**
 * Trusted built-in reference evaluators for supported problem families.
 * Strictly deterministic; never executes user-supplied code.
 */
export function evaluateSampleForFamily(
  family: ProblemFamily,
  input: string
): { ok: true; output: string } | { ok: false; error: string } {
  try {
    const tokens = tokenizeInts(input);
    switch (family) {
      case 'array_sum': {
        if (tokens.length < 1) return { ok: false, error: 'Expected n followed by n integers.' };
        const n = Number(tokens[0]);
        if (!Number.isInteger(n) || n < 0 || tokens.length !== n + 1) {
          return {
            ok: false,
            error: `Expected n=${tokens[0].toString()} elements, found ${tokens.length - 1}.`,
          };
        }
        let sum = 0n;
        for (let i = 1; i <= n; i++) sum += tokens[i];
        return { ok: true, output: sum.toString() };
      }

      case 'array_min_max': {
        if (tokens.length < 2) return { ok: false, error: 'Expected n >= 1 followed by n integers.' };
        const n = Number(tokens[0]);
        if (!Number.isInteger(n) || n < 1 || tokens.length !== n + 1) {
          return {
            ok: false,
            error: `Expected n=${tokens[0].toString()} elements, found ${tokens.length - 1}.`,
          };
        }
        let minVal = tokens[1];
        let maxVal = tokens[1];
        for (let i = 2; i <= n; i++) {
          if (tokens[i] < minVal) minVal = tokens[i];
          if (tokens[i] > maxVal) maxVal = tokens[i];
        }
        return { ok: true, output: `${minVal.toString()} ${maxVal.toString()}` };
      }

      case 'max_subarray_sum': {
        if (tokens.length < 2) return { ok: false, error: 'Expected n >= 1 followed by n integers.' };
        const n = Number(tokens[0]);
        if (!Number.isInteger(n) || n < 1 || tokens.length !== n + 1) {
          return {
            ok: false,
            error: `Expected n=${tokens[0].toString()} elements, found ${tokens.length - 1}.`,
          };
        }
        let best = tokens[1];
        let curr = tokens[1];
        for (let i = 2; i <= n; i++) {
          const val = tokens[i];
          curr = curr + val > val ? curr + val : val;
          if (curr > best) best = curr;
        }
        return { ok: true, output: best.toString() };
      }

      case 'two_sum_existence': {
        // Format: n target \n a_1 ... a_n  -> YES or NO
        if (tokens.length < 2) {
          return { ok: false, error: 'Expected n, target, followed by n integers.' };
        }
        const n = Number(tokens[0]);
        const target = tokens[1];
        if (!Number.isInteger(n) || n < 0 || tokens.length !== n + 2) {
          return {
            ok: false,
            error: `Expected n=${tokens[0].toString()} elements after target, found ${tokens.length - 2}.`,
          };
        }
        const seen = new Set<string>();
        let found = false;
        for (let i = 2; i < tokens.length; i++) {
          const need = (target - tokens[i]).toString();
          if (seen.has(need)) {
            found = true;
            break;
          }
          seen.add(tokens[i].toString());
        }
        return { ok: true, output: found ? 'YES' : 'NO' };
      }

      case 'binary_search': {
        // Format: n target \n sorted array a_1 ... a_n -> 0-based index or -1
        if (tokens.length < 2) {
          return { ok: false, error: 'Expected n, target, followed by n sorted integers.' };
        }
        const n = Number(tokens[0]);
        const target = tokens[1];
        if (!Number.isInteger(n) || n < 0 || tokens.length !== n + 2) {
          return {
            ok: false,
            error: `Expected n=${tokens[0].toString()} elements after target, found ${tokens.length - 2}.`,
          };
        }
        const arr = tokens.slice(2);
        if (arr.some((x,i) => i && x < arr[i-1])) return {ok:false,error:"Expected sorted input."};
        let lo = 0;
        let hi = arr.length - 1;
        let idx = -1;
        while (lo <= hi) {
          const mid = (lo + hi) >> 1;
          if (arr[mid] === target) {
            idx = mid;
            break;
          }
          if (arr[mid] < target) lo = mid + 1;
          else hi = mid - 1;
        }
        return { ok: true, output: String(idx) };
      }

      case 'gcd': {
        if (tokens.length !== 2) {
          return { ok: false, error: 'Expected exactly 2 integers (a and b).' };
        }
        return { ok: true, output: gcdBigInt(tokens[0], tokens[1]).toString() };
      }

      case 'koko_eating_bananas': {
        // Format: n h \n p_1 ... p_n -> minimum eating speed k
        if (tokens.length < 2) {
          return { ok: false, error: 'Expected n, h, followed by n pile sizes.' };
        }
        const n = Number(tokens[0]);
        const h = tokens[1];
        if (!Number.isInteger(n) || n < 1 || tokens.length !== n + 2 || h < BigInt(n)) {
          return {
            ok: false,
            error: `Expected n=${tokens[0].toString()} piles and h >= n.`,
          };
        }
        const piles = tokens.slice(2);
        if (piles.some(x => x <= 0n)) return {ok:false,error:"Expected positive piles."};
        let lo = 1n;
        let hi = piles.reduce((m, v) => (v > m ? v : m), 1n);
        let ans = hi;
        while (lo <= hi) {
          const mid = (lo + hi) / 2n;
          let hours = 0n;
          for (const p of piles) {
            hours += (p + mid - 1n) / mid;
          }
          if (hours <= h) {
            ans = mid;
            hi = mid - 1n;
          } else {
            lo = mid + 1n;
          }
        }
        return { ok: true, output: ans.toString() };
      }

      default:
        return { ok: false, error: 'Problem family is not selected for deterministic verification.' };
    }
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to parse sample input.',
    };
  }
}

export function verifySamples(problem: ProblemInput): {
  summary: SampleVerificationSummary;
  issues: AuditIssue[];
} {
  const family = problem.problemFamily ?? 'auto_none';
  const familySupported = ['array_sum','array_min_max','max_subarray_sum','two_sum_existence','binary_search','gcd','koko_eating_bananas'].includes(family);
  const issues: AuditIssue[] = [];
  const results: SampleCheckItem[] = [];

  let verifiedCount = 0;
  let mismatchCount = 0;

  problem.samples.forEach((sample, idx) => {
    const expectedNorm = sample.expectedOutput.trim().replace(/\s+/g, ' ');
    if (!sample.input.trim() || !expectedNorm) {
      results.push({sampleId:sample.id,index:idx+1,status:'unverified',expectedOutput:expectedNorm,message:'Missing sample input or output.',verificationStatus:'unverified'});
      return;
    }
    if (!familySupported) {
      results.push({
        sampleId: sample.id,
        index: idx + 1,
        status: 'unverified',
        expectedOutput: sample.expectedOutput.trim(),
        message:
          'Deterministic sample verification requires selecting a supported problem family.',
        verificationStatus: 'unverified',
      });
      return;
    }

    const evalRes = evaluateSampleForFamily(family, sample.input);
    if (!evalRes.ok) {
      results.push({
        sampleId: sample.id,
        index: idx + 1,
        status: 'parse_error',
        expectedOutput: sample.expectedOutput.trim(),
        message: `Input parse error for family "${family}": ${evalRes.error}`,
        verificationStatus: 'unverified',
      });
      issues.push({
        id: `det-sample-parse-${idx + 1}`,
        category: 'sample_correctness',
        severity: 'medium',
        title: `Sample #${idx + 1} input format mismatch for "${family}"`,
        evidence: evalRes.error,
        explanation: `The deterministic parser for "${family}" could not parse Sample #${idx + 1}.`,
        impact: 'Sample input may not match the documented format.',
        recommendation: 'Verify that the sample input matches the expected format or adjust the selected problem family.',
        source: 'deterministic',
        verificationStatus: 'programmatically_verified',
      });
      return;
    }

    const computedNorm = evalRes.output.trim().replace(/\s+/g, ' ');
    if (computedNorm === expectedNorm) {
      verifiedCount++;
      results.push({
        sampleId: sample.id,
        index: idx + 1,
        status: 'verified_match',
        computedOutput: evalRes.output,
        expectedOutput: sample.expectedOutput.trim(),
        message: `Programmatically verified match (${evalRes.output}).`,
        verificationStatus: 'programmatically_verified',
      });
    } else {
      mismatchCount++;
      results.push({
        sampleId: sample.id,
        index: idx + 1,
        status: 'verified_mismatch',
        computedOutput: evalRes.output,
        expectedOutput: sample.expectedOutput.trim(),
        message: `Mismatch: expected "${sample.expectedOutput.trim()}", computed "${evalRes.output}".`,
        verificationStatus: 'programmatically_verified',
      });
      issues.push({
        id: `det-sample-mismatch-${idx + 1}`,
        category: 'sample_correctness',
        severity: 'critical',
        title: `Sample #${idx + 1} expected output is incorrect`,
        evidence: `Sample #${idx + 1}: supplied expected output is "${sample.expectedOutput.trim()}", but deterministic reference evaluator for "${family}" computed "${evalRes.output}".`,
        explanation:
          'The sample output provided in the problem statement disagrees with the exact reference computation.',
        impact:
          'Contestants will fail sample tests even with a completely correct solution, causing confusion and rejudges.',
        recommendation: `Update Sample #${idx + 1} expected output to "${evalRes.output}" (or fix the sample input/explanation if intended differently).`,
        source: 'deterministic',
        verificationStatus: 'programmatically_verified',
      });
    }
  });

  return {
    summary: {
      problemFamily: family,
      familySupported,
      totalSamples: problem.samples.length,
      verifiedCount,
      mismatchCount,
      results,
    },
    issues,
  };
}
