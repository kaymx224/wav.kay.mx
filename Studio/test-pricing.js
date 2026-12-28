'use strict';
// Isolated UI/API tests with synthetic listings; no live prices, uploads, credentials or audio.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const read=n=>fs.readFileSync(path.join(__dirname,'../Docs/',n),'utf8');
const tick=()=>new Promise(r=>setImmediate(r));
function fakeDom(){
 const nodes=new Map();
 function node(tag='div',id=''){return {tag,id,value:'',className:'',textContent:'',hidden:id==='workspace',disabled:false,handlers:{},children:[],style:{},classList:{toggle(){},contains(){return false}},addEventListener(n,fn){this.handlers[n]=fn},replaceChildren(...children){this.children=children;if(tag==='select')this.value=children[0]?.value||''},append(...children){this.children.push(...children)},setAttribute(){},removeAttribute(k){delete this[k]},pause(){},load(){},focus(){},select(){},querySelector(sel){return get(sel)},showModal(){this.open=true},close(){this.open=false},play:async()=>{},contains(){return false},insertBefore(){}}}
 function get(sel){if(!nodes.has(sel))nodes.set(sel,node('div',sel.replace('#','')));return nodes.get(sel)}
 const document={querySelector:get,querySelectorAll:()=>[],createElement:(tag)=>node(tag),addEventListener(){}};
 return {get,node,document};
}
const reply=data=>({ok:true,status:200,json:async()=>data});
const fakeJwt='e30.'+Buffer.from(JSON.stringify({aal:'aal2',exp:Math.floor(Date.now()/1000)+3600})).toString('base64url')+'.fixture';
const uid='10000000-0000-4000-8000-000000000001';
const preview=uid+'/20000000-0000-4000-8000-000000000002.wav';
(async()=>{
 const {get,document}=fakeDom(),calls=[],stored=new Map();
 const row={id:uid,title:'Fixture',genre:'Trap',subgenre:'',musical_key:'A minor',bpm:140,duration:60,preview_start:0,preview_end:30,price_cents:null};
 const pub={id:uid,preview_path:preview,published_at:'2026-01-01',price_cents:null};
 let masterUploads=0;
 const fetch=async(url,opts={})=>{const p=new URL(url),body=opts.body?JSON.parse(opts.body):null;calls.push({path:p.pathname,method:opts.method,body});
  if(p.pathname.endsWith('kaymx_studio_drafts')){if(opts.method==='PATCH')Object.assign(row,body);return reply([row]);}
  if(p.pathname.endsWith('kaymx_public_beats')){if(opts.method==='PATCH'||opts.method==='POST')Object.assign(pub,body);return reply([pub]);}
  if(p.pathname.includes('/storage/'))return reply({});
  throw Error('Unexpected request '+p.pathname);
 };
 class XHR{constructor(){this.upload={};this.status=200;}open(method,url){this.url=url;}setRequestHeader(){}send(){masterUploads++;this.onload();}}
 const window={KAYMX_SUPABASE:{url:'https://test.supabase.co',publishableKey:'sb_publishable_fixture'},KAYMX_AUDIO:{validateSelection:(a,b)=>[a,b],encodePreview:()=>({seconds:30,blob:{}})}};
 const code=read('studio.js').replace('  init();','  window.__fixture={priceCents,details,saveDraft,setup(){saveSession({access_token:fakeJwt,refresh_token:"fake",expires_in:3600});current={...testRow};decoded={};publicRows.set(current.id,{...testPub});}}; init();');
 vm.runInNewContext(code,{window,document,URL,atob,Date,Map,fetch,XMLHttpRequest:XHR,crypto:{randomUUID:()=> '30000000-0000-4000-8000-000000000003'},location:{pathname:'/studio.html',search:'',hash:'',replace(){}},history:{replaceState(){}},sessionStorage:{setItem:(k,v)=>stored.set(k,v),removeItem:k=>stored.delete(k),getItem:k=>stored.get(k)||null},navigator:{clipboard:{}},fakeJwt,testRow:row,testPub:pub});
 await tick();const test=window.__fixture;test.setup();get('#beat-title').value='Fixture';get('#beat-genre').value='Trap';get('#beat-bpm').value='140';get('#start-sec').value='0';get('#end-sec').value='30';
 for(const [raw,expected] of [['',null],['0',0],['499.99',49999],['.50',50],['9999999.99',999999999]]){get('#beat-price').value=raw;assert.equal(test.priceCents(),expected)}
 for(const raw of ['-2','2.123','1e4','10000000.00','abc']){get('#beat-price').value=raw;assert.throws(()=>test.priceCents())}
 get('#beat-price').value='349.99';await test.saveDraft();assert.equal(row.price_cents,34999);
 get('#beat-price').value='599.50';get('#update-price').handlers.click({});await tick();await tick();assert.equal(row.price_cents,59950);assert.equal(pub.price_cents,59950);assert.equal(masterUploads,0);assert.equal(get('#studio-status').textContent,'Public price updated — no audio re-upload required.');
 get('#beat-price').value='';get('#update-price').handlers.click({});await tick();await tick();assert.equal(pub.price_cents,null);
 get('#beat-price').value='750.25';get('#beat-form').handlers.submit({preventDefault(){}});await tick();await tick();assert.equal(pub.price_cents,75025);assert.equal(masterUploads,1);
 // Simulate the public page consuming the real API fields.
 const ui=fakeDom(),cards=[
  {id:uid,title:'Priced fixture',genre:'Trap',bpm:140,musical_key:'Am',preview_path:preview,preview_seconds:30,price_cents:49999},
  {id:'40000000-0000-4000-8000-000000000004',title:'Quote fixture',genre:'Trap',bpm:110,musical_key:'C',preview_path:'40000000-0000-4000-8000-000000000004/50000000-0000-4000-8000-000000000005.wav',preview_seconds:30,price_cents:null},
  {id:'60000000-0000-4000-8000-000000000006',title:'Zero fixture',genre:'Trap',bpm:110,musical_key:'C',preview_path:'60000000-0000-4000-8000-000000000006/70000000-0000-4000-8000-000000000007.wav',preview_seconds:30,price_cents:0}];
 function Option(text,value){this.textContent=text;this.value=value;}
 const publicWindow={KAYMX_STORE:{salesMode:'dm'},KAYMX_BEATS:[],KAYMX_SUPABASE:{url:'https://test.supabase.co',publishableKey:'sb_publishable_fixture'},addEventListener(){}};
 vm.runInNewContext(read('beats.js'),{window:publicWindow,document:ui.document,URL,atob,Intl,Option,location:{href:'https://test.example/beats.html',origin:'https://test.example'},fetch:async(url)=>{assert.match(url,/price_cents/);return reply(cards)},navigator:{clipboard:{}},innerWidth:1000});
 await tick();await tick();
 const result=ui.get('#beat-list').children;assert.equal(result.length,3);
 function find(n,cls){if(n.className===cls)return n;for(const c of n.children){const x=find(c,cls);if(x)return x}return null;}
 const money=n=>n.replace(/[\s\u00a0]/g,'');
 assert.match(money(find(result[0],'beat-price').textContent),/R499[,.]99/);assert.equal(find(result[1],'beat-price').textContent,'Request quote');assert.match(money(find(result[2],'beat-price').textContent),/R0/);
 const action=find(result[0],'cta secondary');action.handlers.click({});assert.match(ui.get('#order-request').value,/Listed price:/);assert.match(money(ui.get('#order-request').value),/R499[,.]99/);
 const audio=find(result[0],'beat-audio');audio.handlers.play();assert.equal(find(result[0],'beat-listen-prompt').hidden,false);
 console.log('PASS: rand cents validation, private save, price-only public update without upload, publish price, public exact price/quote/zero, DM amount and playback prompt.');
})().catch(e=>{console.error(e);process.exitCode=1;});
