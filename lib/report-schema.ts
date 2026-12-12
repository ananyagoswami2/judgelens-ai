import { z } from 'zod';
import { AICategoryAssessmentSchema, AIIssueSchema, AISuggestedTestSchema, AISuggestedCorrectionSchema, AIResponseSchema } from './ai/schemas';

const str = z.string();
const num = z.number();
const strings = z.array(str);
const issue = AIIssueSchema.extend({
  source:z.enum(['ai','deterministic']), verificationStatus:z.enum(['programmatically_verified','ai_inferred','unverified']),
  evidence:str, explanation:str, impact:str, recommendation:str
}).refine(i => i.source !== 'ai' || i.verificationStatus !== 'programmatically_verified');

export const ReportSchema = z.object({
  publicationStatus:z.enum(['passed','partially_verified','needs_improvement','blocked']),
  id:str, createdAt:str, problemTitle:str, summary:str, aiAvailable:z.boolean(), aiErrorNotice:str.optional(),
  mode:z.enum(['curated_demo','deterministic_only_fallback','live_ai_plus_deterministic']),
  qualityScore:num.min(0).max(100), auditCoverage:num, publicationReady:z.boolean(), publicationReadinessReason:str,
  issues:z.array(issue), limitations:strings,
  categoryAssessments:z.array(AICategoryAssessmentSchema.extend({label:str,weight:num,score:num.nullable(),explanation:str})),
  difficulty:AIResponseSchema.shape.difficulty.extend({estimatedMin:num,estimatedMax:num,disclaimer:str,deltaFromProposed:num.nullable(),proposedDifficulty:num.nullable().optional()}),
  suggestedTests:z.array(AISuggestedTestSchema),
  suggestedCorrections:z.array(AISuggestedCorrectionSchema.extend({id:str,originalText:str,revisedText:str})),
  stats:z.object({criticalCount:num,highCount:num,mediumCount:num,lowCount:num,verifiedCount:num,aiSuggestedCount:num,totalIssues:num}),
  deterministic:z.object({
    structural:z.object({valid:z.boolean(),missingRequired:strings,missingOptional:strings,warnings:strings}),
    complexity:z.object({assessed:z.boolean(),riskLevel:str,complexity:str,estimatedOperations:str,operationBudget:num,assumptions:strings,explanation:str,heuristicDisclaimer:str}),
    numericSafety:z.object({assessed:z.boolean(),riskLevel:str,estimatedMaxSum:str.nullable(),codeRiskDetails:strings,explanation:str}),
    samples:z.object({problemFamily:str,familySupported:z.boolean(),totalSamples:num,verifiedCount:num,mismatchCount:num,
      results:z.array(z.object({sampleId:str,index:num,status:str,message:str,computedOutput:str.optional(),expectedOutput:str}))})
  })
});
