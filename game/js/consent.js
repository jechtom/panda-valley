// Cookie consent. Google Tag Manager is loaded only after the player agrees; the choice can be changed in Settings.
// If you host your own copy, put your container ID here, or leave it empty to turn analytics and the banner off.
const GTM = 'GTM-KBKNDT83';
let consent = null; try { consent = localStorage.getItem('udoli-souhlas'); } catch (e) { } // '1' agreed, '0' declined, null not asked yet
window.dataLayer = window.dataLayer || [];
function gtag() { dataLayer.push(arguments); }
let gtmOn = false;
function loadGtm() {
  if (gtmOn || !GTM || consent !== '1') return; gtmOn = true;
  gtag('consent', 'default', { analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
  gtag('js', new Date()); dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
  const s = document.createElement('script'); s.async = true; s.src = 'https://www.googletagmanager.com/gtm.js?id=' + GTM; document.head.append(s);
}
function dropCookies() { // removes what Google Analytics has stored, on this host and its parent domains
  const H = location.hostname.split('.'); for (const c of document.cookie.split('; ')) { const n = c.split('=')[0]; if (!/^_g(a|id|at|cl)/.test(n)) continue; const P = ['/', location.pathname]; for (const p of P) { document.cookie = `${n}=; Max-Age=0; path=${p}`; for (let i = 0; i < H.length - 1; i++) document.cookie = `${n}=; Max-Age=0; path=${p}; domain=.${H.slice(i).join('.')}`; } }
}
function setConsent(v) {
  consent = v; try { localStorage.setItem('udoli-souhlas', v); } catch (e) { } consentUI();
  if (v === '1') loadGtm(); else { dropCookies(); if (gtmOn) { saveGame(); location.reload(); } } // a running container can only be stopped by a reload
}
const consentText = 'Pokud souhlasíš, Google Analytics uloží cookies a změří, jak se hra hraje. Bez souhlasu se nic neměří a hra funguje stejně.';
function consentUI() { // waits until the opening letter is closed; redrawn when the language changes
  const el = $('#consent'); el.hidden = !GTM || consent !== null || !$('#modal').hidden || !!$('#boot'); if (el.hidden || el.dataset.l === LANG) return; el.dataset.l = LANG;
  el.innerHTML = trH(`<h3>Smíme měřit návštěvnost?</h3><p>${consentText}</p><div><button class="btn j">Odmítnout</button><button class="btn j">Souhlasím</button></div>`);
  el.querySelectorAll('button').forEach((b, i) => b.onclick = () => setConsent(String(i)));
}
const consentPanel = () => !GTM ? '' : `<h3>Soukromí</h3><p class="mute">${consentText} Postup ve hře zůstává jen v tvém prohlížeči.</p>${pair('consent', consent === '1', 'Neměřit', 'Měřit návštěvnost')}`;
loadGtm(); setInterval(consentUI, 700);
