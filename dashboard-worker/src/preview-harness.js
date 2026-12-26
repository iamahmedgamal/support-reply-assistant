// Preview-only test harness. NO production bindings, personal records, secrets, or write methods.
// This branch must never be merged; production host always rejects this harness.
import bridge from './worker.bridge.test.mjs';
import candidate from './worker.js';
const fixture={hubs:[{id:'hub-customers',name:'Synthetic',desc:'Test only',order:1}],sections:[{id:'general',name:'Synthetic',hub:'hub-customers',order:1}],cases:[{id:'case1',title:'Synthetic case',section:'general',sectionName:'Synthetic',order:1,replies:[{id:'reply1',kind:'rider',stage:'',title:'Synthetic reply',body:'Test 42',f:'Test 42',en:'Test 42',enf:'Test 42',orig:'Test 42',prov:'src',full:true,review:false,fields:[]}]}]};
const store=new Map([['data:cases.js','window.CASES_DATA='+JSON.stringify(fixture)+';'],['data:procedures.js','window.PROCEDURES={};'],['data:templates.js','window.TEMPLATE_DATA={templates:[]};']]);
const fakeAuthHash="pbkdf2$100000$c3ludGhldGljLWZpeHR1cmU=$kmZS/FloKXlwGiqu7sUeb1iInt4eRn/3/j2tJSY+Sm8=";
export default {async fetch(req,env){
 const url=new URL(req.url);
 if(env.QA_PREVIEW!=='1'||url.hostname==='bolt-support-templates.ahmedgamalhq.workers.dev')return new Response('Preview harness refused outside isolated preview',{status:403});
 if(!['GET','HEAD'].includes(req.method)&&!['/api/login','/api/logout'].includes(url.pathname))return new Response('Preview is read-only',{status:405});
 const safeEnv={SESSION_SECRET:'synthetic-auth-fixture-not-real',AUTH_HASH:fakeAuthHash,STORE:{get:async k=>store.get(k)||null,put:async()=>{throw Error('Preview is read-only')}},ASSETS:env.ASSETS};
 const root=url.pathname==='/'||url.pathname==='/index.html';
 const shell=root&&url.searchParams.get('shell')==='old'?bridge:candidate;
 const cookie=req.headers.get('cookie')||'';
 const assetMode=root?(url.searchParams.get('assets')==='old'?'old':'new'):(cookie.includes('qa_asset_worker=old')?'old':'new');
 const worker=root?shell:assetMode==='old'?bridge:candidate;
 let result;try{result=await worker.fetch(req,safeEnv)}catch(e){return Response.json({syntheticPreviewError:String(e?.name||"Error"),message:String(e?.message||"").slice(0,180)},{status:500})}
 if(root){const out=new Response(result.body,result);out.headers.append('set-cookie','qa_asset_worker='+assetMode+'; Path=/; Secure; SameSite=Strict');out.headers.set('X-QA-Preview','synthetic-read-only');return out}
 return result;
}};
