import { POST } from '@/app/api/execute/route';
import { it, expect } from 'vitest';
import { judge } from '@/lib/judge';
import { starter, type Language } from '@/lib/playground';

it.skipIf(process.env.RUN_LIVE_JUDGE !== '1').each(Object.keys(starter) as Language[])('executes the %s starter in Judge0',async language=>{
  const result=await judge({language,source:starter[language],mode:'submit',input:'3\n1 2 3',expected:'6'});
  console.log(language,result);
  expect(result.verdict).toBe('Accepted');
  expect(result.output.trim()).toBe('6');
  expect(result.memoryKB).toBeTypeOf('number');
  expect(result.seconds).toBeTypeOf('number');
},26000);

it.skipIf(process.env.RUN_LIVE_JUDGE !== '1').each([
  ['python','print(int(input()) + 1)','Wrong Answer'],
  ['python','raise ValueError("example")','Runtime Error'],
  ['cpp','int main() { return 0 }','Compilation Error'],
  ['javascript','console.log(42)','Finished']
])('routes a real %s program to %s and checks the verdict',async(language,source,expectedVerdict)=>{
  const job={language,source,input:'5',expected:expectedVerdict==='Finished'?'':'5',mode:expectedVerdict==='Finished'?'run':'submit'};
  const response=await POST(new Request('https://example.org/api/execute',{method:'POST',
    headers:{'content-type':'application/json'},body:JSON.stringify(job)}));
  const data=await response.json();
  expect(data.verdict).toBe(expectedVerdict);
  if (expectedVerdict==='Wrong Answer') expect(data.output.trim()).toBe('6');
  if (expectedVerdict==='Finished') expect(data.output.trim()).toBe('42');
  if (expectedVerdict.endsWith('Error')) expect(data.diagnostic.length).toBeGreaterThan(0);
},26000);
