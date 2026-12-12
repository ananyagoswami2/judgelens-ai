import { z } from 'zod';
import { requestSchema, type Result } from './playground';

const languageIds = { cpp: 105, python: 100, java: 91, javascript: 102 };
const endpoint = 'https://ce.judge0.com/submissions';
const encode = (s:string) => Buffer.from(s).toString('base64');
const decode = (s?:string|null) => Buffer.from(s ?? '', 'base64').toString('utf8');
const responseSchema = z.object({
  status: z.object({id:z.number().int()}),
  stdout:z.string().nullish(), stderr:z.string().nullish(),
  compile_output:z.string().nullish(), message:z.string().nullish(),
  memory:z.number().nonnegative().nullish(), time:z.coerce.number().nonnegative().nullish()
});
const normalize = (s:string) => s.replace(/\r\n?/g,'\n').trimEnd();

export async function judge(job:z.infer<typeof requestSchema>):Promise<Result> {
  const response = await fetch(endpoint + '?base64_encoded=true&wait=true', {
    method:'POST', redirect:'error', cache:'no-store', signal:AbortSignal.timeout(22000),
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({
      language_id:languageIds[job.language], source_code:encode(job.source), stdin:encode(job.input),
      enable_network:false, cpu_time_limit:3, wall_time_limit:8, memory_limit:262144, max_file_size:64
    })
  });
  if (!response.ok) throw new Error('Runner unavailable');
  const data = responseSchema.parse(await response.json());
  const id = data.status.id;
  const output = decode(data.stdout);
  const diagnostic = [decode(data.compile_output),decode(data.stderr),decode(data.message)].filter(Boolean).join('\n');
  let verdict: Result['verdict'];
  if (id === 3) {
    if (data.stdout === undefined) throw new Error('Missing output');
    verdict = !job.expected.trim() ? 'Finished' :
      normalize(output) === normalize(job.expected) ? 'Accepted' : 'Wrong Answer';
  } else if (id === 5) verdict = 'Time Limit Exceeded';
  else if (id === 6) verdict = 'Compilation Error';
  else if (id === 8) verdict = 'Output Limit Exceeded';
  else if (id >= 7 && id <= 12) verdict = /out of memory|MemoryError|bad_alloc|OutOfMemoryError/i.test(diagnostic) ? 'Memory Limit Exceeded' : 'Runtime Error';
  else throw new Error('Inconclusive execution');
  return {verdict,output,diagnostic,seconds:data.time ?? null,memoryKB:data.memory ?? null};
}
