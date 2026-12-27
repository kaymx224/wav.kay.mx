'use strict';

const $ = selector => document.querySelector(selector);
const $$ = selector => Array.from(document.querySelectorAll(selector));
const root = document.documentElement;
const popup = $('#listen');
const nav = $('.navigation');
const masthead = $('.masthead');
const menu = $('.menu');
const motion = $('.motion');
const switchList = $('.track-toggle');
const hero = $('.hero');
const recordMap = new Map([...sessions, ...singles].map(entry => [entry.id, entry]));
const days = new Intl.DateTimeFormat('en-GB', {day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const dateOf = item => days.format(new Date(item.date));
const icon = name => '<svg aria-hidden="true"><use href="#' + name + '"/></svg>';
const pad = n => String(n).padStart(2, '0');
const round = '<span class="round" aria-hidden="true">'+icon('play')+'</span>';
const safe = value => String(value).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');

function renderRecord(entry, index) {
  const {id,title,tracks,type,volume} = entry;
  return `<article class="album" aria-label="${entry.series} — ${title}">
    <button class="album-open" type="button" data-release="${id}" aria-haspopup="dialog"
      aria-label="Listen to ${entry.series} — ${title}, ${type}, ${tracks.length} tracks, ${dateOf(entry)}"
      data-reveal style="--lag:${index*85}ms;--art:url(images/${id}.webp)">
      <span class="sleeve">
        <span class="vinyl" aria-hidden="true"></span>
        <span class="cover"><img width="500" height="500" src="images/${id}.webp" alt="${title} cover"></span>
      </span>
      <span class="album-info">
        <span>
          <span class="micro">FSV${volume} <span aria-hidden="true">&nbsp; / &nbsp;</span> ${type}</span>
          <span class="album-name">${title}</span>
          <span class="stamp"><time datetime="${entry.date}">${dateOf(entry)}</time><span class="count"><b>·</b> ${tracks.length} tracks</span></span>
        </span>
        ${round}
      </span>
    </button>
    <ol class="tracks" aria-label="${title} tracklist">${tracks.map((track, i) =>
        `<li data-reveal style="--lag:${i*35}ms">
          <button type="button" class="track" data-release="${id}" data-index="${i}" aria-haspopup="dialog" aria-label="Listen to ${safe(track.title)} from ${title}, ${track.time}">
            <span class="num" aria-hidden="true">${pad(i+1)}${icon('play')}</span>
            <span>${safe(track.title)}</span>
            <span class="time">${track.time}</span>
          </button>
        </li>`).join('')}
    </ol>
  </article>`;
}

// A decorative set of animated bars. No audio is loaded or played by the site.
function bars(seed) {
  let sticks = '';
  for (let j = 0; j < 48; j++) {
    const sample = Math.abs(Math.sin(.7 * j + seed * 18) * Math.cos(j * (1 + seed / 4) * .24));
    sticks += `<i style="height:${(6+sample*92).toFixed(1)}%;animation-delay:-${(sample*1.1).toFixed(2)}s"></i>`;
  }
  return '<span class="wave" aria-hidden="true">' + sticks + '</span>';
}

function renderSingle(entry, index) {
  const {id,title,credit,explicit,date,time} = entry;
  return `<li data-reveal style="--lag:${index*25}ms">
    <button class="single" data-release="${id}" type="button" aria-haspopup="dialog" aria-label="Listen to ${safe(title)} by ${safe(credit)}${explicit?', explicit':''}, ${time}">
      <span class="cover"><img src="images/${id}.webp" width="500" height="500" alt="${safe(title)} cover" loading="lazy"></span>
      <span class="song-info">
        <span class="song-title">${safe(title)}${explicit?'<span class="explicit" title="Explicit">E</span>':''}</span>
        <span class="credits">${safe(credit)}</span>
      </span>
      ${bars(index+1)}
      <time class="stamp" datetime="${date}">${dateOf(entry)}</time><span class="time">${time}</span>
      ${round}
    </button>
  </li>`;
}
$('#collection').innerHTML = sessions.map(renderRecord).join('');
$('.singles-list').innerHTML = singles.map(renderSingle).join('');

function openPicker(entry, trackIndex) {
  const isTrack = trackIndex !== undefined;
  const selected = isTrack ? entry.tracks[Number(trackIndex)] : entry;
  const cover = 'images/' + entry.id + '.webp';
  popup.style.setProperty('--art', 'url(' + cover + ')');
  $('#selected-image').src = cover;
  $('#selected-image').alt = entry.title + ' cover';
  $('#selected-label').textContent = isTrack ? entry.series + ' · ' + entry.title : entry.series || entry.type;
  $('#selected-name').textContent = selected.title;
  $('#selected-context').textContent = entry.credit;
  $('#selected-meta').textContent = (isTrack ? 'Track ' + pad(Number(trackIndex)+1) + ' · ' : '')
    + (selected.time || entry.type + ' · ' + entry.tracks.length + ' tracks') + ' · ' + dateOf(entry);
  for (const service of ['spotify','youtube']) {
    const link = $('#selected-' + service);
    link.href = selected[service];
    link.setAttribute('aria-label', 'Listen to ' + selected.title + ' on ' + link.textContent.trim() + ' (new tab)');
  }
  popup.showModal();
}
document.addEventListener('click', event => {
  const trigger = event.target.closest('button[data-release]');
  if (trigger) openPicker(recordMap.get(trigger.dataset.release), trigger.dataset.index);
  if (!masthead.contains(event.target) || event.target.closest('a')) setMenu(false);
});
popup.querySelector('.close').addEventListener('click', () => popup.close());
popup.addEventListener('click', event => { if (event.target === popup) popup.close(); });
function setMenu(open) {
  masthead.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', String(open));
  menu.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
}
menu.addEventListener('click', () => {
  const open = !masthead.classList.contains('open');
  setMenu(open);
  if (open) nav.firstElementChild.focus({preventScroll: true});
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && masthead.classList.contains('open')) {
    setMenu(false);
    menu.focus();
  }
});
masthead.addEventListener('focusout',event=>{
  if(event.relatedTarget && !masthead.contains(event.relatedTarget)) setMenu(false);
});
switchList.addEventListener('click', () => {
  const visible = switchList.getAttribute('aria-pressed') === 'true';
  switchList.setAttribute('aria-pressed',String(!visible));
  $$('.tracks').forEach(ol => { ol.hidden = visible; });
  if (!visible) $$('.tracks li').forEach(li => { li.classList.remove('seen'); observer?.observe(li); });
  scheduleUpdate();
});

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
let observer;
function showMotionState() {
  const on = !root.classList.contains('still');
  motion.setAttribute('aria-pressed',String(on));
  $('#fx-state').textContent = on ? 'FX ON' : 'FX OFF';
  motion.title = on ? 'Turn off animated effects' : 'Turn on animated effects';
  scheduleUpdate();
}
motion.addEventListener('click', () => {
  const off = root.classList.toggle('still');
  try { localStorage.setItem('km-motion', off ? 'off' : 'on'); } catch {}
  showMotionState();
});
reduceMotion.addEventListener?.('change', event => {
  root.classList.toggle('still', event.matches);
  showMotionState();
});

if ('IntersectionObserver' in window) {
  observer = new IntersectionObserver(changes => {
    for (const item of changes) {
      if (item.isIntersecting) {
        item.target.classList.add('seen');
        observer.unobserve(item.target);
      }
    }
  }, {rootMargin:'0px 0px 1% 0px', threshold:0.015});
  $$('[data-reveal]').forEach(el => observer.observe(el));
  root.classList.add('motion-ready');
}
const sections = $$('.navigation a[href^="#"]').map(link => [link, $(link.hash)]).filter(([,section]) => section);
let pending = false;
function updateScroll() {
  pending = false;
  const y = Math.max(window.scrollY,0);
  const heroHeight = hero.offsetHeight;
  const bottom = Math.ceil(y+innerHeight) >= document.documentElement.scrollHeight-2;
  let current = sections[0][0];
  for (const [link, section] of sections) {
    if (section.getBoundingClientRect().top < Math.min(innerHeight*.32,260) || bottom) current = link;
  }
  for (const [link] of sections) {
    if (link === current) link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
  }
  masthead.classList.toggle('scrolled', y > 25);
  if (y < heroHeight + 80) {
    const drift = root.classList.contains('still') ? 0 : y * (innerWidth < 741 ? .045 : .11);
    hero.style.setProperty('--drift',drift.toFixed(1)+'px');
  }
}
function scheduleUpdate() {
  if (!pending) { pending = true; requestAnimationFrame(updateScroll); }
}
window.addEventListener('scroll',scheduleUpdate,{passive:true});
window.addEventListener('resize',() => { if (innerWidth>740) setMenu(false); scheduleUpdate(); });
showMotionState();
