import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import { POST } from '@/app/api/execute/route';
import { starter } from '@/lib/playground';

const request = (payload:unknown) => POST(new Request('https://example.org/api/execute',{
  method:'POST', headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)
}));
const sandbox=vi.fn();
const job={mode:'submit',language:'python',source:starter.python,input:'3\n1 2 3',expected:'6'};
const b64=(v:string)=>Buffer.from(v).toString('base64');
beforeEach(()=>vi.stubGlobal('fetch',sandbox));
afterEach(()=>{vi.unstubAllGlobals();sandbox.mockReset()});

it('sends only sandbox fields, never expected output or credentials',async()=>{
  sandbox.mockResolvedValue(Response.json({status:{id:3},stdout:b64('6\r\n'),time:'0.052',memory:1024}));
  expect(await (await request(job)).json()).toMatchObject({verdict:'Accepted',seconds:.052,memoryKB:1024,output:'6\r\n'});
  const [url,options]=sandbox.mock.calls[0];
  expect(new URL(url).origin).toBe('https://ce.judge0.com');
  expect(options.headers).toEqual({'Content-Type':'application/json'});
  const body=JSON.parse(options.body);
  expect(body).toMatchObject({enable_network:false,source_code:b64(job.source),stdin:b64(job.input),language_id:100});
  expect(body).not.toHaveProperty('expected_output');
});

it.each([[3,'Wrong Answer'],[5,'Time Limit Exceeded'],[6,'Compilation Error'],[8,'Output Limit Exceeded'],[11,'Runtime Error']] as const)('maps status %i to %s',async(id,verdict)=>{
  sandbox.mockResolvedValue(Response.json({status:{id},stdout:b64('7'),stderr:b64('details')}));
  expect(await (await request(job)).json()).toMatchObject({verdict,diagnostic:'details'});
});

it('runs without an expected result without claiming acceptance',async()=>{
  sandbox.mockResolvedValue(Response.json({status:{id:3},stdout:null}));
  expect(await (await request({...job,mode:'run',expected:''})).json()).toMatchObject({verdict:'Finished',output:''});
});

it.each([{language:'shell'},{source:'   '},{expected:' '},{enable_network:true},{source:'x'.repeat(50001)}])('rejects invalid settings',async patch=>{
  expect((await request({...job,...patch})).status).toBe(400);
  expect(sandbox).not.toHaveBeenCalled();
});
it('caps streamed bodies',async()=>{
  expect((await request({source:'x'.repeat(270000)})).status).toBe(413);
  expect(sandbox).not.toHaveBeenCalled();
});
it.each([{status:{id:13}}, {status:{id:3}}, {status:{id:2}}])('never passes an inconclusive response',async data=>{
  sandbox.mockResolvedValue(Response.json(data));
  expect((await request(job)).status).toBe(502);
});
it('keeps provider errors private',async()=>{
  sandbox.mockResolvedValue(new Response('private-message',{status:503}));
  const response=await request(job);
  expect(response.status).toBe(502);
  expect(await response.text()).not.toContain('private-message');
});
