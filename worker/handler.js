import { validateName } from '../wordFilter.js';
import { filename } from '../imageGenerator.js';

// Reject oversized bodies even when Content-Length is missing or incorrect.
async function readJson(request) {
  const limit=4096;
  if(Number(request.headers.get('Content-Length'))>limit || !request.body) throw new Error('Invalid request body');
  const reader=request.body.getReader(); let total=0; const decoder=new TextDecoder(); let text='';
  try {
    while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;
      if(total>limit){await reader.cancel();throw new Error('Invalid request body');}text+=decoder.decode(value,{stream:true});}
    return JSON.parse(text+decoder.decode());
  } finally {reader.releaseLock();}
}
export function createHandler(renderPng, fetcher=fetch) {
  return async (request,env)=>{
    const origin=request.headers.get('Origin');
    const allowed=Boolean(env.ALLOWED_ORIGIN && origin===env.ALLOWED_ORIGIN);
    const headers={'Content-Type':'application/json','Cache-Control':'no-store','Vary':'Origin'};
    if(allowed){headers['Access-Control-Allow-Origin']=origin;headers['Access-Control-Allow-Methods']='POST, OPTIONS';headers['Access-Control-Allow-Headers']='Content-Type';}
    const reply=(status,message,sent=false)=>new Response(JSON.stringify({sent,message}),{status,headers});
    if(!allowed)return reply(403,'Request not permitted.');
    if(new URL(request.url).pathname!=='/send')return reply(404,'Not found.');
    if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
    if(request.method!=='POST')return reply(405,'Method not allowed.');
    if(!env.RESEND_API_KEY || !env.TURNSTILE_SECRET_KEY || !env.RECIPIENT_EMAIL || !env.SENDER_EMAIL || !env.ASSET_BASE_URL || !env.RATE_LIMITER || !env.GLOBAL_LIMITER)return reply(503,'Email is not configured.');
    if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type')||''))return reply(415,'Expected JSON.');
    try {
      const ip=request.headers.get('CF-Connecting-IP')||'unknown';
      if(!(await env.RATE_LIMITER.limit({key:ip})).success)return reply(429,'Too many requests. Try again shortly.');
      let body;try{body=await readJson(request);}catch{return reply(400,'Invalid request.');}
      if(!body || typeof body!=='object' || Array.isArray(body) || Object.keys(body).some(key=>!['name','token'].includes(key)))return reply(400,'Invalid request.');
      const validation=validateName(body.name);
      if(!validation.valid)return reply(400,validation.message);
      if(typeof body.token!=='string'||!body.token||body.token.length>2048)return reply(400,'Complete verification.');
      const verify=await fetcher('https://challenges.cloudflare.com/turnstile/v0/siteverify',{
        method:'POST',body:new URLSearchParams({secret:env.TURNSTILE_SECRET_KEY,response:body.token,remoteip:ip}),signal:AbortSignal.timeout(10000)
      });
      if(!verify.ok)return reply(503,'Verification is unavailable. Try again.');
      const challenge=await verify.json();
      if(!challenge.success || challenge.action!=='send_image' || challenge.hostname!==new URL(env.ALLOWED_ORIGIN).hostname)return reply(403,'Verification failed. Try again.');
      if(!(await env.GLOBAL_LIMITER.limit({key:'send'})).success)return reply(429,'Email service is busy. Try again shortly.');
      // Only a validated name enters the renderer. The client cannot supply an image or recipient.
      const content=await renderPng(validation.name,env.ASSET_BASE_URL);
      const provider=await fetcher('https://api.resend.com/emails',{
        method:'POST',headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json'},
        body:JSON.stringify({from:env.SENDER_EMAIL,to:[env.RECIPIENT_EMAIL],subject:'CellaVision Name Generator',text:'A generated name image is attached.',attachments:[{filename:filename(validation.name),content}]}),signal:AbortSignal.timeout(15000)
      });
      if(!provider.ok)return reply(502,'Email provider could not accept the message. Try again later.');
      const accepted=await provider.json();
      if(!accepted.id)return reply(502,'Email acceptance could not be confirmed.');
      return reply(200,'Email accepted for delivery.',true);
    } catch {return reply(502,'Email service unavailable. Please try again later.');}
  };
}
