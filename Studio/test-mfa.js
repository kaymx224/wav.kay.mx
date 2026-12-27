'use strict';
// Runs the browser auth controller with fake DOM and mock Supabase responses.
// No real account, credentials, session, factor, or network requests are used.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync(require('node:path').join(__dirname,'../Docs/studio.js'),'utf8');
const tick=()=>new Promise(r=>setImmediate(r));
const factorId='10000000-0000-4000-8000-000000000001';
const fakeToken=aal=>'e30.'+Buffer.from(JSON.stringify({aal,exp:Math.floor(Date.now()/1000)+3600})).toString('base64url')+'.test';
async function harness({authorized=true,enrolled=false}={}){
 const nodes=new Map(),calls=[],store=new Map(),state={aal:'aal1',factor:enrolled?'verified':null};
 function node(id=''){return {id,value:'',textContent:'',hidden:id==='workspace',disabled:false,handlers:{},children:[],classList:{toggle(){}},addEventListener(n,fn){this.handlers[n]=fn},replaceChildren(...children){this.children=children;this.value=''},append(...children){this.children.push(...children);if(!this.value&&children[0]?.value)this.value=children[0].value},setAttribute(){},removeAttribute(k){delete this[k]},pause(){},load(){},focus(){},select(){},click(){},play:async()=>{}}}
 function select(q){const id=q.replace('#','');if(!nodes.has(id))nodes.set(id,node(id));return nodes.get(id)}
 function response(data,status=200){return {ok:status<400,status,json:async()=>data}}
 const fetch=async(url,options={})=>{const path=new URL(url).pathname+new URL(url).search;calls.push({path,method:options.method,body:options.body});
  if(path.includes('/token?grant_type=password'))return response({access_token:fakeToken('aal1'),refresh_token:'test-refresh',expires_in:3600});
  if(path.endsWith('/auth/v1/user'))return response({id:'owner-test',factors:state.factor?[{id:factorId,factor_type:'totp',status:state.factor,friendly_name:'Test device'}]:[]});
  if(path.endsWith('/kaymx_can_enroll'))return response(authorized);
  if(path.endsWith('/kaymx_is_owner'))return response(authorized&&state.aal==='aal2');
  if(path.endsWith('/auth/v1/factors')){state.factor='unverified';return response({id:factorId,totp:{secret:'MOCK_ONLY',qr_code:'<svg xmlns="http://www.w3.org/2000/svg"></svg>'}})}
  if(path.endsWith('/challenge'))return response({id:'mock-challenge'});
  if(path.endsWith('/verify')){const body=JSON.parse(options.body);if(body.code!=='123456')return response({error_code:'invalid_code'},400);state.factor='verified';state.aal='aal2';return response({access_token:fakeToken('aal2'),refresh_token:'test-refresh2',expires_in:3600})}
  if(path.includes('kaymx_studio_drafts')||path.includes('kaymx_public_beats')){assert.equal(state.aal,'aal2');return response([])}
  if(path.includes('/logout'))return response(null);
  throw new Error('Unexpected path: '+path)
 };
 const context={window:{KAYMX_SUPABASE:{url:'https://test.supabase.co',publishableKey:'sb_publishable_test'},KAYMX_AUDIO:{}},document:{querySelector:select,querySelectorAll:()=>[],createElement:()=>node()},location:{pathname:'/studio.html',search:'',hash:'',replace(){}},history:{replaceState(){}},sessionStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},fetch,URL,atob,console,Date,Map,navigator:{clipboard:{writeText:async()=>{}}}};
 vm.runInNewContext(source,context);await tick();
 async function event(id,type){const n=select('#'+id);assert.ok(n.handlers[type],id+' lacks '+type);n.handlers[type]({preventDefault(){},target:n});await tick();await tick()}
 async function login(){select('#login-email').value='test@example.invalid';select('#login-password').value='test-only';await event('login-form','submit')}
 return {select,store,calls,event,login,state}
}
(async()=>{
 const a=await harness();await a.login();assert.equal(a.select('#mfa-panel').hidden,false);assert.equal(a.select('#workspace').hidden,true);assert.equal(a.store.size,0);assert.ok(!a.calls.some(c=>c.path.includes('kaymx_studio_drafts')));await a.event('mfa-enroll','click');assert.equal(a.select('#mfa-setup').hidden,false);assert.equal(a.select('#mfa-secret').value,'MOCK_ONLY');a.select('#mfa-code').value='654321';await a.event('mfa-verify','submit');assert.equal(a.select('#workspace').hidden,true);assert.equal(a.store.size,0);a.select('#mfa-code').value='123456';await a.event('mfa-verify','submit');assert.equal(a.select('#workspace').hidden,false);assert.equal(a.select('#mfa-secret').value,'');assert.equal(a.store.size,1);assert.ok(a.calls.some(c=>c.path.includes('kaymx_studio_drafts')));
 const b=await harness({authorized:false});await b.login();assert.equal(b.select('#workspace').hidden,true);assert.ok(!b.calls.some(c=>c.path.endsWith('/factors')));assert.ok(!b.calls.some(c=>c.path.includes('kaymx_studio_drafts')));
 const c=await harness({enrolled:true});await c.login();assert.equal(c.select('#mfa-enroll').hidden,true);c.select('#mfa-code').value='123456';await c.event('mfa-verify','submit');assert.equal(c.select('#workspace').hidden,false);assert.ok(!c.calls.some(c=>c.path.endsWith('/factors')));
 console.log('PASS: unauthorized account rejected, password-only session locked, TOTP enrollment and invalid-code retry, verified sign-in, secrets cleared, data requested only after MFA.');
})().catch(e=>{console.error(e);process.exitCode=1});
