'use strict';
(() => {
  const $ = s => document.querySelector(s);
  const all = (s, node = document) => Array.from(node.querySelectorAll(s));
  const el = (tag, className, content) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (content !== undefined) node.textContent = content;
    return node;
  };
  const menu = $('.menu'), nav = $('.navigation'), mast = $('.masthead');
  const setMenu = open => {
    mast.classList.toggle('open', open);
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  };
  menu.addEventListener('click', () => {
    const open = !mast.classList.contains('open');
    setMenu(open);
    if (open) nav.firstElementChild.focus({preventScroll:true});
  });
  document.addEventListener('click', e => { if (!mast.contains(e.target) || e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && mast.classList.contains('open')) {setMenu(false); menu.focus();} });
  window.addEventListener('resize', () => { if (innerWidth > 740) setMenu(false); });
  const settings = window.KAYMX_STORE || {};
  const salesMode = ['dm','checkout','both'].includes(settings.salesMode) ? settings.salesMode : 'both';
  const validUrl = (value, local = false) => {
    if (typeof value !== 'string' || !value.trim()) return '';
    try {
      const url = new URL(value, location.href);
      if (local && url.origin === location.origin && ['http:', 'https:'].includes(url.protocol)) return url.href;
      return url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
    } catch { return ''; }
  };
  const currency = value => /^[A-Z]{3}$/.test(value || '') ? value : 'ZAR';
  const priceLabel = (price, code) => {
    if (typeof price !== 'number' || !Number.isFinite(price) || price < 0) return 'Request quote';
    const locale={ZAR:'en-ZA',USD:'en-US',GBP:'en-GB'}[code]||'en-US';
    try {return new Intl.NumberFormat(locale,{style:'currency',currency:code,maximumFractionDigits:2,minimumFractionDigits:2}).format(price);}
    catch {return code + ' ' + price.toFixed(2);}
  };
  const licences = beat => Array.isArray(beat.licenses) && beat.licenses.length ? beat.licenses.filter(x => x && typeof x.name === 'string' && x.name.trim()) : [];
  const priceColumns = {ZAR:'price_cents',USD:'price_usd_cents',GBP:'price_gbp_pence'};
  const validPrice = p => typeof p === 'number' && Number.isFinite(p) && p >= 0;
  // Detect a regional default locally; do not request GPS or send an IP lookup.
  function detectCurrency(){
    let zone='';
    try {zone=Intl.DateTimeFormat().resolvedOptions().timeZone||'';}catch{}
    if(['Africa/Johannesburg','Africa/Maseru','Africa/Mbabane'].includes(zone))return 'ZAR';
    if(['Europe/London','Europe/Guernsey','Europe/Jersey','Europe/Isle_of_Man','GB','GB-Eire'].includes(zone))return 'GBP';
    // Other real geographic time zones are charged the international USD rate.
    // Fall back to an explicit browser locale region when no geographic zone is known.
    if(zone.includes('/')&&!zone.startsWith('Etc/'))return 'USD';
    let language='';
    try {language=navigator.language||navigator.languages?.[0]||'';}catch{}
    let region='';
    try {region=new Intl.Locale(language).region||'';}catch{
      region=language.match(/^[a-z]{2,3}(?:-[A-Za-z]{4})?-([A-Za-z]{2})(?:-|$)/i)?.[1]?.toUpperCase()||'';
    }
    if(['ZA','LS','SZ'].includes(region))return 'ZAR';
    if(['GB','GG','JE','IM'].includes(region))return 'GBP';
    return 'USD';
  }
  const currencySelect=$('#beat-currency'), automaticCurrency=detectCurrency(), preferenceKey='kaymx-store-currency';
  $('#beat-currency-auto').textContent='Automatic ('+automaticCurrency+')';
  const validChoice=value=>value==='auto'||Object.hasOwn(priceColumns,value);
  let choice='auto';
  try {const saved=localStorage.getItem(preferenceKey);if(validChoice(saved))choice=saved;}catch{}
  currencySelect.value=choice;
  let displayCurrency=choice==='auto'?automaticCurrency:choice;
  const regionalLicences=(beat,code)=>licences(beat).filter(l=>currency(l.currency||beat.currency)===code);
  const listedPrice=(beat,code)=>validPrice(beat.prices?.[code])?beat.prices[code]:currency(beat.currency)===code&&validPrice(beat.listedPrice)?beat.listedPrice:null;
  const minPrice = (beat,code) => {
    const exact=listedPrice(beat,code);
    if(exact!==null)return exact;
    const prices=regionalLicences(beat,code).map(l=>l.price).filter(validPrice);
    return prices.length ? Math.min(...prices) : Infinity;
  };
  const comparePrices = (a,b,code,direction) => {
    const x=minPrice(a,code),y=minPrice(b,code);
    if(!Number.isFinite(x))return Number.isFinite(y)?1:0;
    if(!Number.isFinite(y))return -1;
    return direction==='low'?x-y:y-x;
  };
  const source = Array.isArray(window.KAYMX_BEATS) ? window.KAYMX_BEATS : [];
  let beats = source.filter(b => b && typeof b.id === 'string' && typeof b.title === 'string' && b.title.trim() && b.available !== false);
  const list = $('#beat-list'), controls = $('#beat-controls'), empty = $('#beat-empty'), count = $('#beat-count');
  const genre = $('#beat-genre'), search = $('#beat-search'), sort = $('#beat-sort');
  const dialog = $('#beat-order'), title = $('#order-title'), options = $('#order-options');
  const checkout = $('#order-checkout'), message = $('#order-message'), terms = $('#order-terms'), request = $('#order-request');
  const initialEmpty = empty.innerHTML;
  let playing = null, lastFocus = null;
  function refreshGenres(){
    const current=genre.value;genre.replaceChildren(new Option('All genres',''));
    const genres=Array.from(new Set(beats.map(b=>b.genre).filter(g=>typeof g==='string'&&g.trim()))).sort();
    for(const g of genres)genre.append(new Option(g,g));
    if(genres.includes(current))genre.value=current;
    controls.hidden=beats.length===0;
  }
  refreshGenres();
  const updateOrder = (beat, licence) => {
    terms.textContent = licence.terms || 'Confirm licence terms with KayMX before purchasing.';
    const url = salesMode === 'dm' ? '' : validUrl(licence.checkoutUrl);
    checkout.hidden = !url;
    if (url) checkout.href = url; else checkout.removeAttribute('href');
    message.hidden = salesMode === 'checkout' && !!url;
    $('#copy-status').textContent = '';
    request.value = 'Hi KayMX! I’m interested in "' + beat.title + '" (' + licence.name + ').' + (validPrice(licence.price) ? ' Listed price: ' + currency(licence.currency||beat.currency) + ' ' + priceLabel(licence.price,currency(licence.currency||beat.currency)) + '.' : ' Preferred currency: '+displayCurrency+'.') + ' Can we confirm availability, licence terms and payment?';
  };
  const openOrder = (beat, trigger) => {
    lastFocus = trigger;
    title.textContent = beat.title;
    options.replaceChildren();
    const entries = regionalLicences(beat,displayCurrency);
    if (!entries.length) {
      const exact=listedPrice(beat,displayCurrency);
      entries.push({name:(exact===null?'Enquire about licensing':'Beat licence')+' — '+displayCurrency,currency:displayCurrency,price:exact});
    }
    entries.forEach((licence,index) => {
      const label = el('label','licence-option');
      const radio = el('input'); radio.type='radio'; radio.name='licence'; radio.value=String(index); radio.checked=index===0;
      const info = el('span','licence-name',licence.name);
      const price = el('strong','licence-price',priceLabel(licence.price,currency(licence.currency||beat.currency)));
      label.append(radio,info,price); options.append(label);
      radio.addEventListener('change', () => updateOrder(beat,licence));
    });
    updateOrder(beat,entries[0]); dialog.showModal();
  };
  dialog.querySelector('.close').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
  dialog.addEventListener('close',()=>lastFocus?.focus());
  $('#copy-order').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(request.value); $('#copy-status').textContent='Request copied. Paste it into your DM.'; }
    catch { request.focus(); request.select(); $('#copy-status').textContent='Select and copy the highlighted request.'; }
  });
  const makeCard = beat => {
    const card = el('article','beat-card');
    const cover = el('div','beat-cover');
    const image = validUrl(beat.cover,true);
    if (image) {const img=el('img');img.src=image;img.alt='';img.loading='lazy';img.addEventListener('error',()=>img.remove());cover.append(img);}
    const brand=el('span','beat-cover-mark','KMX');cover.append(brand);
    const body=el('div','beat-card-body');
    const title=el('h3','beat-card-title',beat.title);
    const metadata = [beat.genre, beat.subgenre, Number.isFinite(beat.bpm) && beat.bpm>0 ? beat.bpm+' BPM' : '',beat.key].filter(Boolean).join(' / ');
    body.append(title,el('p','beat-metadata micro',metadata));
    if(beat.description) body.append(el('p','beat-description',beat.description));
    const preview=validUrl(beat.preview,true);
    if (preview) {
      const audio=el('audio','beat-audio');audio.controls=true;audio.preload='none';audio.src=preview;audio.setAttribute('aria-label','Preview '+beat.title);audio.setAttribute('controlsList','nodownload');
      const prompt=el('div','beat-listen-prompt');prompt.hidden=true;
      prompt.append(el('strong','','Like what you hear?'),el('span','','DM KayMX on Instagram for full beat access and licensing.'));
      const instagram=el('a','','Message @kaymx.mp3 ↗');instagram.href='https://www.instagram.com/kaymx.mp3/';instagram.target='_blank';instagram.rel='noopener noreferrer';prompt.append(instagram);
      audio.addEventListener('play',()=>{if(playing&&playing!==audio)playing.pause();playing=audio;prompt.hidden=false;});
      audio.addEventListener('error',()=>{audio.hidden=true;body.insertBefore(el('p','beat-description','Preview temporarily unavailable.'),audio)});
      body.append(audio,prompt);
    }
    const bottom=el('div','beat-card-bottom'), amount=minPrice(beat,displayCurrency), exact=listedPrice(beat,displayCurrency);
    const priceList=el('div','beat-prices');
    priceList.append(el('strong','beat-price',Number.isFinite(amount)?(exact===null?'From ':'')+displayCurrency+' '+priceLabel(amount,displayCurrency):'Request quote'));
    bottom.append(priceList);
    const action=el('button','cta secondary',Number.isFinite(amount)?'Get licence':'Enquire');action.type='button';action.setAttribute('aria-haspopup','dialog');action.addEventListener('click',()=>openOrder(beat,action));bottom.append(action);
    body.append(bottom);card.append(cover,body);return card;
  };
  const render = () => {
    if(playing){playing.pause();playing=null;}
    const query=search.value.trim().toLowerCase();
    const result=beats.filter(b=>(!genre.value||b.genre===genre.value)&&[b.title,b.genre,b.subgenre,b.key,b.bpm,b.description].filter(v=>v!==undefined).join(' ').toLowerCase().includes(query));
    if(sort.value==='price-low'||sort.value==='price-high')result.sort((a,b)=>comparePrices(a,b,displayCurrency,sort.value==='price-low'?'low':'high'));
    else if(sort.value==='name')result.sort((a,b)=>a.title.localeCompare(b.title));
    else result.sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
    list.replaceChildren(...result.map(makeCard));
    count.textContent = beats.length ? result.length+' '+(result.length===1?'beat':'beats') : '';
    empty.hidden=result.length>0;
    if(!result.length){
      if(!beats.length)empty.innerHTML=initialEmpty;
      else { const reset=el('button','cta secondary','Clear filters');reset.type='button';reset.addEventListener('click',()=>{search.value='';genre.value='';render();search.focus()});empty.replaceChildren(el('h3','', 'No matching beats.'),el('p','','Try another search or genre.'),reset); }
    }
  };
  currencySelect.addEventListener('change',()=>{
    choice=validChoice(currencySelect.value)?currencySelect.value:'auto';
    displayCurrency=choice==='auto'?automaticCurrency:choice;
    currencySelect.value=choice;
    try {if(choice==='auto')localStorage.removeItem(preferenceKey);else localStorage.setItem(preferenceKey,choice);}catch{}
    render();
  });
  search.addEventListener('input',render);genre.addEventListener('change',render);sort.addEventListener('change',render);render();
  // Anonymous visitors receive only the deliberately published metadata and capped preview files.
  async function loadPublished(){
    const cfg=window.KAYMX_SUPABASE||{};
    if(!cfg.url||!cfg.publishableKey)return;
    try{
      const host=new URL(cfg.url);if(host.protocol!=='https:'||!host.hostname.endsWith('.supabase.co'))return;
      const key=cfg.publishableKey;let safeKey=key.startsWith('sb_publishable_');
      if(!safeKey&&key.startsWith('eyJ')){try{safeKey=JSON.parse(atob(key.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).role==='anon'}catch{}}
      if(!safeKey)return;
      const base=cfg.url.replace(/\/$/,'');const path='/rest/v1/kaymx_public_beats?select=id,title,genre,subgenre,musical_key,bpm,price_cents,price_usd_cents,price_gbp_pence,preview_path,preview_seconds,published_at&order=published_at.desc';
      const res=await fetch(base+path,{headers:{apikey:key},cache:'no-store'});if(!res.ok)throw Error('Catalogue temporarily unavailable');
      const data=await res.json();if(!Array.isArray(data))throw Error('Invalid catalogue');
      const incoming=data.filter(r=>typeof r.title==='string'&&r.title.trim()&&typeof r.id==='string'&&typeof r.preview_path==='string'&&/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.wav$/i.test(r.preview_path)&&r.preview_path.split('/')[0]===r.id&&Number(r.preview_seconds)>=2&&Number(r.preview_seconds)<=45).map(r=>{const prices=Object.fromEntries(Object.entries(priceColumns).map(([code,col])=>{const cents=r[col];return [code,Number.isInteger(cents)&&cents>=0&&cents<=999999999?cents/100:null]}));return {id:r.id,title:r.title,genre:r.genre,subgenre:r.subgenre,key:r.musical_key,bpm:r.bpm===null?null:Number(r.bpm),date:r.published_at,preview:base+'/storage/v1/object/public/kaymx-previews/'+r.preview_path,currency:'ZAR',prices,licenses:Object.entries(prices).filter(([,price])=>validPrice(price)).map(([code,price])=>({name:'Beat licence — '+code,price,currency:code,terms:'Confirm licence terms and payment directly with KayMX.'}))};});
      beats=[...incoming,...beats.filter(b=>!incoming.some(r=>r.id===b.id))];refreshGenres();render();
    }catch(e){if(!beats.length){empty.hidden=false;empty.replaceChildren(el('h3','','Catalogue temporarily unavailable.'),el('p','','Please try again later, or contact KayMX on Instagram.'));const contact=el('a','cta secondary','Contact KayMX');contact.href='https://www.instagram.com/kaymx.mp3/';contact.target='_blank';contact.rel='noopener noreferrer';empty.append(contact);}}
  }
  loadPublished();
})();

