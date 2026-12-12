import { judge } from '@/lib/judge';
import { requestSchema } from '@/lib/playground';

export const maxDuration = 30;
const limit = 256 * 1024;
const buckets = new Map<string,{until:number,count:number}>();
let active = 0;
function allowed(ip:string) {
  const now = Date.now();
  if (buckets.size >= 2048) {
    for (const [key,value] of buckets) if(value.until <= now) buckets.delete(key);
    if (buckets.size >= 2048 && !buckets.has(ip)) return false;
  }
  let bucket = buckets.get(ip);
  if (!bucket || bucket.until <= now) {
    bucket = {until:now+60000,count:0};
    buckets.set(ip,bucket);
  }
  return ++bucket.count <= 20;
}

function fail(error:string,status:number) {
  return Response.json({error},{status});
}

export async function POST(req:Request) {
  if (req.headers.get('sec-fetch-site') === 'cross-site') return fail('Open the playground to run code.',403);
  if (req.headers.get('content-type')?.split(';')[0] !== 'application/json') return fail('JSON required.',415);
  const ip = req.headers.get('x-vercel-forwarded-for') ?? req.headers.get('x-real-ip') ?? 'local';
  if (!allowed(ip) || active >= 8) return fail('Runner busy or rate limited. Retry in a minute.',429);
  if (Number(req.headers.get('content-length')) > limit) return fail('Request too large.',413);
  const reader = req.body?.getReader();
  if (!reader) return fail('Missing request.',400);
  const chunks:Uint8Array[] = [];
  let length = 0;
  let body:unknown;
  try {
    while(true) {
      const chunk = await reader.read();
      if(chunk.done) break;
      length += chunk.value.length;
      if(length > limit) {
        await reader.cancel();
        return fail('Request too large.',413);
      }
      chunks.push(chunk.value);
    }
    body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch { return fail('Invalid JSON.',400); }
  const job = requestSchema.safeParse(body);
  if(!job.success) return fail('Check language, source and test data. Submit requires expected output.',400);
  if (active >= 8) return fail('Runner busy. Retry shortly.',429);
  active++;
  try {
    return Response.json(await judge(job.data),{headers:{'Cache-Control':'no-store'}});
  } catch (error) {
    if (error instanceof Error && error.name === 'TimeoutError') return fail('Runner did not respond in time. Retry shortly.',504);
    return fail('Sandbox unavailable or no conclusive result. Please retry.',502);
  } finally { active--; }
}
