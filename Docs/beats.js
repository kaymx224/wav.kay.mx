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
    try {return new Intl.NumberFormat('en-ZA',{style:'currency',currency:code,maximumFractionDigits:2,minimumFractionDigits:0}).format(price);}
    catch {return code + ' ' + price.toFixed(2);}
  };
  const licences = beat => Array.isArray(beat.licenses) && beat.licenses.length ? beat.licenses.filter(x => x && typeof x.name === 'string' && x.name.trim()) : [];
  const minPrice = beat => {
    const prices = licences(beat).map(l => l.price).filter(p => typeof p === 'number' && Number.isFinite(p) && p >= 0);
    return prices.length ? Math.min(...prices) : Infinity;
  };
  const source = Array.isArray(window.KAYMX_BEATS) ? window.KAYMX_BEATS : [];
  const beats = source.filter(b => b && typeof b.id === 'string' && typeof b.title === 'string' && b.title.trim() && b.available !== false);
  const list = $('#beat-list'), controls = $('#beat-controls'), empty = $('#beat-empty'), count = $('#beat-count');
  const genre = $('#beat-genre'), search = $('#beat-search'), sort = $('#beat-sort');
  const dialog = $('#beat-order'), title = $('#order-title'), options = $('#order-options');
  const checkout = $('#order-checkout'), message = $('#order-message'), terms = $('#order-terms'), request = $('#order-request');
  const initialEmpty = empty.innerHTML;
  let playing = null, lastFocus = null;
  const genres = Array.from(new Set(beats.map(b => b.genre).filter(g => typeof g === 'string' && g.trim()))).sort();
  for (const g of genres) { const item = el('option','',g); item.value=g; genre.append(item); }
  controls.hidden = beats.length === 0;
  const updateOrder = (beat, licence) => {
    terms.textContent = licence.terms || 'Confirm licence terms with KayMX before purchasing.';
    const url = salesMode === 'dm' ? '' : validUrl(licence.checkoutUrl);
    checkout.hidden = !url;
    if (url) checkout.href = url; else checkout.removeAttribute('href');
    message.hidden = salesMode === 'checkout' && !!url;
    $('#copy-status').textContent = '';
    request.value = 'Hi KayMX! I’m interested in "' + beat.title + '" (' + licence.name + ').' + (typeof licence.price === 'number' ? ' Listed price: ' + priceLabel(licence.price,currency(beat.currency)) + '.' : '') + ' Can we confirm availability, licence terms and payment?';
  };
  const openOrder = (beat, trigger) => {
    lastFocus = trigger;
    title.textContent = beat.title;
    options.replaceChildren();
    const entries = licences(beat);
    if (!entries.length) entries.push({name:'Enquire about licensing'});
    entries.forEach((licence,index) => {
      const label = el('label','licence-option');
      const radio = el('input'); radio.type='radio'; radio.name='licence'; radio.value=String(index); radio.checked=index===0;
      const info = el('span','licence-name',licence.name);
      const price = el('strong','licence-price',priceLabel(licence.price,currency(beat.currency)));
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
    const metadata = [beat.genre, Number.isFinite(beat.bpm) && beat.bpm>0 ? beat.bpm+' BPM' : '',beat.key].filter(Boolean).join(' / ');
    body.append(title,el('p','beat-metadata micro',metadata));
    if(beat.description) body.append(el('p','beat-description',beat.description));
    const preview=validUrl(beat.preview,true);
    if (preview) {
      const audio=el('audio','beat-audio');audio.controls=true;audio.preload='none';audio.src=preview;audio.setAttribute('aria-label','Preview '+beat.title);audio.setAttribute('controlsList','nodownload');
      audio.addEventListener('play',()=>{if(playing&&playing!==audio)playing.pause();playing=audio;});
      audio.addEventListener('error',()=>{audio.hidden=true;body.insertBefore(el('p','beat-description','Preview temporarily unavailable.'),audio)});
      body.append(audio);
    }
    const bottom=el('div','beat-card-bottom'), amount=minPrice(beat);
    bottom.append(el('strong','beat-price',Number.isFinite(amount)?'From '+priceLabel(amount,currency(beat.currency)):'Request quote'));
    const action=el('button','cta secondary',Number.isFinite(amount)?'Get licence':'Enquire');action.type='button';action.setAttribute('aria-haspopup','dialog');action.addEventListener('click',()=>openOrder(beat,action));bottom.append(action);
    body.append(bottom);card.append(cover,body);return card;
  };
  const render = () => {
    if(playing){playing.pause();playing=null;}
    const query=search.value.trim().toLowerCase();
    const result=beats.filter(b=>(!genre.value||b.genre===genre.value)&&[b.title,b.genre,b.key,b.bpm,b.description].filter(v=>v!==undefined).join(' ').toLowerCase().includes(query));
    if(sort.value==='price-low')result.sort((a,b)=>minPrice(a)-minPrice(b));
    else if(sort.value==='price-high')result.sort((a,b)=>{const x=minPrice(a),y=minPrice(b);return (Number.isFinite(y)?y:-1)-(Number.isFinite(x)?x:-1)});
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
  search.addEventListener('input',render);genre.addEventListener('change',render);sort.addEventListener('change',render);render();
})();
