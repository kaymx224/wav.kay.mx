'use strict';
(() => {
  const $=s=>document.querySelector(s), cfg=window.KAYMX_SUPABASE||{}, audioTools=window.KAYMX_AUDIO;
  const storageKey='kaymx-studio-session-v2';
  const masters='kaymx-masters', previews='kaymx-previews', draftTable='kaymx_studio_drafts', publicTable='kaymx_public_beats';
  let session=null,user=null,rows=[],publicRows=new Map(),current=null,decoded=null,candidateUrl=null,file=null,busy=false;
  const loginStatus=$('#login-status'), status=$('#studio-status'), login=$('#login-panel'), workspace=$('#workspace');
  const text=(node,value,error=false)=>{node.textContent=value;node.classList.toggle('error',error)};
  const say=(value,error=false)=>text(status,value,error);
  function configured(){try{const u=new URL(cfg.url);const k=cfg.publishableKey||'';if(u.protocol!=='https:'||!u.hostname.endsWith('.supabase.co')||u.pathname!=='/'||u.search||u.hash||u.username||u.password)return false;if(k.startsWith('sb_publishable_'))return true;if(k.startsWith('eyJ')){const p=k.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');return JSON.parse(atob(p)).role==='anon'}return false}catch{return false}}
  const base=()=>cfg.url.replace(/\/$/,'');
  let authBusy=false, selectedFactor=null, refreshPromise=null;
  function jwtClaims(access){try{const p=access.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');return JSON.parse(atob(p))}catch{return {}}}
  function saveSession(s){if(!s?.access_token||!s?.refresh_token)throw new Error('Sign-in session unavailable. Sign in again.');session={access_token:s.access_token,refresh_token:s.refresh_token,expires_at:s.expires_at||jwtClaims(s.access_token).exp||Math.floor(Date.now()/1000)+(s.expires_in||3600)};try{if(jwtClaims(session.access_token).aal==='aal2')sessionStorage.setItem(storageKey,JSON.stringify(session));else sessionStorage.removeItem(storageKey)}catch{}}
  function clearSession(){session=null;user=null;selectedFactor=null;try{sessionStorage.removeItem(storageKey);sessionStorage.removeItem('kaymx-studio-session-v1');sessionStorage.removeItem('kaymx-studio-pkce-v1')}catch{}}
  function requestHeaders(token,extra={}){return {'apikey':cfg.publishableKey,...(token?{Authorization:'Bearer '+token}:{}),...extra}}
  async function authCall(path,body,access,method=body===undefined?'GET':'POST'){const res=await fetch(base()+'/auth/v1/'+path,{method,headers:requestHeaders(access,{'Content-Type':'application/json'}),body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',credentials:'omit'});let data=null;try{data=await res.json()}catch{}if(!res.ok){const code=data?.error_code||data?.code;if(res.status===429)throw new Error('Too many attempts. Wait a moment before trying again.');if(code==='invalid_credentials'||code==='email_not_confirmed')throw new Error('Invalid credentials or account not confirmed. Check your email and password.');if(path.includes('/verify'))throw new Error('Verification failed. Enter a fresh six-digit authenticator code.');if(path==='factors')throw new Error('Authenticator setup failed. Check that TOTP enrollment is enabled or contact the studio administrator.');throw new Error('Authentication failed. Try signing in again.')}return data;}
  async function token(){if(!session?.access_token)throw new Error('Sign in again to use your studio.');if(session.expires_at*1000<Date.now()+60000){if(!refreshPromise)refreshPromise=(async()=>{const old=session;const s=await authCall('token?grant_type=refresh_token',{refresh_token:old.refresh_token});if(session!==old)throw new Error('Session changed. Sign in again.');saveSession({...s,refresh_token:s.refresh_token||old.refresh_token});})().finally(()=>{refreshPromise=null});await refreshPromise;}return session.access_token}
  async function api(path,opts={}){const t=await token();const res=await fetch(base()+path,{...opts,headers:requestHeaders(t,opts.headers||{}),cache:'no-store'});if(!res.ok){const err=await res.json().catch(()=>null);if(res.status===401||res.status===403)throw new Error('Access denied or session expired. Sign out and authenticate with email, password and your authenticator.');if(res.status===413)throw new Error('File is too large for this storage plan.');throw new Error('Supabase request failed ('+res.status+'). '+(err?.message||err?.error||'Try again.').toString().slice(0,180))}return res}
  const json=(method,body,prefer)=>({method,headers:{'Content-Type':'application/json',...(prefer?{Prefer:prefer}:{})},body:JSON.stringify(body)});
  const getRows=async(path)=>(await api(path)).json();
  const pathUrl=(bucket,path)=>'/storage/v1/object/'+bucket+'/'+path.split('/').map(encodeURIComponent).join('/');
  async function removeFile(bucket,path){await api('/storage/v1/object/'+bucket,json('DELETE',{prefixes:[path]}));}
  async function uploadFile(bucket,path,blob,mime,onProgress){const t=await token();return new Promise((resolve,reject)=>{const xhr=new XMLHttpRequest();xhr.open('POST',base()+pathUrl(bucket,path));xhr.setRequestHeader('apikey',cfg.publishableKey);xhr.setRequestHeader('Authorization','Bearer '+t);xhr.setRequestHeader('Content-Type',mime);xhr.setRequestHeader('x-upsert','false');xhr.setRequestHeader('cache-control','60');xhr.upload.onprogress=e=>{if(e.lengthComputable)onProgress?.(Math.round(e.loaded/e.total*100))};xhr.onload=()=>{if(xhr.status>=200&&xhr.status<300)resolve();else reject(new Error('Upload failed ('+xhr.status+'). Check your storage quota and sign-in.'))};xhr.onerror=()=>reject(new Error('Upload interrupted. Check your connection and try again.'));xhr.onabort=()=>reject(new Error('Upload cancelled.'));xhr.timeout=180000;xhr.ontimeout=()=>reject(new Error('Upload timed out. Try a smaller audio file or a faster connection.'));xhr.send(blob);})}
  function clearMFA(){selectedFactor=null;$('#mfa-code').value='';$('#mfa-setup').hidden=true;$('#mfa-secret').value='';$('#mfa-qr').removeAttribute('src');$('#mfa-qr').hidden=true;$('#mfa-verify').hidden=true;$('#mfa-factors').replaceChildren();$('#mfa-factor-list').hidden=true;$('#mfa-enroll').hidden=true}
  function displayLogin(msg='',error=false){login.hidden=false;workspace.hidden=true;$('#sign-out').hidden=true;$('#login-form').hidden=false;$('#mfa-panel').hidden=true;clearMFA();text(loginStatus,msg,error)}
  function displayMFA(){login.hidden=false;workspace.hidden=true;$('#sign-out').hidden=false;$('#login-form').hidden=true;$('#mfa-panel').hidden=false;clearMFA();text(loginStatus,'')}
  function factorId(v){if(typeof v!=='string'||! /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v))throw new Error('Authenticator unavailable. Start setup again.');return encodeURIComponent(v)}
  async function rpc(name){return (await (await api('/rest/v1/rpc/'+name,json('POST',{}))).json())===true}
  function showFactorChoice(factors){const select=$('#mfa-factors');select.replaceChildren();for(const f of factors){const opt=document.createElement('option');opt.value=f.id;opt.textContent=(f.friendly_name||'Authenticator')+(f.status==='verified'?'':' (unfinished setup)');select.append(opt)}$('#mfa-factor-list').hidden=factors.length===0;selectedFactor=factors[0]?.id||null;$('#mfa-verify').hidden=!selectedFactor}
  $('#mfa-factors').addEventListener('change',e=>{selectedFactor=e.target.value;$('#mfa-code').value=''});
  async function enterWorkspace(){if(!await rpc('kaymx_is_owner'))throw new Error('Two-factor authentication is required, or this account is not authorized.');clearMFA();login.hidden=true;workspace.hidden=false;$('#sign-out').hidden=false;await refreshLibrary();newBeat()}
  async function continueSession(){
    user=await authCall('user',undefined,await token());
    if(!await rpc('kaymx_can_enroll')){await signOut(false);throw new Error('This account is not authorized. Your studio owner account must be activated by the administrator.');}
    if(await rpc('kaymx_is_owner')){await enterWorkspace();return;}
    displayMFA();const totp=(Array.isArray(user.factors)?user.factors:[]).filter(f=>f.factor_type==='totp'&&typeof f.id==='string');
    const verified=totp.filter(f=>f.status==='verified'),unfinished=totp.filter(f=>f.status==='unverified');
    if(verified.length){$('#mfa-heading').textContent='Verify your identity';$('#mfa-info').textContent='Open your authenticator app and enter the current six-digit code.';showFactorChoice(verified);}
    else{$('#mfa-heading').textContent='Set up two-factor authentication';$('#mfa-info').textContent=unfinished.length?'Continue an unfinished setup using the code from your authenticator, or start a new setup.':'Set up a free authenticator app before you access your private beats.';showFactorChoice(unfinished);$('#mfa-enroll').hidden=false}
  }
  function authControls(value){authBusy=value;for(const id of ['login-submit','mfa-enroll','mfa-submit','mfa-factors','sign-out'])$('#'+id).disabled=value}
  async function authWork(fn){if(authBusy)return;authControls(true);try{await fn()}catch(e){text(loginStatus,e.message||'Authentication failed.',true)}finally{authControls(false)}}
  $('#login-form').addEventListener('submit',e=>{e.preventDefault();authWork(async()=>{if(!configured())throw new Error('Private storage is not connected.');const email=$('#login-email').value.trim(),password=$('#login-password').value;$('#login-password').value='';if(!email||!password)throw new Error('Enter your email and password.');text(loginStatus,'Checking your credentials…');try{saveSession(await authCall('token?grant_type=password',{email,password}));await continueSession();}catch(e){clearSession();displayLogin(e.message,true)}})});
  $('#mfa-enroll').addEventListener('click',()=>authWork(async()=>{
    if(!await rpc('kaymx_can_enroll'))throw new Error('This account is not authorized.');
    const existing=await authCall('user',undefined,await token());
    if((existing.factors||[]).some(f=>f.factor_type==='totp'&&f.status==='verified')){await continueSession();return}
    const f=await authCall('factors',{factor_type:'totp',friendly_name:'KayMX Studio '+new Date().toISOString().slice(0,16),issuer:'KayMX Studio'},await token());
    factorId(f?.id);const secret=f?.totp?.secret,qr=f?.totp?.qr_code;if(typeof secret!=='string'||!secret)throw new Error('Authenticator setup unavailable. Contact the studio administrator.');
    selectedFactor=f.id;$('#mfa-factor-list').hidden=true;$('#mfa-enroll').hidden=true;$('#mfa-info').textContent='Scan the QR code, or enter the setup key manually in your authenticator app. Keep the key private.';
    $('#mfa-secret').value=secret;const img=$('#mfa-qr');if(typeof qr==='string'&&qr.trim().startsWith('<svg')){img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(qr);img.hidden=false;}else if(typeof qr==='string'&&qr.startsWith('data:image/svg+xml')){img.src=qr;img.hidden=false}
    $('#mfa-setup').hidden=false;$('#mfa-verify').hidden=false;$('#mfa-code').focus();text(loginStatus,'');
  }));
  $('#mfa-verify').addEventListener('submit',e=>{e.preventDefault();authWork(async()=>{
    if(!await rpc('kaymx_can_enroll'))throw new Error('This account is not authorized.');
    const code=$('#mfa-code').value.trim();$('#mfa-code').value='';if(!/^\d{6}$/.test(code))throw new Error('Enter exactly six digits from your authenticator.');
    const factor=factorId(selectedFactor),access=await token();const challenge=await authCall('factors/'+factor+'/challenge',{},access);if(!challenge?.id)throw new Error('Could not start verification. Try again.');
    const result=await authCall('factors/'+factor+'/verify',{challenge_id:challenge.id,code},access);
    saveSession(result);if(!await rpc('kaymx_is_owner'))throw new Error('Verification did not grant studio access. Sign out and try again.');
    await enterWorkspace();
  })});
  $('#mfa-copy').addEventListener('click',async()=>{try{await navigator.clipboard.writeText($('#mfa-secret').value);text(loginStatus,'Setup key copied. Keep it private.')}catch{$('#mfa-secret').select();text(loginStatus,'Select and copy the setup key manually.')}});
  async function signOut(reload=true){try{if(session?.access_token)await authCall('logout?scope=local',{},await token())}catch{}clearSession();clearMFA();rows=[];publicRows.clear();fxRevision++;current=null;decoded=null;file=null;revokeCandidate();if(reload)location.replace(location.pathname);else displayLogin();}
  $('#sign-out').addEventListener('click',()=>authWork(()=>signOut()));
  async function init(){try{if(location.search||location.hash)history.replaceState(null,'',location.pathname);try{sessionStorage.removeItem('kaymx-studio-session-v1');sessionStorage.removeItem('kaymx-studio-pkce-v1')}catch{}if(!configured()){displayLogin('Private storage is not connected. Sign-in will become available after setup.');$('#login-submit').disabled=true;return}try{session=JSON.parse(sessionStorage.getItem(storageKey)||'null')}catch{session=null}if(!session){displayLogin();return;}await continueSession()}catch(e){clearSession();displayLogin(e.message||'Sign-in failed.',true)}}
  function setBusy(value){busy=value;for(const id of ['new-beat','save-draft','audition','publish','unpublish','update-price','refresh-rates','beat-price','sign-out'])$( '#'+id).disabled=value;$('#master-file').disabled=value;$('#choose-file').disabled=value;$('#upload').disabled=value||!file;document.querySelectorAll('.draft-item').forEach(x=>x.disabled=value)}
  async function work(fn){if(busy)return;setBusy(true);try{await fn()}catch(e){say(e.message||'Something went wrong.',true)}finally{setBusy(false)}}
  async function refreshLibrary(){rows=await getRows('/rest/v1/'+draftTable+'?select=*&order=created_at.desc');publicRows=new Map((await getRows('/rest/v1/'+publicTable+'?select=id,preview_path,published_at')).map(r=>[r.id,r]));renderLibrary()}
  function renderLibrary(){const container=$('#draft-list');container.replaceChildren();if(!rows.length){const p=document.createElement('p');p.className='studio-note';p.textContent='No beats yet.';container.append(p);return;}for(const row of rows){const button=document.createElement('button');button.type='button';button.className='draft-item';button.disabled=busy;button.setAttribute('aria-current',String(current?.id===row.id));const name=document.createElement('span'),sub=document.createElement('small');name.textContent=row.title;sub.textContent=(publicRows.has(row.id)?'Published':'Draft')+' · '+format(Number(row.duration));button.append(name,sub);button.addEventListener('click',()=>work(async()=>{loadDraft(row);say('Draft opened.')}));container.append(button)}}
  function revokeCandidate(){if(candidateUrl)URL.revokeObjectURL(candidateUrl);candidateUrl=null;const a=$('#preview-player');a.pause();a.removeAttribute('src');a.load();a.hidden=true;$('#preview-status').textContent='';}
  function newBeat(){fxRevision++;current=null;decoded=null;file=null;revokeCandidate();$('#master-file').value='';$('#file-name').textContent='Select your master beat';$('#upload-panel').hidden=false;$('#editor-panel').hidden=true;$('#upload-progress').hidden=true;$('#upload').disabled=true;renderLibrary();say('');}
  $('#new-beat').addEventListener('click',()=>{if(!busy)newBeat()});
  $('#choose-file').addEventListener('click',()=>$('#master-file').click());
  $('#master-file').addEventListener('change',e=>{file=e.target.files?.[0]||null;$('#file-name').textContent=file?file.name:'Select your master beat';$('#upload').disabled=!file||busy;});
  function format(sec){const s=Math.max(0,Math.floor(sec));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}
  function round(v){return Math.round(v*100)/100}
  async function decode(blob){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)throw new Error('This browser does not support audio decoding. Use a recent Chrome or Safari browser.');const ctx=new AC();try{const b=await ctx.decodeAudioData(await blob.arrayBuffer());if(!b||b.duration<2||b.duration>900)throw new Error('Beats must be between 2 seconds and 15 minutes.');return b}catch(e){throw new Error(e.message.includes('Beats must')?e.message:'The browser could not decode this audio. Try a WAV or MP3 file.')}finally{await ctx.close().catch(()=>{})}}
  const allowedExt={mp3:'audio/mpeg',wav:'audio/wav',flac:'audio/flac',m4a:'audio/mp4',aac:'audio/aac',ogg:'audio/ogg',webm:'audio/webm'};
  $('#upload').addEventListener('click',()=>work(async()=>{if(!file)throw new Error('Choose your master beat first.');if(file.size>50000000)throw new Error('Maximum file size is 50 MB. Use a smaller master or upgrade your storage plan.');const ext=file.name.split('.').pop().toLowerCase();if(!allowedExt[ext])throw new Error('Choose a supported audio file.');const chosen=file;say('Validating audio…');const buffer=await decode(chosen);const id=crypto.randomUUID(),path=user.id+'/'+id+'/master.'+ext,progress=$('#upload-progress');progress.hidden=false;progress.value=0;say('Uploading your private master…');await uploadFile(masters,path,chosen,allowedExt[ext],p=>{progress.value=p});let draft;try{say('Scanning waveform…');const duration=Math.floor(buffer.duration*100)/100;draft={id,owner_id:user.id,master_path:path,original_name:chosen.name.slice(0,250),duration,waveform:audioTools.scan(buffer),title:chosen.name.replace(/\.[^.]+$/,'').trim().slice(0,150)||'Untitled beat',genre:'',subgenre:'',musical_key:'',bpm:null,price_cents:null,price_usd_cents:null,price_gbp_pence:null,preview_start:0,preview_end:Math.min(duration,45)};const data=await (await api('/rest/v1/'+draftTable,json('POST',draft,'return=representation'))).json();draft=data[0];}catch(e){try{await removeFile(masters,path)}catch{}throw e;}await refreshLibrary();loadDraft(draft);decoded=buffer;file=null;say('Private upload complete. Select the preview and add your beat details.');}));
  function loadDraft(row){revokeCandidate();current={...row};decoded=null;$('#upload-panel').hidden=true;$('#editor-panel').hidden=false;$('#beat-title').value=row.title||'';$('#beat-genre').value=row.genre||'';$('#beat-subgenre').value=row.subgenre||'';$('#beat-key').value=row.musical_key||'';$('#beat-bpm').value=row.bpm??'';for(const [id,col] of [['beat-price','price_cents'],['beat-price-usd','price_usd_cents'],['beat-price-gbp','price_gbp_pence']])$('#'+id).value=row[col]==null?'':(Number(row[col])/100).toFixed(2);const d=Number(row.duration);$('#start-range').max=String(Math.max(0,round(d-2)));$('#start-sec').max=$('#start-range').max;$('#end-range').max=String(d);$('#end-sec').max=String(d);$('#full-duration').textContent=format(d);setSelection(Number(row.preview_start),Number(row.preview_end));updatePublished();renderLibrary();void updateComputedPrices()}
  function updatePublished(){const pub=publicRows.has(current?.id);$('#draft-state').textContent=pub?'PUBLISHED':'DRAFT';$('#unpublish').hidden=!pub;$('#update-price').hidden=!pub;$('#publish').textContent=pub?'Update preview':'Publish preview'}
  function setSelection(start,end,changed){if(!current)return;const d=Number(current.duration);start=round(Number(start));end=round(Number(end));if(!Number.isFinite(start)||!Number.isFinite(end))return;start=Math.max(0,Math.min(start,round(d-2)));end=Math.max(2,Math.min(end,d));if(changed==='start'){end=Math.max(round(start+2),Math.min(end,round(start+45),d));}else if(changed==='end'){start=Math.max(0,Math.min(start,round(end-2)));start=Math.max(start,round(end-45));}else{end=Math.max(round(start+2),Math.min(end,round(start+45),d));}start=round(start);end=round(end);$('#start-range').value=$('#start-sec').value=String(start);$('#end-range').value=$('#end-sec').value=String(end);$('#preview-length').textContent=(Math.round((end-start)*100)/100).toFixed(2)+' / 45 SEC';draw(start,end);revokeCandidate();}
  function selection(){const a=Number($('#start-sec').value),b=Number($('#end-sec').value);return audioTools.validateSelection(a,b,Number(current.duration))}
  for(const id of ['start-range','start-sec','end-range','end-sec']){const side=id.startsWith('start')?'start':'end';$('#'+id).addEventListener(id.endsWith('range')?'input':'change',e=>{const input=e.target;if(input.value==='')return;setSelection(side==='start'?input.value:$('#start-sec').value,side==='end'?input.value:$('#end-sec').value,side)})}
  function draw(start,end){const c=$('#waveform'),ctx=c.getContext('2d'),w=c.width,h=c.height,d=Number(current.duration),peaks=Array.isArray(current.waveform)?current.waveform:[];ctx.fillStyle='#08080c';ctx.fillRect(0,0,w,h);const left=start/d*w,right=end/d*w;ctx.fillStyle='#113c4380';ctx.fillRect(left,0,right-left,h);ctx.strokeStyle='#ffffff1a';ctx.beginPath();ctx.moveTo(0,h/2);ctx.lineTo(w,h/2);ctx.stroke();const step=w/Math.max(1,peaks.length);for(let i=0;i<peaks.length;i++){const x=(i+.5)*step,amp=Math.max(1,Math.min(1,Math.max(0,Number(peaks[i])||0))*(h*.41));ctx.fillStyle=x>=left&&x<=right?'#21e4f6':'#555660';ctx.fillRect(x-step*.35,h/2-amp,Math.max(1,step*.7),amp*2)}ctx.fillStyle='#ff263e';ctx.fillRect(left,0,3,h);ctx.fillStyle='#18ecff';ctx.fillRect(right-3,0,3,h);}
  async function ensureMaster(){if(decoded)return decoded;say('Loading your private master for preview generation…');const res=await api('/storage/v1/object/authenticated/'+masters+'/'+current.master_path.split('/').map(encodeURIComponent).join('/'));decoded=await decode(await res.blob());return decoded}
  async function generate(){const [a,b]=selection(),buf=await ensureMaster();return audioTools.encodePreview(buf,a,b)}
  $('#audition').addEventListener('click',()=>work(async()=>{revokeCandidate();say('Generating your faded excerpt…');const result=await generate();candidateUrl=URL.createObjectURL(result.blob);const player=$('#preview-player');player.src=candidateUrl;player.hidden=false;$('#preview-status').textContent=result.seconds.toFixed(2)+' seconds · 1-second fade in and fade out';await player.play().catch(()=>{});say('Preview ready to audition.');}));
  function priceCents(id='beat-price',code='ZAR'){const input=$('#'+id),raw=input.value.trim();if(input.validity?.badInput)throw new Error(`Enter a valid price in ${code}.`);if(raw==='')return null;if(!/^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/.test(raw))throw new Error(`Enter a non-negative ${code} price with up to two decimal places.`);const cents=Math.round(Number(raw)*100);if(!Number.isSafeInteger(cents)||cents<0||cents>999999999)throw new Error(`${code} price is outside the supported range.`);return cents}
  // ECB reference rates via Frankfurter; only currency codes are requested.
  // Never send a beat price, user identity, credential or Supabase header to the FX API.
  const fxUrl='https://api.frankfurter.dev/v2/rates?base=zar&quotes=usd,gbp&providers=ecb';
  const fxMaxAge=7*86400000,fxCacheAge=15*60000;
  let fxCache=null,fxFetchedAt=0,fxPromise=null,fxRevision=0,fxRetryAt=0;
  const fxStatus=$('#fx-status');
  const fxMessage=(message,error=false)=>text(fxStatus,message,error);
  function validRateDate(value){
    if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
    const stamp=Date.parse(value+'T00:00:00Z'),today=Date.parse(new Date().toISOString().slice(0,10)+'T00:00:00Z');
    return Number.isFinite(stamp)&&new Date(stamp).toISOString().slice(0,10)===value&&stamp<=today&&today-stamp<=fxMaxAge;
  }
  function parseRates(data){
    if(!Array.isArray(data))throw new Error('Invalid exchange-rate response.');
    const result={};
    for(const code of ['USD','GBP']){
      const matches=data.filter(row=>row?.base==='ZAR'&&row.quote===code);
      const row=matches[0];
      if(matches.length!==1||!validRateDate(row.date)||typeof row.rate!=='number'||!Number.isFinite(row.rate)||row.rate<=0||row.rate>10000)throw new Error('Current exchange rates are unavailable.');
      result[code]=row.rate;
      if(result.date&&result.date!==row.date)throw new Error('Exchange-rate dates do not match.');
      result.date=row.date;
    }
    return result;
  }
  async function getFxRates(force=false){
    if(fxPromise)return fxPromise;
    if(!force&&fxCache&&Date.now()-fxFetchedAt<fxCacheAge&&validRateDate(fxCache.date))return fxCache;
    if(!force&&Date.now()<fxRetryAt)throw new Error('Exchange rates unavailable. Select Refresh rates to retry.');
    fxCache=null;
    fxPromise=(async()=>{
      const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
      try{
        const response=await fetch(fxUrl,{method:'GET',cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal});
        if(!response.ok)throw new Error('Exchange-rate provider unavailable.');
        const rates=parseRates(await response.json());
        fxCache=rates;fxFetchedAt=Date.now();fxRetryAt=0;
        return rates;
      }catch(e){fxRetryAt=Date.now()+5000;throw new Error('Latest exchange rates are unavailable. Select Refresh rates to retry; saved prices are unchanged.')}
      finally{clearTimeout(timer)}
    })();
    try{return await fxPromise}finally{fxPromise=null}
  }
  // Work with the API rate's decimal representation in integer minor units so an
  // exact multiple of 5 remains unchanged; never round down from a non-multiple.
  function roundUpPrice(cents,rate){
    if(!Number.isSafeInteger(cents)||cents<0||cents>999999999||typeof rate!=='number'||!Number.isFinite(rate)||rate<=0||rate>10000)throw new Error('Invalid conversion input.');
    const [mantissa,exp='0']=String(rate).toLowerCase().split('e'),[whole,fraction='']=mantissa.split('.');
    const scale=fraction.length-Number(exp);
    const digits=BigInt(whole+fraction),numerator=scale<0?digits*10n**BigInt(-scale):digits,denominator=scale>0?10n**BigInt(scale):1n;
    const step=500n*denominator,product=BigInt(cents)*numerator,result=((product+step-1n)/step)*500n;
    if(result>999999999n)throw new Error('Converted price is outside the supported range.');
    return Number(result);
  }
  function convertedPrices(cents,rates){
    return {price_cents:cents,price_usd_cents:cents==null||cents===0?cents:roundUpPrice(cents,rates.USD),price_gbp_pence:cents==null||cents===0?cents:roundUpPrice(cents,rates.GBP)};
  }
  function showConverted(payload,rates){
    for(const [id,col] of [['beat-price-usd','price_usd_cents'],['beat-price-gbp','price_gbp_pence']])$('#'+id).value=payload[col]==null?'':(payload[col]/100).toFixed(2);
    if(payload.price_cents===null)fxMessage('Enter a rand price to calculate international prices.');
    else if(payload.price_cents===0)fxMessage('Zero rand gives zero dollars and pounds.');
    else fxMessage('ECB via Frankfurter · '+rates.date+' · R1 = $'+rates.USD+' / £'+rates.GBP);
  }
  function clearConverted(){$('#beat-price-usd').value='';$('#beat-price-gbp').value=''}
  async function updateComputedPrices(force=false){
    const revision=++fxRevision;
    if(!current)return;
    let cents;
    try{cents=priceCents()}catch(e){clearConverted();fxMessage(e.message,true);return}
    if(cents===null||cents===0){showConverted(convertedPrices(cents));return}
    clearConverted();fxMessage('Fetching the latest exchange rates…');
    try{
      const rates=await getFxRates(force);
      if(revision!==fxRevision||!current)return;
      showConverted(convertedPrices(cents,rates),rates);
    }catch(e){if(revision===fxRevision&&current){clearConverted();fxMessage(e.message,true)}}
  }
  $('#beat-price').addEventListener('input',()=>{void updateComputedPrices()});
  $('#refresh-rates').addEventListener('click',()=>{if(!busy)void updateComputedPrices(true)});
  async function prices(){
    const cents=priceCents(),revision=++fxRevision;
    if(cents===null||cents===0){const result=convertedPrices(cents);showConverted(result);return result}
    if(!fxCache||Date.now()-fxFetchedAt>=fxCacheAge)fxMessage('Checking latest exchange rates…');
    try{
      const rates=await getFxRates();
      if(revision!==fxRevision||priceCents()!==cents)throw new Error('The rand price changed. Review the calculated prices and try again.');
      const result=convertedPrices(cents,rates);showConverted(result,rates);
      return result;
    }catch(e){if(revision===fxRevision){clearConverted();fxMessage(e.message,true)}throw e}
  }
  async function details(requireGenre=false){const title=$('#beat-title').value.trim(),genre=$('#beat-genre').value.trim(),subgenre=$('#beat-subgenre').value.trim(),musical_key=$('#beat-key').value.trim(),raw=$('#beat-bpm').value,bpm=raw===''?null:Number(raw);if(!title||title.length>150)throw new Error('Enter a beat name.');if(requireGenre&&!genre)throw new Error('Enter a genre before publishing.');if(bpm!==null&&(!Number.isFinite(bpm)||bpm<20||bpm>400))throw new Error('BPM must be between 20 and 400.');return {title,genre,subgenre,musical_key,bpm,...await prices()}}
  async function saveDraft(requireGenre=false){const [preview_start,preview_end]=selection(),payload={...await details(requireGenre),preview_start,preview_end};const data=await (await api('/rest/v1/'+draftTable+'?id=eq.'+encodeURIComponent(current.id),json('PATCH',payload,'return=representation'))).json();if(!data[0])throw new Error('Draft unavailable.');current=data[0];return current}
  $('#save-draft').addEventListener('click',()=>work(async()=>{await saveDraft();await refreshLibrary();say('Draft details and selection saved privately.');}));
  $('#update-price').addEventListener('click',()=>work(async()=>{if(!current||!publicRows.has(current.id))throw new Error('Publish your beat before updating its public prices.');const payload=await prices(),id=encodeURIComponent(current.id);const draft=await (await api('/rest/v1/'+draftTable+'?id=eq.'+id,json('PATCH',payload,'return=representation'))).json();if(!draft[0])throw new Error('Draft unavailable.');current={...current,...payload};try{const published=await (await api('/rest/v1/'+publicTable+'?id=eq.'+id,json('PATCH',payload,'return=representation'))).json();if(!published[0])throw new Error('Beat is no longer published.');}catch(e){throw new Error('Private prices saved, but the public update failed. Try Update public prices again.')}await refreshLibrary();updatePublished();say(Object.values(payload).every(value=>value===null)?'Public prices cleared — Request quote.':'Public prices updated — no audio re-upload required.');}));
  $('#beat-form').addEventListener('submit',e=>{e.preventDefault();work(async()=>{const draft=await saveDraft(true);say('Generating the public excerpt…');const result=await generate(),path=draft.id+'/'+crypto.randomUUID()+'.wav',old=publicRows.get(draft.id);say('Uploading the preview only…');await uploadFile(previews,path,result.blob,'audio/wav');const payload={id:draft.id,title:draft.title,genre:draft.genre,subgenre:draft.subgenre,musical_key:draft.musical_key,bpm:draft.bpm,price_cents:draft.price_cents,price_usd_cents:draft.price_usd_cents,price_gbp_pence:draft.price_gbp_pence,preview_seconds:result.seconds,preview_path:path,published_at:new Date().toISOString()};try{await api('/rest/v1/'+publicTable+'?on_conflict=id',json('POST',payload,'resolution=merge-duplicates,return=representation'));}catch(e){try{await removeFile(previews,path)}catch{}throw e}let stale=false;if(old&&old.preview_path!==path){try{await removeFile(previews,old.preview_path)}catch{stale=true}}await refreshLibrary();updatePublished();say(stale?'New preview published. An old public preview may remain in storage; remove it in Supabase.':'Published! Only your faded preview is now available on the public Beats page.');});});
  $('#unpublish').addEventListener('click',()=>work(async()=>{const old=publicRows.get(current.id);if(!old)return;await api('/rest/v1/'+publicTable+'?id=eq.'+encodeURIComponent(current.id),{method:'DELETE'});let stale=false;try{await removeFile(previews,old.preview_path)}catch{stale=true}await refreshLibrary();updatePublished();say(stale?'Removed from the catalogue. The old preview file needs manual removal in Supabase.':'Unpublished. Your original master stays private.');}));
  init();
})();

