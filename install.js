/* iPhone install guide. iOS has no install prompt that a website can open, so this shows the
 * player exactly what to tap in the browser they are using.
 *
 *  - Appears only on iPhone and iPad, and never inside the installed game.
 *  - Opens by itself once, then stays quiet for SNOOZE_DAYS. The button on the opening screen stays.
 *  - To preview it anywhere, add ?install=safari26 (or safari, chrome, browser, ipad, inapp) to the link.
 */
const SNOOZE_DAYS = 7, DELAY = 1600, KEY = 'baked-by-zatil.install', SAVE = 'baked-by-zatil.v1';

/* ---- Which browser is this? ---- null means there is nothing to install */
export function detect(ua = navigator.userAgent, touch = navigator.maxTouchPoints) {
  const ipad = /iPad/.test(ua) || (/Macintosh/.test(ua) && touch > 1); // iPads introduce themselves as a Mac
  if (!ipad && !/iPhone|iPod/.test(ua)) return null;
  if (/FBAN|FBAV|Instagram|Threads|Barcelona|Line\/|TikTok|musical_ly|Bytedance|Snapchat|Twitter|LinkedInApp|Pinterest|WhatsApp|Telegram|MicroMessenger|GSA\//i.test(ua) || !/Safari\//.test(ua)) return 'inapp'; // links opened inside another app
  if (/CriOS/.test(ua)) return 'chrome';
  if (/EdgiOS|FxiOS|OPiOS|OPT\/|DuckDuckGo|Brave/.test(ua)) return 'browser';
  if (ipad) return 'ipad';
  return +(ua.match(/Version\/(\d+)/) || [])[1] >= 26 ? 'safari26' : 'safari';
}
const installed = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

/* ---- Little pictures of what to tap ---- */
const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const SHARE = svg('<path d="M12 15V3.500M8 7l4-3.800L16 7M8.500 10.500H6.500a1.500 1.500 0 0 0-1.500 1.500v7a1.500 1.500 0 0 0 1.500 1.500h11a1.500 1.500 0 0 0 1.500-1.500v-7a1.500 1.500 0 0 0-1.500-1.500h-2"/>');
const DOTS = svg('<g fill="currentColor" stroke="none"><circle cx="5.500" cy="12" r="1.900"/><circle cx="12" cy="12" r="1.900"/><circle cx="18.500" cy="12" r="1.900"/></g>');
const PLUS = svg('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.500v7M8.500 12h7"/>');
const bar = (icon) => `<span class="ig-bar"><i></i><b>${icon}</b></span>`, row = (text, icon) => `<span class="ig-row">${text}<b>${icon}</b></span>`;
const ADD = ['Scroll down and tap <b>Add to Home Screen</b>', row('Add to Home Screen', PLUS)];
const DONE = ['Tap <b>Add</b>, then play from your Home Screen', '<span class="ig-app"><img src="./assets/icon-180.png" alt=""><b>Add</b></span>'];

/* ---- What to show for each browser ---- point: where the real button is, for the bouncing arrow */
const GUIDES = {
  safari26: { point: 'br', steps: [['Tap the <b>three dots</b> beside the address bar', bar(DOTS)], ['Tap <b>Share</b>', row('Share', SHARE)], ADD, ['Leave <b>Open as Web App</b> on and tap <b>Add</b>', DONE[1]]] },
  safari: { point: 'bc', steps: [['Tap the <b>Share</b> button at the bottom of Safari', `<span class="ig-tools"><i></i><b>${SHARE}</b><i></i></span>`], ADD, DONE] },
  ipad: { point: 'tr', steps: [['Tap the <b>Share</b> button at the top right', bar(SHARE)], ADD, DONE] },
  chrome: { point: 'tr', steps: [['Tap the <b>Share</b> button in the address bar', bar(SHARE)], ADD, DONE] },
  browser: { point: '', steps: [['Open the browser menu and tap <b>Share</b>', row('Share', SHARE)], ADD, DONE] },
  inapp: { point: '', steps: [['Tap <b>Copy link</b> below', row('Copy link', svg('<rect x="8" y="8" width="12" height="12" rx="3"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>'))], ['Open <b>Safari</b> and paste the link', bar(svg('<circle cx="12" cy="12" r="8.500"/><path d="m15.500 8.500-2.300 4.700-4.700 2.300 2.300-4.700z"/>'))], ['Follow the install guide that opens there', row('Add to Home Screen', PLUS)]] },
};

const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } } };
const day = () => { try { return JSON.parse(store.get(SAVE)).day || 1; } catch (e) { return 1; } };

function createGuide(kind) {
  const g = GUIDES[kind], dlg = document.createElement('dialog'); dlg.className = 'ig'; dlg.setAttribute('aria-labelledby', 'igTitle'); document.body.append(dlg);
  const close = () => { store.set(KEY, String(Date.now())); dlg.close(); };
  dlg.addEventListener('cancel', () => store.set(KEY, String(Date.now())));
  dlg.addEventListener('click', async (e) => {
    if (e.target === dlg || e.target.closest('[data-ig="close"]')) return close();
    const b = e.target.closest('[data-ig="copy"]'); if (!b) return;
    const link = location.origin + location.pathname;
    try { await navigator.clipboard.writeText(link); b.textContent = 'Link copied'; } catch (err) { dlg.querySelector('.ig-note').innerHTML = `Copy this link: <span class="ig-link">${link}</span>`; }
  });
  return () => {
    const d = day(), own = kind === 'inapp' ? 'This app\'s built-in browser cannot install games.' : d > 1 ? `The installed game starts its own save. Your Day ${d} cafe stays in this browser.` : 'Install before you play: the installed game keeps its own save.';
    dlg.innerHTML = `<div class="ig-card" style="--n:${g.steps.length}"><header><img src="./assets/icon-180.png" alt="" width="58" height="58"><div><h2 id="igTitle">${kind === 'inapp' ? 'Open in Safari to install' : 'Install the game'}</h2><p>Full screen, and plays offline after one online start</p></div></header>
      <ol>${g.steps.map(([text, pic], i) => `<li style="--i:${i}"><em>${i + 1}</em><p>${text}</p><div class="ig-pic" aria-hidden="true">${pic}</div></li>`).join('')}</ol><p class="ig-note">${own}</p>
      ${kind === 'inapp' ? '<button class="cta" data-ig="copy">Copy link</button>' : ''}<button class="${kind === 'inapp' ? 'btn' : 'cta'}" data-ig="close">${kind === 'inapp' ? 'Not now' : 'Got it'}</button></div>${g.point ? `<div class="ig-point ${g.point}" aria-hidden="true">${svg('<path d="M12 4v15M5.500 12.500 12 19l6.500-6.500"/>')}</div>` : ''}`;
    if (!dlg.open) dlg.showModal();
  };
}

const preview = new URLSearchParams(location.search).get('install'), kind = GUIDES[preview] ? preview : installed() ? null : detect();
if (kind) {
  const open = createGuide(kind), btn = document.querySelector('#installBtn'); btn.hidden = false; if (kind === 'ipad') btn.lastChild.textContent = 'Install on this iPad'; btn.addEventListener('click', open);
  const quiet = Date.now() - (+store.get(KEY) || 0) < SNOOZE_DAYS * 864e5;
  if (preview || !quiet) setTimeout(() => { if (!document.body.classList.contains('entered')) open(); }, DELAY);
}
