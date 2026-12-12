import { z } from 'zod';

export const ProblemFamilySchema = z.enum([
  'auto_none',
  'array_sum',
  'array_min_max',
  'max_subarray_sum',
  'two_sum_existence',
  'binary_search',
  'gcd',
  'koko_eating_bananas',
]);

export const SampleCaseSchema = z.object({
  id: z.string().min(1),
  input: z.string().max(50000),
  expectedOutput: z.string().max(50000),
  explanation: z.string().max(10000).optional(),
});

export const ProblemInputSchema = z.object({
  title: z.string().trim().min(1, 'Problem title is required').max(300),
  statement: z.string().trim().min(1, 'Problem statement is required').max(50000),
  inputFormat: z.string().max(20000).default(''),
  outputFormat: z.string().max(20000).default(''),
  constraints: z.string().max(20000).default(''),
  timeLimitMs: z.number().int().positive().max(60000).default(1000),
  memoryLimitMb: z.number().finite().positive().max(4096).default(256),
  proposedDifficulty: z.number().int().min(400).max(4000).nullable().optional(),
  intendedAlgorithm: z.string().max(2000).optional(),
  expectedTimeComplexity: z.string().max(200).optional(),
  expectedSpaceComplexity: z.string().max(200).optional(),
  programmingLanguage: z.string().max(50).optional(),
  referenceSolution: z.string().max(100000).optional(),
  editorial: z.string().max(100000).optional(),
  testGenerationInfo: z.string().max(50000).optional(),
  problemFamily: ProblemFamilySchema.optional().default('auto_none'),
  samples: z.array(SampleCaseSchema).max(25).default([]),
  maxN: z.number().int().positive().nullable().optional(),
  testCasesCount: z.number().int().positive().nullable().optional(),
  aggregateMaxN: z.number().int().positive().nullable().optional(),
  maxElementValue: z.number().int().nullable().optional(),
  minElementValue: z.number().int().nullable().optional(),
});

export const AuditRequestSchema = z.object({
  problem: ProblemInputSchema,
  forceDemoFallback: z.boolean().optional(),
});

export const IssueSeveritySchema = z.enum(['critical', 'high', 'medium', 'low']);

export const AuditCategorySchema = z.enum([
  'statement_clarity',
  'constraints_complexity',
  'sample_correctness',
  'editorial_quality',
  'edge_case_coverage',
  'test_coverage',
  'difficulty_calibration',
  'unintended_solutions',
]);

export const VerificationStatusSchema = z.enum([
  'programmatically_verified',
  'ai_inferred',
  'unverified',
]);

export const AIIssueSchema = z.object({
  id: z.string().min(1),
  category: AuditCategorySchema,
  severity: IssueSeveritySchema,
  title: z.string().min(1).max(300),
  evidence: z.string().max(2000),
  explanation: z.string().max(3000),
  impact: z.string().max(2000),
  recommendation: z.string().max(3000),
  // AI must never claim programmatic verification; server enforces 'ai' & 'ai_inferred'/'unverified'
  source: z.enum(['ai', 'deterministic']).optional().default('ai'),
  verificationStatus: VerificationStatusSchema.optional().default('ai_inferred'),
});

export const AICategoryAssessmentSchema = z.object({
  category: AuditCategorySchema,
  status: z.enum(['pass', 'warning', 'fail', 'not_assessed']),
  explanation: z.string().max(2000),
});

export const AISuggestedTestSchema = z.object({
  input: z.string().max(10000),
  expectedOutput: z.string().max(10000).nullable().optional(),
  targetMisconception: z.string().max(500),
  explanation: z.string().max(2000),
  constraintCompliant: z.boolean().optional().default(true),
  verificationStatus: VerificationStatusSchema.optional().default('ai_inferred'),
});

export const AISuggestedCorrectionSchema = z.object({
  field: z.string().min(1).max(100),
  originalText: z.string().max(10000),
  revisedText: z.string().max(10000),
  reason: z.string().max(2000),
});

export const AIResponseSchema = z.object({
  summary: z.string().trim().min(1).max(5000),
  difficulty: z.object({
    estimatedMin: z.number().int().min(400).max(4000),
    estimatedMax: z.number().int().min(400).max(4000),
    confidence: z.enum(['high', 'medium', 'low']),
    justification: z.string().max(3000),
    concepts: z.array(z.string().max(100)).max(20),
  }),
  categoryAssessments: z.array(AICategoryAssessmentSchema).min(1).max(10),
  issues: z.array(AIIssueSchema).max(40),
  suggestedTests: z.array(AISuggestedTestSchema).max(20),
  suggestedCorrections: z.array(AISuggestedCorrectionSchema).max(20),
  limitations: z.array(z.string().max(1000)).max(20),
});

export type AIResponsePayload = z.infer<typeof AIResponseSchema>;
