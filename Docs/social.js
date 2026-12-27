'use strict';
(() => {
  const settings = window.KAYMX_STORE || {};
  const platforms = {instagram: ['instagram.com', 'www.instagram.com'], tiktok: ['tiktok.com', 'www.tiktok.com']};
  let active = 0;
  for (const [network, allowed] of Object.entries(platforms)) {
    let url;
    try {
      url = new URL(settings[network]);
      if (url.protocol !== 'https:' || !allowed.includes(url.hostname) || !url.pathname.replaceAll('/', '')) continue;
    } catch { continue; }
    const name = url.pathname.split('/').filter(Boolean)[0];
    const handle = name.startsWith('@') ? name : '@' + name;
    for (const node of document.querySelectorAll('[data-social="' + network + '"]')) {
      node.href = url.href;
      node.hidden = false;
      const label = node.querySelector('[data-handle]');
      if (label) label.textContent = handle;
    }
    active++;
  }
  for (const notice of document.querySelectorAll('[data-no-social]')) notice.hidden = active > 0;
})();
