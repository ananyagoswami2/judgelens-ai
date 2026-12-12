export type IssueSeverity = 'critical' | 'high' | 'medium' | 'low';

export type AuditCategory =
  | 'statement_clarity'
  | 'constraints_complexity'
  | 'sample_correctness'
  | 'editorial_quality'
  | 'edge_case_coverage'
  | 'test_coverage'
  | 'difficulty_calibration'
  | 'unintended_solutions';

export type DetectionSource = 'deterministic' | 'ai';

export type VerificationStatus =
  | 'programmatically_verified'
  | 'ai_inferred'
  | 'unverified';

export type ProblemFamily =
  | 'auto_none'
  | 'array_sum'
  | 'array_min_max'
  | 'max_subarray_sum'
  | 'two_sum_existence'
  | 'binary_search'
  | 'gcd'
  | 'koko_eating_bananas';

export type ComplexityNotation =
  | 'O(1)'
  | 'O(log n)'
  | 'O(n)'
  | 'O(n log n)'
  | 'O(n^2)'
  | 'O(n^3)'
  | 'O(2^n)'
  | 'O(n!)'
  | 'other';

export interface SampleCase {
  id: string;
  input: string;
  expectedOutput: string;
  explanation?: string;
}

export interface ProblemInput {
  title: string;
  statement: string;
  inputFormat: string;
  outputFormat: string;
  constraints: string;
  timeLimitMs: number;
  memoryLimitMb: number;
  proposedDifficulty?: number | null;
  intendedAlgorithm?: string;
  expectedTimeComplexity?: ComplexityNotation | string;
  expectedSpaceComplexity?: string;
  programmingLanguage?: 'cpp' | 'java' | 'python' | 'javascript' | 'other' | string;
  referenceSolution?: string;
  editorial?: string;
  testGenerationInfo?: string;
  problemFamily?: ProblemFamily;
  samples: SampleCase[];
  // Optional structured numeric hints for deterministic checks
  maxN?: number | null;
  testCasesCount?: number | null;
  aggregateMaxN?: number | null;
  maxElementValue?: number | null;
  minElementValue?: number | null;
}

export interface AuditIssue {
  id: string;
  category: AuditCategory;
  severity: IssueSeverity;
  title: string;
  evidence: string;
  explanation: string;
  impact: string;
  recommendation: string;
  source: DetectionSource;
  verificationStatus: VerificationStatus;
}

export interface CategoryAssessment {
  category: AuditCategory;
  label: string;
  status: 'pass' | 'warning' | 'fail' | 'not_assessed';
  score: number | null; // 0-100 or null if not assessed
  weight: number; // percentage weight (e.g. 15)
  explanation: string;
}

export interface DifficultyEstimate {
  estimatedMin: number;
  estimatedMax: number;
  confidence: 'high' | 'medium' | 'low';
  justification: string;
  concepts: string[];
  proposedDifficulty?: number | null;
  deltaFromProposed?: number | null;
  disclaimer: string;
}

export interface SuggestedTest {
  input: string;
  expectedOutput?: string | null;
  targetMisconception: string;
  explanation: string;
  constraintCompliant: boolean;
  verificationStatus: VerificationStatus;
}

export interface SuggestedCorrection {
  id: string;
  field: keyof ProblemInput | string;
  originalText: string;
  revisedText: string;
  reason: string;
  applied?: boolean;
}

export interface ComplexityCheckResult {
  assessed: boolean;
  maxN: number | null;
  testCases: number;
  aggregateN: number | null;
  complexity: string;
  estimatedOperations: string; // formatted or capped string
  estimatedOperationsNumeric: number | null;
  operationBudget: number;
  riskLevel: 'safe' | 'borderline' | 'high_risk' | 'critical' | 'not_assessed';
  assumptions: string[];
  explanation: string;
  heuristicDisclaimer: string;
}

export interface NumericSafetyResult {
  assessed: boolean;
  maxElementValue: string | null;
  maxN: number | null;
  estimatedMaxSum: string | null;
  estimatedMaxProduct: string | null;
  exceedsInt32: boolean;
  exceedsInt64: boolean;
  language: string;
  codeRiskDetected: boolean;
  codeRiskDetails: string[];
  riskLevel: 'safe' | 'warning' | 'critical' | 'not_assessed';
  explanation: string;
}

export interface SampleCheckItem {
  sampleId: string;
  index: number;
  status: 'verified_match' | 'verified_mismatch' | 'parse_error' | 'unverified';
  computedOutput?: string;
  expectedOutput: string;
  message: string;
  verificationStatus: VerificationStatus;
}

export interface SampleVerificationSummary {
  problemFamily: ProblemFamily;
  familySupported: boolean;
  totalSamples: number;
  verifiedCount: number;
  mismatchCount: number;
  results: SampleCheckItem[];
}

export interface StructuralValidationResult {
  valid: boolean;
  missingRequired: string[];
  missingOptional: string[];
  warnings: string[];
}

export interface DeterministicAuditBundle {
  structural: StructuralValidationResult;
  complexity: ComplexityCheckResult;
  numericSafety: NumericSafetyResult;
  samples: SampleVerificationSummary;
  issues: AuditIssue[];
}

export type PublicationStatus = 'passed' | 'needs_improvement' | 'partially_verified' | 'blocked';

export interface AuditReport {
  publicationStatus: PublicationStatus;
  id: string;
  problemTitle: string;
  createdAt: string;
  mode: 'live_ai_plus_deterministic' | 'deterministic_only_fallback' | 'curated_demo';
  aiAvailable: boolean;
  aiErrorNotice?: string;
  qualityScore: number; // 0-100
  auditCoverage: number; // 0-100 percentage of categories/fields assessed
  publicationReady: boolean;
  publicationReadinessReason: string;
  summary: string;
  difficulty: DifficultyEstimate;
  categoryAssessments: CategoryAssessment[];
  issues: AuditIssue[];
  suggestedTests: SuggestedTest[];
  suggestedCorrections: SuggestedCorrection[];
  deterministic: DeterministicAuditBundle;
  limitations: string[];
  stats: {
    criticalCount: number;
    highCount: number;
    mediumCount: number;
    lowCount: number;
    verifiedCount: number;
    aiSuggestedCount: number;
    totalIssues: number;
  };
}

export interface AuditHistoryEntry {
  id: string;
  title: string;
  createdAt: string;
  qualityScore: number;
  difficultyMin: number;
  difficultyMax: number;
  issueCount: number;
  publicationReady: boolean;
  mode: AuditReport['mode'];
  problem: ProblemInput;
  report: AuditReport;
}
