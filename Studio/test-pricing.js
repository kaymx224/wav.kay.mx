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
 const row={id:uid,title:'Fixture',genre:'Trap',subgenre:'',musical_key:'A minor',bpm:140,duration:60,preview_start:0,preview_end:30,price_cents:null,price_usd_cents:null,price_gbp_pence:null};
 const pub={id:uid,preview_path:preview,published_at:'2026-01-01',price_cents:null,price_usd_cents:null,price_gbp_pence:null};
 let masterUploads=0,fxCalls=0,fxMode='ok';
 const rateDate=new Date().toISOString().slice(0,10),mockRates=[{date:rateDate,base:'ZAR',quote:'USD',rate:0.05},{date:rateDate,base:'ZAR',quote:'GBP',rate:0.04}];
 const fetch=async(url,opts={})=>{const p=new URL(url),body=opts.body?JSON.parse(opts.body):null;calls.push({path:p.pathname,method:opts.method,body});
  if(p.hostname==='api.frankfurter.dev'){
   fxCalls++;assert.equal(p.pathname,'/v2/rates');assert.equal(p.searchParams.get('base'),'zar');assert.equal(p.searchParams.get('quotes'),'usd,gbp');assert.equal(p.searchParams.get('providers'),'ecb');assert.equal(opts.credentials,'omit');assert.equal(opts.referrerPolicy,'no-referrer');assert.equal(opts.body,undefined);assert.equal(opts.headers,undefined);
   if(fxMode==='offline')throw Error('Network unavailable');
   if(fxMode==='stale')return reply(mockRates.map(r=>({...r,date:'2000-01-01'})));
   if(fxMode==='missing')return reply(mockRates.slice(0,1));
   return reply(mockRates);
  }
  if(p.pathname.endsWith('kaymx_studio_drafts')){if(opts.method==='PATCH')Object.assign(row,body);return reply([row]);}
  if(p.pathname.endsWith('kaymx_public_beats')){if(opts.method==='PATCH'||opts.method==='POST')Object.assign(pub,body);return reply([pub]);}
  if(p.pathname.includes('/storage/'))return reply({});
  throw Error('Unexpected request '+p.pathname);
 };
 class XHR{constructor(){this.upload={};this.status=200;}open(method,url){this.url=url;}setRequestHeader(){}send(){masterUploads++;this.onload();}}
 const window={KAYMX_SUPABASE:{url:'https://test.supabase.co',publishableKey:'sb_publishable_fixture'},KAYMX_AUDIO:{validateSelection:(a,b)=>[a,b],encodePreview:()=>({seconds:30,blob:{}})}};
 const code=read('studio.js').replace('  init();','  window.__fixture={priceCents,details,saveDraft,loadDraft,roundUpPrice,parseRates,updateComputedPrices,prices,setup(){saveSession({access_token:fakeJwt,refresh_token:"fake",expires_in:3600});current={...testRow};decoded={};publicRows.set(current.id,{...testPub});}}; init();');
 vm.runInNewContext(code,{window,document,URL,atob,Date,Map,fetch,AbortController,setTimeout,clearTimeout,XMLHttpRequest:XHR,crypto:{randomUUID:()=> '30000000-0000-4000-8000-000000000003'},location:{pathname:'/studio.html',search:'',hash:'',replace(){}},history:{replaceState(){}},sessionStorage:{setItem:(k,v)=>stored.set(k,v),removeItem:k=>stored.delete(k),getItem:k=>stored.get(k)||null},navigator:{clipboard:{}},fakeJwt,testRow:row,testPub:pub});
 await tick();const test=window.__fixture;test.setup();get('#beat-title').value='Fixture';get('#beat-genre').value='Trap';get('#beat-bpm').value='140';get('#start-sec').value='0';get('#end-sec').value='30';
 for(const [raw,expected] of [['',null],['0',0],['499.99',49999],['.50',50],['9999999.99',999999999]]){get('#beat-price').value=raw;assert.equal(test.priceCents(),expected)}
 for(const raw of ['-2','2.123','1e4','10000000.00','abc']){get('#beat-price').value=raw;assert.throws(()=>test.priceCents())}
 // Daily reference-rate parsing, precise ceiling rounding, exact multiples and tiny amounts.
 for(const [cents,rate,expected] of [[0,0.05,0],[1,0.05,500],[10000,0.05,500],[10001,0.05,1000],[50000,0.04,2000],[50001,0.04,2500],[75025,0.05,4000],[75025,0.04,3500],[100000000,0.000005,500]]){
  assert.equal(test.roundUpPrice(cents,rate),expected);
 }
 for(const rate of [0,-1,NaN,Infinity])assert.throws(()=>test.roundUpPrice(50000,rate));
 assert.throws(()=>test.roundUpPrice(999999999,10));
 assert.equal(test.parseRates(mockRates).USD,0.05);
 for(const invalid of [[],[mockRates[0]],[...mockRates,mockRates[0]],mockRates.map(r=>({...r,date:'2000-01-01'})),mockRates.map(r=>({...r,date:'2099-01-01'})),mockRates.map(r=>({...r,date:'2026-02-30'})),mockRates.map(r=>({...r,rate:0})),[{...mockRates[0],base:'EUR'},mockRates[1]]])assert.throws(()=>test.parseRates(invalid));
 // Test automatic field population, cache reuse and the exact payload (not editable foreign inputs).
 get('#beat-price').value='349.99';get('#beat-price').handlers.input({});await tick();await tick();
 assert.equal(get('#beat-price-usd').value,'20.00');assert.equal(get('#beat-price-gbp').value,'15.00');assert.match(get('#fx-status').textContent,new RegExp(rateDate));assert.equal(fxCalls,1);
 await test.saveDraft();assert.equal(row.price_cents,34999);assert.equal(row.price_usd_cents,2000);assert.equal(row.price_gbp_pence,1500);assert.equal(fxCalls,1);
 get('#beat-price').value='599.50';get('#update-price').handlers.click({});await tick();await tick();assert.equal(pub.price_cents,59950);assert.equal(pub.price_usd_cents,3000);assert.equal(pub.price_gbp_pence,2500);assert.equal(row.price_usd_cents,3000);assert.equal(row.price_gbp_pence,2500);assert.equal(masterUploads,0);assert.equal(get('#studio-status').textContent,'Public prices updated — no audio re-upload required.');assert.equal(fxCalls,1);
 // Unavailable or stale data may not overwrite the previous saved prices.
 fxMode='stale';get('#refresh-rates').handlers.click({});await tick();await tick();assert.equal(get('#beat-price-usd').value,'');assert.match(get('#fx-status').textContent,/unavailable/);assert.equal(fxCalls,2);
 get('#beat-price').value='900.00';get('#update-price').handlers.click({});await tick();await tick();assert.equal(row.price_cents,59950);assert.equal(pub.price_cents,59950);assert.equal(pub.price_usd_cents,3000);assert.equal(masterUploads,0);
 fxMode='offline';get('#refresh-rates').handlers.click({});await tick();await tick();assert.equal(get('#beat-price-gbp').value,'');assert.match(get('#fx-status').textContent,/unavailable/);
 // Blank and zero rates are deterministic and work even when the FX provider is unavailable.
 get('#beat-price').value='';get('#update-price').handlers.click({});await tick();await tick();assert.equal(pub.price_cents,null);assert.equal(pub.price_usd_cents,null);assert.equal(pub.price_gbp_pence,null);
 get('#beat-price').value='0';get('#update-price').handlers.click({});await tick();await tick();assert.equal(pub.price_cents,0);assert.equal(pub.price_usd_cents,0);assert.equal(pub.price_gbp_pence,0);assert.equal(get('#beat-price-usd').value,'0.00');
 fxMode='ok';get('#beat-price').value='750.25';get('#refresh-rates').handlers.click({});await tick();await tick();assert.equal(get('#beat-price-usd').value,'40.00');assert.equal(get('#beat-price-gbp').value,'35.00');
 get('#beat-form').handlers.submit({preventDefault(){}});await tick();await tick();assert.equal(pub.price_cents,75025);assert.equal(pub.price_usd_cents,4000);assert.equal(pub.price_gbp_pence,3500);assert.equal(masterUploads,1);
 assert.equal(fxCalls,4);
 // The international price inputs cannot be accidentally edited by the user.
 const html=read('studio.html');assert.match(html,/id="beat-price-usd"[^>]*readonly/);assert.match(html,/id="beat-price-gbp"[^>]*readonly/);assert.match(html,/connect-src[^;]*https:\/\/api\.frankfurter\.dev\/v2\/rates/);
 // Simulate the public page consuming the real API fields.
 const cards=[
  {id:uid,title:'Priced fixture',genre:'Trap',bpm:140,musical_key:'Am',preview_path:preview,preview_seconds:30,price_cents:49999,price_usd_cents:2999,price_gbp_pence:2399},
  {id:'40000000-0000-4000-8000-000000000004',title:'Quote fixture',genre:'Trap',bpm:110,musical_key:'C',preview_path:'40000000-0000-4000-8000-000000000004/50000000-0000-4000-8000-000000000005.wav',preview_seconds:30,price_cents:null},
  {id:'60000000-0000-4000-8000-000000000006',title:'Zero fixture',genre:'Trap',bpm:110,musical_key:'C',preview_path:'60000000-0000-4000-8000-000000000006/70000000-0000-4000-8000-000000000007.wav',preview_seconds:30,price_cents:0},
  {id:'80000000-0000-4000-8000-000000000008',title:'USD only fixture',genre:'Trap',bpm:110,musical_key:'C',preview_path:'80000000-0000-4000-8000-000000000008/90000000-0000-4000-8000-000000000009.wav',preview_seconds:30,price_cents:null,price_usd_cents:1000,price_gbp_pence:null},
  {id:'a0000000-0000-4000-8000-000000000008',title:'GBP only fixture',genre:'Trap',bpm:110,musical_key:'C',preview_path:'a0000000-0000-4000-8000-000000000008/b0000000-0000-4000-8000-000000000009.wav',preview_seconds:30,price_cents:null,price_usd_cents:null,price_gbp_pence:0}];
 function Option(text,value){this.textContent=text;this.value=value;}
 const publicWindow={KAYMX_STORE:{salesMode:'dm'},KAYMX_BEATS:[],KAYMX_SUPABASE:{url:'https://test.supabase.co',publishableKey:'sb_publishable_fixture'},addEventListener(){}};
 async function loadStore(zone,language,storage=new Map(),storageDisabled=false){
  const ui=fakeDom();
  const regionalIntl={DateTimeFormat:()=>({resolvedOptions:()=>({timeZone:zone})}),Locale:Intl.Locale,NumberFormat:Intl.NumberFormat};
  const localStorage={getItem:k=>{if(storageDisabled)throw Error('Blocked');return storage.get(k)||null},setItem:(k,v)=>{if(storageDisabled)throw Error('Blocked');storage.set(k,v)},removeItem:k=>{if(storageDisabled)throw Error('Blocked');storage.delete(k)}};
  vm.runInNewContext(read('beats.js'),{window:publicWindow,document:ui.document,URL,atob,Intl:regionalIntl,Option,location:{href:'https://test.example/beats.html',origin:'https://test.example'},fetch:async(url)=>{assert.match(url,/price_cents,price_usd_cents,price_gbp_pence/);return reply(cards)},navigator:{language,clipboard:{}},localStorage,innerWidth:1000});
  await tick();await tick();return ui;
 }
 function find(n,cls){if(n.className===cls)return n;for(const c of n.children){const x=find(c,cls);if(x)return x}return null;}
 const money=n=>n.replace(/[\s\u00a0]/g,'');
 const priceOf=(ui,index)=>money(find(ui.get('#beat-list').children[index],'beat-price').textContent);
 const switchTo=(ui,value)=>{ui.get('#beat-currency').value=value;ui.get('#beat-currency').handlers.change()};
 const orderFor=(ui,index)=>{find(ui.get('#beat-list').children[index],'cta secondary').handlers.click({});return money(ui.get('#order-request').value)};
 for(const [zone,language,currency,pattern] of [
  ['Africa/Johannesburg','en-US','ZAR',/^ZARR499[,.]99$/],
  ['Europe/London','en-US','GBP',/^GBP£23\.99$/],
  ['America/New_York','en-GB','USD',/^USD\$29\.99$/],
  ['Europe/Paris','fr-FR','USD',/^USD\$29\.99$/],
  ['Asia/Tokyo','ja-JP','USD',/^USD\$29\.99$/],
  ['UTC','en-ZA','ZAR',/^ZARR499[,.]99$/],
  ['Etc/UTC','en-GB','GBP',/^GBP£23\.99$/],
  ['','en','USD',/^USD\$29\.99$/]
 ]){
  const region=await loadStore(zone,language);
  assert.equal(region.get('#beat-currency-auto').textContent,'Automatic ('+currency+')');
  assert.equal(region.get('#beat-currency').value,'auto');
  assert.match(priceOf(region,0),pattern);
  assert.equal(find(region.get('#beat-list').children[0],'beat-prices').children.length,1);
  const dm=orderFor(region,0);assert.ok(dm.includes(priceOf(region,0)));assert.equal(region.get('#order-options').children.length,1);
 }
 const preferences=new Map(),region=await loadStore('Africa/Johannesburg','en-ZA',preferences);
 let result=region.get('#beat-list').children;assert.equal(result.length,5);
 assert.match(priceOf(region,0),/^ZARR499[,.]99$/);assert.equal(priceOf(region,1),'Requestquote');assert.match(priceOf(region,2),/^ZARR0/);
 assert.equal(priceOf(region,3),'Requestquote');assert.equal(find(result[3],'cta secondary').textContent,'Enquire');
 assert.match(orderFor(region,3),/Preferredcurrency:ZAR/);
 switchTo(region,'USD');assert.match(priceOf(region,0),/^USD\$29\.99$/);assert.match(priceOf(region,3),/^USD\$10\.00$/);
 assert.equal(priceOf(region,2),'Requestquote');assert.match(orderFor(region,0),/Listedprice:USD\$29\.99/);
 assert.equal(preferences.get('kaymx-store-currency'),'USD');
 const restored=await loadStore('Africa/Johannesburg','en-ZA',preferences);assert.equal(restored.get('#beat-currency').value,'USD');assert.match(priceOf(restored,0),/^USD/);
 switchTo(restored,'auto');assert.equal(preferences.has('kaymx-store-currency'),false);assert.match(priceOf(restored,0),/^ZAR/);
 switchTo(region,'GBP');assert.match(priceOf(region,0),/^GBP£23\.99$/);assert.match(priceOf(region,4),/^GBP£0\.00$/);assert.match(orderFor(region,0),/Listedprice:GBP£23\.99/);
 for(const [code,sort,expected] of [['USD','price-low',['USD only fixture','Priced fixture']],['USD','price-high',['Priced fixture','USD only fixture']],['GBP','price-low',['GBP only fixture','Priced fixture']],['ZAR','price-high',['Priced fixture','Zero fixture']]]){
  switchTo(region,code);region.get('#beat-sort').value=sort;region.get('#beat-sort').handlers.change();assert.deepEqual(region.get('#beat-list').children.slice(0,2).map(x=>find(x,'beat-card-title').textContent),expected);
  assert.equal(find(region.get('#beat-list').children[4],'beat-price').textContent,'Request quote');
 }
 const blocked=await loadStore('Europe/London','en-GB',new Map(),true);assert.match(priceOf(blocked,0),/^GBP/);switchTo(blocked,'USD');assert.match(priceOf(blocked,0),/^USD/);
 const audio=find(result[0],'beat-audio');audio.handlers.play();assert.equal(find(result[0],'beat-listen-prompt').hidden,false);
 console.log('PASS: Studio live-reference conversion, exact round-up, freshness validation, cache and API privacy, offline/stale protection, blank/zero pricing, save/publish without reupload for price-only changes, regional price display/sort/enquiry and playback prompt.');
})().catch(e=>{console.error(e);process.exitCode=1;});
