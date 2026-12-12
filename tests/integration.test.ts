import { buildMarkdownReport } from '@/lib/export';
import { it,expect,vi,afterEach,beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { POST } from '@/app/api/audit/route';
import { DEMO_PROBLEMS } from '@/lib/demo-data';
import { ReportSchema } from '@/lib/report-schema';
import { performFullAudit,runDeterministicBundle } from '@/lib/audit-service';
import { computeQualityScoring } from '@/lib/scoring';

const generate = vi.fn();
const reply = (text:string) => Response.json({candidates:[{content:{parts:[{text}]}}]});
beforeEach(()=>vi.stubGlobal('fetch',generate));
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();generate.mockReset()});
const problem = DEMO_PROBLEMS[0].problem;
const post = (body:string)=>POST(new NextRequest('http://localhost/api/audit',{method:'POST',body}));
it.each(DEMO_PROBLEMS)('validates demo $id across the API',async ({problem})=>{
  const response=await post(JSON.stringify({problem,forceDemoFallback:true}));
  expect(response.status).toBe(200);
  const data=await response.json();
  expect(data.mode).toBe('curated_demo');
  ReportSchema.parse(data);
  const markdown = buildMarkdownReport(data);
  expect(markdown).toContain('curated_demo');
  expect(markdown).toContain('Placeholder range');
  expect(markdown).not.toContain('AI Difficulty Estimate');
  for(const issue of data.issues) expect(markdown).toContain(issue.evidence);
  expect(ReportSchema.safeParse({...data,deterministic:null}).success).toBe(false);
  expect(generate).not.toHaveBeenCalled();
});
it('rejects oversized, malformed and empty requests',async()=>{
  expect((await post(' '.repeat(524289))).status).toBe(413);
  expect((await post('{')).status).toBe(400);
  expect((await post('{"problem":{"title":" ","statement":""}}')).status).toBe(400);
});
it('preserves exact powers and counts partial cases',()=>{
  const result=runDeterministicBundle({...problem,maxN:null,maxElementValue:null,constraints:'n ≤ 2 × 10^5, |a_i| ≤ 10^18',testCasesCount:2,aggregateMaxN:200003,expectedTimeComplexity:'O(n²)'});
  expect(result.complexity.estimatedOperationsNumeric).toBe(40000000009);
  expect(result.numericSafety.estimatedMaxSum).toBe('200000000000000000000000');
  expect(result.numericSafety.exceedsInt64).toBe(true);
});
it('never credits absent or unsupported evidence',()=>{
  for(const samples of [[],problem.samples]){
    const score=computeQualityScoring({...problem,samples,problemFamily:'auto_none'},[],[],true);
    expect(score.categoryAssessments.find(c=>c.category==='sample_correctness')?.score).toBeNull();
    expect(score.auditCoverage).toBe(20);
    expect(score.publicationReady).toBe(false);
  }
});
it('redacts provider failures and rejects malformed model replies',async()=>{
  vi.stubEnv('GEMINI_API_KEY','private-test-value');
  generate.mockResolvedValueOnce(reply('{}')).mockRejectedValueOnce(new Error('private-test-value'));
  const report=await performFullAudit(problem);
  expect(generate).toHaveBeenCalledTimes(2);
  expect(report.aiAvailable).toBe(false);
  expect(JSON.stringify(report)).not.toContain('private-test-value');
});
it('keeps scores stable and prevents AI verification claims',async()=>{
  vi.stubEnv('GEMINI_API_KEY','test');
  const baseline=await performFullAudit(problem,{forceDemoFallback:true});
  generate.mockResolvedValue(reply(JSON.stringify({
    summary:'Check',difficulty:{estimatedMin:800,estimatedMax:900,confidence:'low',justification:'Simple',concepts:[]},
    categoryAssessments:[{category:'statement_clarity',status:'pass',explanation:'Clear'}],
    issues:[{...baseline.issues[0],title:'Model concern',category:'sample_correctness',severity:'critical'}],
    suggestedTests:[],suggestedCorrections:[],limitations:[]
  })));
  const report=await performFullAudit(problem);
  expect(report.aiAvailable).toBe(true);
  expect(report.issues.find(i=>i.title==='Model concern')).toMatchObject({source:'ai',verificationStatus:'ai_inferred'});
  expect(report.qualityScore).toBe(baseline.qualityScore);
  expect(report.publicationReady).toBe(false);
});

it('does not pass missing outputs or unsorted search inputs',()=>{
  for(const input of [{problemFamily:'binary_search' as const, samples:[{id:'1',input:'3 1 3 2 1',expectedOutput:'2'}]}, {problemFamily:'array_sum' as const, samples:[{id:'1',input:'1 9',expectedOutput:''}]}]){
    const p={...problem,...input};
    expect(computeQualityScoring(p,[],[],false).categoryAssessments.find(c=>c.category==='sample_correctness')?.status).toBe('not_assessed');
  }
});

it('does not treat a wide accumulator as a critical code defect',()=>{
  const revised=runDeterministicBundle(DEMO_PROBLEMS[2].problem);
  expect(revised.numericSafety.codeRiskDetected).toBe(false);
  expect(revised.numericSafety.exceedsInt32).toBe(true);
  expect(revised.issues.some(i=>['critical','high'].includes(i.severity))).toBe(false);
});

it.each([[403,'API_KEY_SERVICE_BLOCKED','restrictions'],[429,'limit: 0','zero quota'],[400,'API_KEY_INVALID','rejected'],[429,'resource exhausted','rate limit']] as const)('handles HTTP %s safely',async(status,reason,expected)=>{
  vi.stubEnv('GEMINI_API_KEY','private-test-value');
  generate.mockResolvedValueOnce(new Response(reason+' private-test-value',{status}));
  const report=await performFullAudit(problem);
  expect(report.aiErrorNotice).toContain(expected);
  expect(JSON.stringify(report)).not.toContain('private-test-value');
  expect(generate).toHaveBeenCalledTimes(1);
  const [url,options]=generate.mock.calls[0];
  expect(url).not.toContain('private-test-value');
  expect(options.headers['x-goog-api-key']).toBe('private-test-value');
});
