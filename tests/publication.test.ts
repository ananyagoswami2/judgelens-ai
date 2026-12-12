import { it, expect, vi } from 'vitest';
import { performFullAudit } from '@/lib/audit-service';
import { DEMO_PROBLEMS } from '@/lib/demo-data';
import { computeQualityScoring, CATEGORY_WEIGHTS } from '@/lib/scoring';
import { buildMarkdownReport } from '@/lib/export';
import { publicationLabels } from '@/lib/publication';
import { loadAuditHistory } from '@/lib/storage';
import type { AuditCategory, AuditIssue } from '@/types/audit';

const revised = DEMO_PROBLEMS[2].problem;
const clean = {...revised,maxElementValue:10,maxN:100,constraints:'1 <= n <= 100, 1 <= a_i <= 10',
  samples:[{id:'s1',input:'2 1 2',expectedOutput:'3'}]};
const assessments = (Object.keys(CATEGORY_WEIGHTS) as AuditCategory[]).map(category=>({
  category,status:'pass' as const,explanation:'Reviewed'
}));
const demo = (i:number)=>performFullAudit(DEMO_PROBLEMS[i].problem,{forceDemoFallback:true});

it.each(['blocked','needs_improvement','partially_verified'] as const)('classifies demo %s',async expected=>{
  const report=await demo(['blocked','needs_improvement','partially_verified'].indexOf(expected));
  expect(report.publicationStatus).toBe(expected);
  expect(buildMarkdownReport(report)).toContain(publicationLabels[expected]);
  expect(report.publicationReady).toBe(false);
});
it('passes complete clean reports only',()=>{
  const result=computeQualityScoring(clean,[],assessments,true);
  expect(result).toMatchObject({publicationReady:true,publicationStatus:'passed',auditCoverage:100});
});
it.each([{editorial:''},{testGenerationInfo:''},{problemFamily:'auto_none' as const},{samples:[]},{proposedDifficulty:null}])('marks missing evidence as partial', patch=>{
  expect(computeQualityScoring({...clean,...patch},[],assessments,true).publicationStatus).toBe('partially_verified');
});
it('still blocks contradictory bounds',async()=>{
  const report=await performFullAudit({...clean,minElementValue:11},{forceDemoFallback:true});
  expect(report.publicationStatus).toBe('blocked');
});
it('never turns an AI critical claim into a verified blocker',async()=>{
  const mismatch=(await demo(0)).issues.find(i=>i.category==='sample_correctness' && i.severity==='critical')!;
  const claim:AuditIssue={...mismatch,source:'ai',verificationStatus:'ai_inferred'};
  expect(computeQualityScoring(clean,[claim],assessments,true)).toMatchObject({publicationStatus:'needs_improvement',qualityScore:100});
});
it('updates old history and exports without another model call',async()=>{
  const legacy:Partial<Awaited<ReturnType<typeof demo>>>={...await demo(2),publicationReadinessReason:'Old gate'};
  delete legacy.publicationStatus;
  const data=JSON.stringify([{title:revised.title,problem:revised,report:legacy}]);
  vi.stubGlobal('window',{localStorage:{getItem:()=>data}});
  try {
    const entry=loadAuditHistory()[0];
    expect(entry.report.publicationStatus).toBe('partially_verified');
    expect(buildMarkdownReport(entry.report)).not.toContain('Old gate');
  } finally { vi.unstubAllGlobals(); }
});
