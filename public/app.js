import { templateFor, watchGarments, tplIconVer, furFor, iconReady, legsLong } from './garments.js';
import { manHtml, dressMan, setColors, setMan } from './pxman.js';
import { attach3d } from './man3d.js';
import { mountLandscape, dayPhase, seasonOf } from './landscape.js';
import { setupTour, startTour, stopTour, tourActive, afterWelcome, apiFor, tourOutfits } from './tour.js';
import { SAMPLE_ITEM } from './tour-sample.js';

// ფოტოების დამუშავება დიდი კოდია და მხოლოდ ხატვისას გვჭირდება: ცალკე იტვირთება, როცა გვერდი უკვე ჩანს
const makeItemIcon = async (...a) => (await import('./pix/icon.js')).makeItemIcon(...a);
const prepareGarmentPhoto = async (...a) => (await import('./pix/photo.js')).prepareGarmentPhoto(...a);
const preloadPix = () => Promise.all([import('./pix/icon.js'), import('./pix/photo.js')]).catch(() => {});

// ამინდის გარდერობი: ინტერფეისი. ტექსტები მოდის public/i18n/<ენა>.json-დან,
// ახალი ენისთვის საკმარისია ახალი ფაილის დამატება (მაგ. en.json).

const CATEGORIES = ['top', 'bottom', 'outer', 'dress', 'shoes', 'accessory'];
const STYLES = ['casual', 'smart', 'sport', 'formal'];
const COLOR_HEX = { black: '#111', white: '#fff', gray: '#9a9a9a', beige: '#d9c7a7', brown: '#7a5232',
  navy: '#1d2b4f', blue: '#2f6fd1', lightblue: '#9cc8ec', green: '#3c8a4a', olive: '#7a7a3a', red: '#c8302c',
  burgundy: '#6e1f2c', pink: '#ec9cbc', purple: '#7a4aa8', yellow: '#efcb3a', orange: '#e8833a',
  multicolor: 'conic-gradient(#c8302c, #efcb3a, #3c8a4a, #2f6fd1, #c8302c)' };
setColors(COLOR_HEX);
const EMOJI = { top: '👕', bottom: '👖', outer: '🧥', dress: '👗', shoes: '👟', accessory: '🧣' };
// თუ ბრაუზერი ლოკაციას არ გვაძლევს
const CITIES = [['თბილისი', 41.7151, 44.8271], ['ბათუმი', 41.6168, 41.6367], ['ქუთაისი', 42.2679, 42.6946],
  ['რუსთავი', 41.5495, 44.9932], ['გორი', 41.9842, 44.1158], ['ზუგდიდი', 42.5088, 41.8709], ['თელავი', 41.9198, 45.4731]];

// საათის სარტყელი: ამინდის საათები ადგილობრივი დროით
const TZ = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Tbilisi';

const state = { lang: localStorage.getItem('lang') || 'ka', dict: {}, user: null, config: {},
  coords: null, forecast: null, occasion: 'everyday', items: [], rev: 0 };

// ---------- დამხმარეები ----------
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function t(key, vars = {}) {
  const s = (state.user?.figure === 'woman' && state.dict[`${key}_woman`]) || (state.dict[key] ?? key); // ქალის პერსონაჟს ზოგი ტექსტი თავისი აქვს
  return s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
}
function applyT(root = document) {
  root.querySelectorAll('[data-t]').forEach(el => { el.textContent = t(el.dataset.t); });
}
function toast(msg) {
  const el = $('#toast'); el.textContent = msg; el.classList.add('show');
  clearTimeout(toast.timer); toast.timer = setTimeout(() => el.classList.remove('show'), 2400);
}
// დახვეწილი დადასტურების ფანჯარა (ბრაუზერის confirm-ის ნაცვლად). აბრუნებს true/false.
function confirmDialog({ title, text = '', thumb = '', ok, cancel = t('cancel'), danger = false }) {
  return new Promise(resolve => {
    const dlg = document.createElement('dialog');
    dlg.className = 'confirm' + (danger ? ' is-danger' : '');
    dlg.innerHTML = `<form method="dialog" class="confirm-box">
        ${thumb ? `<div class="confirm-thumb">${thumb}</div>` : ''}
        <h3 class="confirm-title">${esc(title)}</h3>
        ${text ? `<p class="confirm-text">${esc(text)}</p>` : ''}
        <div class="confirm-actions">
          <button value="no" class="confirm-cancel">${esc(cancel)}</button>
          <button value="yes" class="confirm-ok">${esc(ok)}</button>
        </div></form>`;
    document.body.appendChild(dlg);
    let done = false;
    const finish = v => {
      if (done) return; done = true;
      dlg.classList.add('closing');
      setTimeout(() => { dlg.close(); dlg.remove(); }, 180);
      resolve(v);
    };
    dlg.addEventListener('cancel', e => { e.preventDefault(); finish(false); });
    dlg.addEventListener('click', e => { if (e.target === dlg) finish(false); });
    dlg.querySelectorAll('button').forEach(b => b.onclick = e => { e.preventDefault(); finish(b.value === 'yes'); });
    dlg.showModal();
    dlg.querySelector('.confirm-cancel').focus();
  });
}
async function api(method, url, body, early = null) { // early: უკვე გაგზავნილი მოთხოვნა (index.html)
  if (method !== 'GET') state.rev += 1; // იხ. loadItems
  const res = await (early || fetch)(url, { method, headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined, credentials: 'same-origin' });
  const data = await res.json().catch(() => ({}));
  if (method !== 'GET') state.rev += 1;
  if (!res.ok) {
    if (res.status === 401 && !url.match(/login|register|\/api\/me/)) { state.user = null; location.hash = '#/login'; }
    const err = new Error(data.error || 'generic'); err.code = data.error || 'generic'; err.retry = data.retry_after; throw err;
  }
  return data;
}
// ძალიან ბევრი მოთხოვნა: ვეუბნებით, რამდენი ხანი მოიცადოს
const waitText = sec => sec < 60 ? t('wait_seconds', { n: sec }) : sec < 3600 ? t('wait_minutes', { n: Math.ceil(sec / 60) }) : t('wait_hours', { n: Math.ceil(sec / 3600) });
const errText = e => e.code === 'rate_limited' && e.retry ? t('err_rate_limited_wait', { wait: waitText(e.retry) })
  : state.dict[`err_${e.code}`] || t('err_generic');
const swatches = colors => `<div class="swatches">${colors.map(c =>
  `<span class="sw" title="${esc(t('color_' + c))}" style="background:${COLOR_HEX[c] || '#ccc'}"></span>`).join('')}</div>`;
// სიებში ნივთი ჩანს პიქსელური ხატულით (მოდელის გარეშე); ნამდვილი ფოტო ჩანს, სანამ ხატულა მზადდება
// შაბლონის ტიპის ნივთი (მაგ. ჰუდი): ბრაუზერი ხატავს მას შაბლონზე ნივთის ფოტოს ფერებით და ნახატით (pix/icon.js).
// სანამ ეს მზადდება, ან ფოტო საერთოდ არ აქვს, ვაჩვენებთ შაბლონს ნივთის ძირითად ფერში (garments.js).
const needsTplIcon = it => !!templateFor(it) && !(it.icon_ver >= tplIconVer(it));
const tplImg = it => { const k = templateFor(it); return k ? `<img class="pixel" data-tpl="${k}"${furFor(it) ? ' data-fur="1"' : ''}${legsLong(it) ? ` data-long="${+legsLong(it)}"` : ''} data-color="${esc(COLOR_HEX[(it.colors || [])[0]] || '')}" alt="${esc(it.name)}">` : ''; };
const hasArt = it => !!(templateFor(it) || it.icon_url);
const photo = it => (needsTplIcon(it) && !(it.icon_url && it.icon_ver > 0) && tplImg(it)) // ძველი ნახატი ჩანს, სანამ ახალი მზადდება
  || (it.icon_url ? `<img class="pixel" src="${esc(it.icon_url)}" alt="${esc(it.name)}"${it.icon_texts?.length
    ? ` data-texts="${esc(JSON.stringify(it.icon_texts))}"` : ' loading="lazy"'}>` : realPhoto(it));
const realPhoto = it => it.image_url ? `<img src="${esc(it.image_url)}" alt="${esc(it.name)}" loading="lazy">` : `<span class="emoji">${EMOJI[it.category] || '👕'}</span>`;

// კომპლექტი კატალოგის სტილში: ქურთუკი, ზედა, ქვედა, ფეხსაცმელი, ქვემოთ აქსესუარები
const LOOK_ORDER = ['outer', 'dress', 'top', 'bottom', 'shoes'];
// პატარა სარეცხის მანქანა (ნივთი სარეცხშია / ახლა ხელთ არ მაქვს)
const WASHER = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><rect x="3.5" y="2.5" width="17" height="19" rx="3" fill="#fff" stroke="currentColor" stroke-width="1.6"/>
  <line x1="3.5" y1="7" x2="20.5" y2="7" stroke="currentColor" stroke-width="1.4"/><circle cx="7" cy="4.8" r=".9" fill="currentColor"/><circle cx="10" cy="4.8" r=".9" fill="currentColor"/>
  <circle cx="12" cy="14" r="5" fill="#cfe8ff" stroke="currentColor" stroke-width="1.6"/><path d="M8.6 14.6c1.2-1 2.2 .9 3.4 0s2.2-1 3.4 0" fill="none" stroke="#3b82f6" stroke-width="1.3" stroke-linecap="round"/></svg>`;
function lookHtml(items, { laundry = false } = {}) {
  const main = items.filter(i => i.category !== 'accessory')
    .sort((a, b) => LOOK_ORDER.indexOf(a.category) - LOOK_ORDER.indexOf(b.category));
  const acc = items.filter(i => i.category === 'accessory');
  // ნივთზე დაჭერა: გადავდივართ გარდერობში, ამ ნივთთან. სარეცხის ღილაკი: ნივთი ამ წუთას არ მაქვს -> იცვლება
  const cell = (it, wide) => `<div class="look-cell c-${it.category}${wide ? ' wide' : ''}"><a class="look-link" href="#/wardrobe/${it.id}"><div class="ph">${photo(it)}</div>
    <span class="cap">${esc(it.name)}${it.brand ? ` <span class="muted">· ${esc(it.brand)}</span>` : ''}</span></a>
    ${laundry ? `<button class="washer" data-wash="${it.id}" title="${esc(t('laundry_btn'))}" aria-label="${esc(t('laundry_btn'))}">${WASHER}</button>` : ''}</div>`;
  return `<div class="look"><div class="look-main">${main.map((it, i) => cell(it, main.length % 2 === 1 && i === main.length - 1)).join('')}</div>
    ${acc.length ? `<div class="look-acc">${acc.map(it => cell(it)).join('')}</div>` : ''}</div>`;
}

// ---------- პიქსელური კაცუნა (public/pxman.js) ----------
// კაცუნაზე ჩასაცმელად ნივთს პიქსელური სურათი სჭირდება: შაბლონის ნივთს (ჰუდი, შარვალი...) ყოველთვის აქვს,
// დანარჩენს ხატულა (pixel.js). ვისაც ჯერ არ აქვს, ახლა ვუხატავთ.
const needIcon = items => items.filter(i => i.category !== 'accessory' && !templateFor(i) && i.image_url && !i.icon_url);
async function iconsFor(items, onProgress) {
  for (const [n, it] of items.entries()) {
    onProgress?.(n, items.length, it);
    try { Object.assign(it, await makeItemIcon(it, apiFor(it, api))); } catch { /* ხატულის გარეშე არ ჩაეცმევა */ }
  }
}

// ფოტოს შემცირება ბრაუზერშივე (სწრაფი ატვირთვა, ნაკლები ხარჯი AI-ზე)
async function loadBitmap(file) {
  try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch { // ზოგი ტელეფონის ფორმატი (მაგ. iPhone HEIC) მხოლოდ <img>-ით იკითხება
    const url = URL.createObjectURL(file);
    try {
      const img = new Image(); img.src = url; await img.decode();
      return img;
    } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
  }
}
// შტრიხკოდის ამოცნობა ბრაუზერში (Android Chrome); სადაც არ არის მხარდაჭერა, AI კითხულობს ციფრებს
async function detectBarcode(dataUrl) {
  try {
    if (!('BarcodeDetector' in window)) return null;
    const det = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'] });
    const img = new Image(); img.src = dataUrl; await img.decode();
    const codes = await det.detect(img);
    return codes.map(c => c.rawValue).find(v => /^\d{8,14}$/.test(v)) || null;
  } catch { return null; }
}

async function resizeImage(file, max = 1280) {
  const bmp = await loadBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.85);
}

// ---------- მარშრუტიზაცია ----------
async function router() {
  const [, name = 'today', arg] = location.hash.split('/');
  const view = $('#view');
  const authed = !!state.user;
  if (!authed && !['login', 'register', 'rules', 'link'].includes(name)) { location.hash = '#/login'; return; }
  if (authed && ['login', 'register', 'link'].includes(name)) { location.hash = '#/today'; return; }
  $('#top').hidden = !authed;
  $('#foot').hidden = false; $('#foot-account').hidden = !authed;
  setMan(state.user?.figure);
  if (authed && state.user.tutorial && state.user.figure && !tourActive() && !['rules', 'account'].includes(name)) startTour(); // ახალი მომხმარებელი (ან შეწყვეტილი ტუტორიალი)
  document.querySelectorAll('.top nav a').forEach(a => a.classList.toggle('active', a.getAttribute('href') === `#/${name}`));
  // ყოველ გადასვლაზე ახალი ელემენტი: ძველი გვერდის დაგვიანებული პასუხი (ამინდი, სია...) ახალ გვერდს ვეღარ შეეხება
  const page = document.createElement('div');
  view.replaceChildren(page);
  const views = { login: viewLogin, register: viewRegister, link: viewLink, today: viewToday, wardrobe: viewWardrobe, add: viewAdd, edit: viewEdit, rules: viewRules, account: viewAccount };
  window.scrollTo(0, 0);
  if (authed && !state.user.figure && !state.figureAsked && name !== 'rules') { state.figureAsked = true; pickFigure(); } // ძველი ანგარიში: მხოლოდ ერთხელ ვეკითხებით
  try { await (views[name] || viewToday)(page, arg); }
  catch (e) { if (page.isConnected && e.code !== 'unauthorized') toast(errText(e)); }
}

// ---------- პერსონაჟი: ქალი თუ კაცი ----------
const figureCards = chosen => `<div class="figures" role="radiogroup" aria-label="${esc(t('figure_label'))}">${['woman', 'man'].map(f =>
  `<label class="figure-card"><input type="radio" name="figure" value="${f}"${f === chosen ? ' checked' : ''}><span class="figure-pic face-${f}" aria-hidden="true"></span><b>${t('figure_' + f)}</b></label>`).join('')}</div>`;
function pickFigure() {
  const dlg = document.createElement('dialog');
  dlg.className = 'confirm';
  dlg.innerHTML = `<form method="dialog" class="confirm-box"><h3 class="confirm-title">${t('figure_label')}</h3>${figureCards(state.user.figure)}
    <p class="confirm-text">${t('figure_hint')}</p></form>`;
  document.body.appendChild(dlg);
  // აურჩევლად დახურა: რჩება ის, ვინც ახლა სცენაზეა, და აღარასდროს ვეკითხებით (გადართვა სცენის ღილაკითაა)
  const close = () => {
    dlg.close(); dlg.remove();
    if (!state.user.figure) api('POST', '/api/figure', { figure: 'man' }).then(r => { state.user = r.user; if (r.user.tutorial) router(); }).catch(() => {});
  };
  dlg.addEventListener('cancel', e => { e.preventDefault(); close(); });
  dlg.addEventListener('click', async e => {
    if (e.target === dlg) { close(); return; }
    const inp = e.target.closest('.figure-card')?.querySelector('input'); if (!inp || dlg.busy) return;
    e.preventDefault();
    if (inp.value === state.user.figure) { close(); return; }
    dlg.busy = true;
    try { state.user = (await api('POST', '/api/figure', { figure: inp.value })).user; close(); router(); }
    catch (err) { toast(errText(err)); dlg.busy = false; }
  });
  dlg.showModal();
}

// ---------- შესვლა / რეგისტრაცია ----------
// Google-ის ღილაკი (გარეგნობა Google-ის წესებით). ჩანს მხოლოდ მაშინ, როცა სერვერს გასაღები აქვს
const googleBtn = () => !state.config.google ? '' : `<a class="gbtn" href="/api/auth/google"><svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">
  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>
  <span>${t('google_btn')}</span></a>`;
function authForm(view, mode, problem) {
  const reg = mode === 'register';
  view.innerHTML = `<section class="auth">
    <div class="hero"><img src="/icon.svg" alt=""><h1>${t('app_name')}</h1><p class="muted">${t('tagline')}</p></div>
    <form class="card" novalidate>
      <h2>${t(reg ? 'register_title' : 'login_title')}</h2>
      ${state.config.google ? `${googleBtn()}<p class="small muted gagree">${t('google_agree')} <a href="#/rules" target="_blank">${t('rules_link')}</a></p><div class="or"><span>${t('or')}</span></div>` : ''}
      ${reg ? `<div class="field"><label for="name">${t('your_name')}</label><input id="name" autocomplete="given-name" required></div>` : ''}
      <div class="field"><label for="email">${t('email')}</label><input id="email" type="email" autocomplete="email" required></div>
      <div class="field"><label for="pw">${t('password')}</label><input id="pw" type="password" autocomplete="${reg ? 'new-password' : 'current-password'}" required>
        ${reg ? `<div class="small muted">${t('password_hint')}</div>` : ''}</div>
      ${reg ? `<div class="field"><div class="label">${t('figure_label')}</div>${figureCards()}<div class="small muted">${t('figure_hint')}</div></div>` : ''}
      ${reg ? `<p class="small muted agree">${t('agree')} <a href="#/rules" target="_blank">${t('rules_link')}</a></p>` : ''}
      <p class="error" id="err"></p>
      <button class="big" type="submit">${t(reg ? 'register_btn' : 'login_btn')}</button>
      <p class="small muted" style="text-align:center">${t(reg ? 'have_account' : 'no_account')}
        <a href="#/${reg ? 'login' : 'register'}">${t(reg ? 'login_title' : 'register_title')}</a></p>
    </form></section>`;
  if (problem) $('#err').textContent = errText({ code: problem });
  $('form', view).onsubmit = async e => {
    e.preventDefault();
    const btn = $('button[type=submit]', view); btn.disabled = true;
    try {
      const body = { email: $('#email').value, password: $('#pw').value };
      if (reg) Object.assign(body, { name: $('#name').value, figure: $('[name=figure]:checked', view)?.value });
      state.user = (await api('POST', reg ? '/api/register' : '/api/login', body)).user;
      location.hash = '#/today';
    } catch (err) { $('#err').textContent = errText(err); btn.disabled = false; }
  };
}
const viewLogin = (v, problem) => authForm(v, 'login', problem);
// Google-ით შემოვიდა, მაგრამ ამ ელფოსტით პაროლიანი ანგარიში უკვე აქვს: ერთხელ ვაერთებთ
async function viewLink(view) {
  let p;
  try { p = await api('GET', '/api/auth/google/link'); }
  catch (e) { location.hash = `#/login/${e.code}`; return; }
  view.innerHTML = `<section class="auth"><form class="card" novalidate><h2>${t('link_title')}</h2>
    <p>${t('link_text', { email: `<b>${esc(p.email)}</b>` })}</p>
    <div class="field"><label for="pw">${t('password')}</label><input id="pw" type="password" autocomplete="current-password"></div>
    <p class="error" id="err" role="alert"></p>
    <button class="big" type="submit">${t('link_btn')}</button>
    ${p.can_reset ? `<p class="small muted center"><button type="button" class="link" id="forgot">${t('link_forgot')}</button></p>` : ''}
    <p class="small center"><a href="#/login">${t('back_login')}</a></p></form></section>`;
  const send = async body => {
    const btns = view.querySelectorAll('button'); btns.forEach(b => { b.disabled = true; });
    try { state.user = (await api('POST', '/api/auth/google/link', body)).user; location.hash = '#/today'; toast(t('link_done')); }
    catch (e) { $('#err', view).textContent = errText(e); btns.forEach(b => { b.disabled = false; }); }
  };
  $('form', view).onsubmit = e => { e.preventDefault(); send({ password: $('#pw', view).value }); };
  if (p.can_reset) $('#forgot', view).onclick = async () => {
    if (await confirmDialog({ title: t('link_forgot'), text: t('link_forgot_text'), ok: t('link_btn') })) send({ forgot: true });
  };
}
const viewRegister = v => authForm(v, 'register');

// ---------- წესები (ტექსტი: public/rules.js) ----------
async function viewRules(view) {
  const { RULES } = await import('./rules.js');
  view.innerHTML = `<article class="rules stack">${RULES[state.lang] || RULES.ka}
    <p><a href="#/${state.user ? 'today' : 'login'}">${t(state.user ? 'back_home' : 'back_login')}</a></p></article>`;
}

// ---------- ჩემი ანგარიში ----------
function viewAccount(view) {
  view.innerHTML = `<div class="stack account"><h1>${t('account_title')}</h1>
    <section class="card"><div class="small muted">${t('your_name')}</div><b>${esc(state.user.name)}</b>
      <div class="small muted acc-gap">${t('email')}</div><b>${esc(state.user.email)}</b>
      ${state.user.google ? `<div class="small muted acc-gap">${t('acc_google')}</div>` : ''}</section>
    <section class="card"><h2>${t('acc_delete')}</h2><p class="muted">${t('acc_delete_text')} <a href="#/rules">${t('rules_link')}</a></p>
      <button class="danger" id="accdel">${t('acc_delete')}</button></section></div>`;
  $('#accdel', view).onclick = deleteAccountDialog;
}
function deleteAccountDialog() {
  const pw = state.user.has_password; // Google-ით შემსვლელს პაროლი არ აქვს: ელფოსტას წერს
  const dlg = document.createElement('dialog');
  dlg.className = 'confirm is-danger';
  dlg.innerHTML = `<form class="confirm-box" novalidate><h3 class="confirm-title">${t('acc_delete_sure')}</h3>
    <p class="confirm-text">${t('acc_delete_warn')}</p>
    <div class="field acc-pw"><label for="delpw">${t(pw ? 'acc_delete_pw' : 'acc_delete_email')}</label><input id="delpw" ${pw ? 'type="password" autocomplete="current-password"' : `type="email" autocomplete="off" placeholder="${esc(state.user.email)}"`}></div>
    <p class="error" id="delerr" role="alert"></p>
    <div class="confirm-actions"><button type="button" class="confirm-cancel">${t('cancel')}</button>
      <button type="submit" class="confirm-ok">${t('acc_delete_ok')}</button></div></form>`;
  document.body.appendChild(dlg);
  let busy = false;
  const close = () => { if (!busy) { dlg.close(); dlg.remove(); } };
  dlg.addEventListener('cancel', e => { e.preventDefault(); close(); });
  dlg.addEventListener('click', e => { if (e.target === dlg) close(); });
  $('.confirm-cancel', dlg).onclick = close;
  $('form', dlg).onsubmit = async e => {
    e.preventDefault();
    if (busy) return;
    const ok = $('.confirm-ok', dlg), id = state.user.id;
    busy = ok.disabled = true; $('#delerr', dlg).textContent = '';
    try {
      await api('POST', '/api/account/delete', { [pw ? 'password' : 'email']: $('#delpw', dlg).value });
      for (const k of ['coords', 'draw_later', `tour_${id}`]) localStorage.removeItem(k); // ამ ბრაუზერში შენახულიც
      busy = false; close(); forgetUser(); state.coords = null;
      toast(t('acc_deleted'));
    } catch (err) { busy = ok.disabled = false; $('#delerr', dlg).textContent = errText(err); if (err.code === 'unauthorized') close(); }
  };
  dlg.showModal();
}
function forgetUser() {
  stopTour();
  Object.assign(state, { user: null, items: [], itemsOf: null, outfit: null, forecast: null, weather: null });
  location.hash = '#/login';
}

// ---------- დღეს: ამინდი + ჩაცმულობა ----------
function getCoords() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('no geo'));
    navigator.geolocation.getCurrentPosition(
      p => resolve({ lat: +p.coords.latitude.toFixed(2), lon: +p.coords.longitude.toFixed(2) }), // ~1 კმ: ზუსტი ადგილი სერვერს არ მიდის
      reject, { timeout: 10000, maximumAge: 30 * 60 * 1000 });
  });
}

// მთავარი გვერდი: 1) ამინდი 24 საათით; 2) კაცუნა ამინდის სცენაში + „ტანსაცმლის არჩევა“;
// 3) ქვემოთ მხოლოდ AI-ს არჩეული ნივთები. გარდერობის მართვა ცალკე ჩანართშია.
async function viewToday(view) {
  view.innerHTML = `<div class="stack today">
    <p class="hello muted">${esc(t('hello', { name: state.user.name }))}</p>
    <section class="card" id="wx"><span class="spinner"></span> <span class="muted">${t('locating')}</span></section>
    <section id="scene" class="dress-area"></section></div>`;

  await afterWelcome(); // ტუტორიალი ჯერ მიესალმება, მერე ვეკითხებით მდებარეობას
  if (!view.isConnected) return;
  if (!state.coords) {
    const saved = JSON.parse(localStorage.getItem('coords') || 'null');
    const fresh = getCoords().then(c => { localStorage.setItem('coords', JSON.stringify(c)); return c; });
    // შენახული ადგილი უკვე გვაქვს: ამინდს მაშინვე ვტვირთავთ (GPS-ს რამდენიმე წამი არ ველოდებით),
    // ახალი ადგილი ფონზე ინახება შემდეგი გახსნისთვის
    if (saved) { state.coords = saved; fresh.catch(() => {}); }
    else { try { state.coords = await fresh; } catch { /* ქალაქს ვკითხავთ */ } }
  }
  if (!view.isConnected) return;
  if (!state.coords) return askCity(view);
  await loadWeather(view);
}

function askCity(view) {
  $('#wx', view).innerHTML = `<p>${t('location_denied')}</p><div class="row">
    <select id="city">${CITIES.map((c, i) => `<option value="${i}">${c[0]}</option>`).join('')}</select>
    <button id="usecity">${t('use_city')}</button></div>`;
  $('#usecity', view).onclick = async () => {
    const c = CITIES[+$('#city', view).value];
    state.coords = { lat: c[1], lon: c[2] };
    localStorage.setItem('coords', JSON.stringify(state.coords));
    await loadWeather(view);
  };
}

// პროგნოზი საათობრივია: იმავე საათში და იმავე ადგილზე (მაქს. 20 წუთი) თავიდან აღარ ვითხოვთ
async function getWeather() {
  const key = `${state.coords.lat},${state.coords.lon},${TZ},${Math.floor(Date.now() / 3600e3)}`;
  const w = state.weather;
  if (!w || w.key !== key || Date.now() - w.at > 20 * 60e3) {
    const entry = state.weather = { key, at: Date.now(), data: api('GET', `/api/weather?lat=${state.coords.lat}&lon=${state.coords.lon}&tz=${encodeURIComponent(TZ)}`) };
    entry.data.catch(() => { if (state.weather === entry) state.weather = null; });
  }
  return (state.forecast = await state.weather.data);
}

async function loadWeather(view) {
  const wx = $('#wx', view);
  try {
    await getWeather();
  } catch (e) { wx.innerHTML = `<p class="error">${t('weather_failed')}</p>`; return; }
  if (!view.isConnected) return;
  renderWeather(view);
  renderScene(view, { choose: true });
}

const COND_ICON = { clear: '☀️', partly_cloudy: '⛅', cloudy: '☁️', fog: '🌫️', drizzle: '🌦️', rain: '🌧️',
  heavy_rain: '🌧️', sleet: '🌨️', snow: '🌨️', heavy_snow: '❄️', blizzard: '🌬️', storm: '⛈️' };
// რა ამინდია ახლა, სიტყვებით და ხატულით: ქარიანი თოვა ქარბუქია, ხოლო ყინვა, სიცხე და ძლიერი ქარი ცალკე ეწერება
const isBlizzard = cur => ['snow', 'heavy_snow'].includes(cur.condition) && cur.wind >= 30;
function condText(cur) {
  const c = isBlizzard(cur) ? 'blizzard' : cur.condition;
  const extra = cur.temp <= -1 && !/snow|sleet/.test(cur.condition) ? '❄️ ' + t('extra_frost') : cur.temp >= 32 ? '🔥 ' + t('extra_heat')
    : cur.wind >= 40 && c !== 'blizzard' ? '💨 ' + t('extra_wind') : '';
  return `${COND_ICON[c] || ''} ${t('cond_' + c)}${extra && ` · ${extra}`}`;
}

function renderWeather(view) {
  const f = state.forecast, cur = f.current, n = f.next24;
  const strip = f.hours.filter((_, i) => i % 3 === 0);
  $('#wx', view).innerHTML = `
    <div class="weather">
      <div class="temp">${Math.round(cur.temp)}°</div>
      <div><div class="cond">${condText(cur)}</div>
        <div class="muted small">${t('feels_like', { t: Math.round(cur.feels_like) })} · ${t('wind', { w: Math.round(cur.wind) })}</div></div>
    </div>
    <div class="next24">
      <b>${t('next_24h')}</b>
      <span>${Math.round(n.t_min)}° … ${Math.round(n.t_max)}° · ${t('cond_' + n.condition)} · ${t('rain_short', { p: n.rain_chance ?? 0 })}</span>
    </div>
    <div class="hours">${strip.map(h => `<div class="hour">
      <span class="small muted">${h.time.slice(11, 16)}</span>
      <span class="hic">${COND_ICON[h.condition] || ''}</span>
      <b>${Math.round(h.temp)}°</b>
      <span class="small muted">${h.rain_chance >= 20 ? '💧' + h.rain_chance + '%' : '&nbsp;'}</span></div>`).join('')}</div>
    <p class="wx-credit muted small">${t('weather_credit')} <a href="https://www.met.no/en" target="_blank" rel="noopener">MET Norway</a></p>`;
}

// ---------- გარდერობი ----------
// ნივთის სურათი სიაში: პიქსელური ხატულა; 📷 ღილაკი აჩვენებს ნამდვილ ფოტოს
const phInner = it => `${photo(it)}${hasArt(it) && it.image_url
  ? `<span class="real">${realPhoto(it)}</span><button type="button" class="realbtn" aria-label="${esc(t('show_photo'))}">📷</button>` : ''}`;

// ნივთზე დაჭერა: კაცუნას ეცმევა (იმავე ადგილის ძველი ნივთი იხსნება); უკვე ჩაცმულზე დაჭერა: იხსნება
const CLASH = { dress: ['top', 'bottom', 'dress'], top: ['dress', 'top'], bottom: ['dress', 'bottom'], outer: ['outer'], shoes: ['shoes'] };
function markWorn(view) {
  const box = $('#scene', view), ids = new Set((box?.worn || []).map(i => i.id));
  view.querySelectorAll('.item .ph[data-id]').forEach(ph => ph.closest('.item').classList.toggle('worn', ids.has(+ph.dataset.id)));
}
function wearItem(view, it) {
  const box = $('#scene', view), man = box && $('.pxman', box);
  if (!man) return;
  if (!CLASH[it.category]) { toast(t('wear_accessory')); return; }
  box.queue = (box.queue || Promise.resolve()).then(async () => {
    const worn = box.worn || [];
    const on = worn.some(i => i.id === it.id);
    if (!on && needIcon([it]).length) await iconsFor([it]);
    box.worn = on ? worn.filter(i => i.id !== it.id) : [...worn.filter(i => !CLASH[it.category].includes(i.category)), it];
    markWorn(view);
    const r = box.getBoundingClientRect();
    if (r.top < -r.height / 3 || r.bottom > innerHeight + r.height / 3) {
      box.scrollIntoView({ behavior: 'smooth', block: 'start' });
      await new Promise(ok => setTimeout(ok, 450));
    }
    await dressMan(man, box.worn, { stage: $('.scene', box) });
  }).catch(() => {});
}
// გარდერობის სია: უკვე ნანახი სია მაშინვე ჩანს, ახალი კი ფონზე მოდის
const itemsCached = () => state.user && state.itemsOf === state.user.id;
async function loadItems() {
  const uid = state.user?.id, rev = state.rev, { items } = await api('GET', '/api/items');
  // სანამ სია მოდიოდა, აქ რამე შეიცვალა (წაშლა, სარეცხი...): მოსული სია უკვე ძველია
  if (itemsCached() && state.rev !== rev) return false;
  const changed = !itemsCached() || JSON.stringify(items) !== JSON.stringify(state.items);
  if (changed && state.user?.id === uid) { state.items = items; state.itemsOf = uid; }
  return changed;
}
async function viewWardrobe(view, focusId) {
  view.innerHTML = `<div class="stack"><section id="scene" class="stack"></section><div class="row"><h1 style="margin:0">${t('wardrobe_title')}</h1>
    <span class="muted" id="count"></span><a class="btn desktop-only" href="#/add" style="margin-left:auto">+ ${t('nav_add')}</a></div>
    <p class="small muted" id="wear-hint" style="margin:0" hidden>👆 ${t('wear_hint')}</p><div class="chips" id="filters"></div><div class="items" id="items"><span class="spinner"></span></div></div>`;
  const cached = itemsCached(), fresh = loadItems();
  if (!cached) { await fresh; if (!view.isConnected) return; }
  // მთავარი გვერდის არჩეული სეტიდან მოვედით: ჯერ მხოლოდ ეს სეტი ჩანს, კაცუნას აცვია
  const fromSet = !!(focusId && state.outfit?.ids.includes(+focusId));
  const setIds = new Set(fromSet ? state.outfit.ids : []);
  let filter = fromSet ? 'set' : 'all';
  const render = () => {
    const nl = state.items.filter(i => i.laundry).length;
    $('#count', view).textContent = t('items_count', { n: state.items.length }) + (nl ? ` · 🧺 ${t('laundry_count', { n: nl })}` : '');
    const has = state.items.length > 0;
    $('#wear-hint', view).hidden = !has;
    $('#filters', view).hidden = !has;
    const present = CATEGORIES.filter(c => state.items.some(i => i.category === c));
    $('#filters', view).innerHTML = [...(setIds.size ? ['set'] : []), 'all', ...present].map(c =>
      `<button class="chip${c === 'set' ? ' set-chip' : ''}" data-c="${c}" aria-pressed="${c === filter}">${c === 'set' ? `👕 ${t('filter_set')}` : c === 'all' ? t('filter_all') : t('cat_short_' + c)}</button>`).join('');
    view.querySelectorAll('#filters .chip').forEach(b => b.onclick = () => { filter = b.dataset.c; render(); });
    const list = state.items.filter(i => filter === 'all' || (filter === 'set' ? setIds.has(i.id) : i.category === filter));
    $('#items', view).innerHTML = list.length ? list.map(it => `<article class="card item">
        <div class="ph c-${esc(it.category)} wearable${hasArt(it) && it.image_url ? ' flip' : ''}" data-id="${it.id}" title="${esc(t('wear_hint'))}">${phInner(it)}</div>
        ${it.laundry ? `<div class="in-laundry">${WASHER}<span>${t('in_laundry')}</span><button class="linkish" data-back="${it.id}">${t('laundry_back')}</button></div>` : ''}
        <div class="body"><b>${esc(it.name)}</b>${it.brand ? ` <span class="muted small">· ${esc(it.brand)}</span>` : ''}
          ${swatches(it.colors)}
          <div class="small muted">${templateFor(it) === 'zipup' ? t('type_zipup') : t('cat_short_' + it.category)} · ${t('warmth_' + it.warmth)}${it.waterproof ? ' · ' + t('f_waterproof') : ''}</div>
          ${it.product_url ? `<a class="small" href="${esc(it.product_url)}" target="_blank" rel="noopener noreferrer">${t('open_product')} ↗</a>` : ''}
        </div>
        <div class="actions"><a class="btn secondary" style="padding:8px 12px;font-size:.85rem;border:1px solid var(--line);background:none;color:var(--ink)" href="#/edit/${it.id}">${t('edit')}</a>
          ${it.laundry ? '' : `<button class="washer-btn" data-wash="${it.id}" title="${esc(t('laundry_btn'))}" aria-label="${esc(t('laundry_btn'))}">${WASHER}</button>`}
          <button class="danger" data-del="${it.id}">${t('delete')}</button></div></article>`).join('')
      : `<div class="card empty-note"><div class="empty-ico" aria-hidden="true">👕</div><p>${t('empty_wardrobe')}</p><a class="btn" href="#/add">+ ${t('nav_add')}</a></div>`;
    markWorn(view);
    view.querySelectorAll('[data-back], .item [data-wash]').forEach(b => b.onclick = async () => {
      const on = !!b.dataset.wash, id = +(b.dataset.wash || b.dataset.back);
      b.disabled = true;
      try {
        await api('POST', `/api/items/${id}/laundry`, { on });
        const it = state.items.find(i => i.id === id); if (it) it.laundry = on;
        toast(t(on ? 'laundry_marked' : 'laundry_returned', { name: it?.name || '' })); render();
      } catch (e) { b.disabled = false; toast(errText(e)); }
    });
    view.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
      const it = state.items.find(i => i.id === +b.dataset.del);
      const yes = await confirmDialog({ title: it.name, thumb: photo(it), ok: t('delete'), danger: true });
      if (!yes) return;
      b.disabled = true;
      try { await api('DELETE', `/api/items/${it.id}`); }
      catch (e) { b.disabled = false; toast(errText(e)); return; }
      state.items = state.items.filter(i => i.id !== it.id);
      toast(t('deleted')); if (view.isConnected) render();
    });
  };
  render();
  renderScene(view).then(() => {
    if (!fromSet || !view.isConnected) return;
    const box = $('#scene', view), man = $('.pxman', box);
    box.worn = state.outfit.ids.map(id => state.items.find(i => i.id === id)).filter(Boolean);
    markWorn(view);
    if (man) dressMan(man, box.worn, { animate: false });
  });
  // მთავარი გვერდიდან ნივთზე დაჭერით მოვედით: გადავახვევთ ამ ნივთთან და გამოვყოფთ
  if (focusId) setTimeout(() => {
    const card = $(`.ph[data-id="${+focusId}"]`, view)?.closest('.item');
    if (!card) return;
    card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    card.classList.add('focus');
    setTimeout(() => card.classList.remove('focus'), 2600);
  }, 150);
  if (cached) fresh.then(changed => { if (changed && view.isConnected) render(); }, () => {}).then(() => makeIcons(view));
  else makeIcons(view);
  // სურათზე შეხება: კაცუნას ეცმევა; 📷 ღილაკი: ნამდვილი ფოტოს ჩვენება და დაბრუნება
  $('#items', view).addEventListener('click', e => {
    const rb = e.target.closest('.realbtn');
    if (rb) { rb.closest('.ph').classList.toggle('show-real'); return; }
    const ph = e.target.closest('.ph.wearable'); if (!ph) return;
    const it = state.items.find(i => i.id === +ph.dataset.id);
    if (it) wearItem(view, it);
  });
}

// გადადებული გადახატვა (AI დაკავებულია): იმავე ნივთის იმავე ვერსიას ნახევარი საათი აღარ ვცდით, რომ ლიმიტი ტყუილად არ იხარჯებოდეს
const LATER_MS = 1800e3, laterKey = it => `${it.id}:${tplIconVer(it)}`;
const laterMap = () => { try { return JSON.parse(localStorage.getItem('draw_later') || '{}'); } catch { return {}; } };
const postponed = it => Date.now() - (laterMap()[laterKey(it)] || 0) < LATER_MS;
function postpone(it) {
  const m = Object.fromEntries(Object.entries(laterMap()).filter(([, t0]) => Date.now() - t0 < LATER_MS));
  m[laterKey(it)] = Date.now(); try { localStorage.setItem('draw_later', JSON.stringify(m)); } catch { /* */ }
}

// პიქსელური ხატულები: ფონურად ვქმნით იმ ნივთებისთვის, რომლებსაც ფოტო აქვთ და ხატულა ჯერ არა
let iconsRunning = false;
async function makeIcons(view) {
  if (iconsRunning || !view.isConnected) return;
  iconsRunning = true;
  try {
    const todo = state.items.filter(i => (i.image_url || i.icon_url) && !iconReady(i) && !(i.icon_ver > 0 && postponed(i)));
    const worker = async () => {
      while (todo.length) {
        const it = todo.shift();
        try {
          Object.assign(it, await makeItemIcon(it, apiFor(it, api)));
          const ph = view.isConnected && view.querySelector(`.ph[data-id="${it.id}"]`);
          if (ph) { ph.classList.toggle('flip', !!it.image_url); ph.innerHTML = phInner(it); }
        } catch (e) { if (e.code === 'draw_later') postpone(it); /* ფოტო ან ძველი ნახატი დარჩება */ }
        if (!view.isConnected) return;
      }
    };
    await Promise.all([worker(), worker()]);
  } finally { iconsRunning = false; }
}

// ---------- კაცუნა ამინდის სცენაში ----------
// გარდერობის თავში: კაცუნა (ან ქალუნა: state.user.figure) დგას ისეთ გარემოში, როგორი ამინდიცაა ახლა გარეთ.
// „ტანსაცმლის არჩევა“ -> AI არჩევს ჩაცმულობას, ნახატები (საჭიროებისას იხატება) კაცუნას ეცმევა.
function sceneKind(cur) {
  const c = cur.condition;
  if (isBlizzard(cur)) return 'blizzard';
  return { storm: 'storm', heavy_rain: 'heavy', sleet: 'sleet', heavy_snow: 'snow', rain: 'rain', drizzle: 'drizzle', snow: 'snow', fog: 'fog',
    cloudy: 'cloudy', partly_cloudy: 'partly', clear: 'clear' }[c] || 'cloudy';
}
async function sceneCoords() {
  if (state.coords) return state.coords;
  const saved = JSON.parse(localStorage.getItem('coords') || 'null');
  const fresh = getCoords().then(c => { localStorage.setItem('coords', JSON.stringify(c)); return c; });
  if (saved) { fresh.catch(() => {}); return (state.coords = saved); }
  try { state.coords = await fresh; } catch { state.coords = { lat: CITIES[0][1], lon: CITIES[0][2] }; }
  return state.coords;
}

// choose: true -> მთავარ გვერდზე: სცენის ქვეშ „სად მიდიხარ?“ და „ტანსაცმლის არჩევა“, შედეგად მხოლოდ არჩეული ნივთები.
// choose: false -> გარდერობში: სცენა მხოლოდ საცდელად (ნივთზე დაჭერით ეცმევა).
const OCCASIONS = ['everyday', 'smart', 'sport', 'formal'];
async function renderScene(view, { choose = false } = {}) {
  const box = $('#scene', view);
  if (!box) return;
  box.innerHTML = `<div class="scene sky-cloudy"><div class="scene-msg"><span class="spinner"></span></div></div>`;
  await sceneCoords();
  try { await getWeather(); } catch { /* სცენა ამინდის გარეშეც ჩანს */ }
  if (!box.isConnected) return;
  const f = state.forecast, cur = f?.current;
  const kind = cur ? sceneKind(cur) : 'partly';
  const windy = (cur?.wind ?? 0) >= 20;
  const phase = f ? dayPhase(f) : 'day', night = phase === 'night';
  box.innerHTML = `<div class="scene sky-${kind}${night ? ' night' : ''}${phase === 'dusk' || phase === 'dawn' ? ' ' + phase : ''}${windy ? ' windy' : ''}${cur && cur.temp < 8 ? ' cold' : ''}">
      ${cur && !choose ? `<div class="wx-badge"><b>${Math.round(cur.temp)}°</b> ${condText(cur)}
        ${windy ? `<span>💨 ${t('wind', { w: Math.round(cur.wind) })}</span>` : ''}</div>` : ''}
      <div class="figure-wrap">${manHtml()}</div>
      <button type="button" class="figure-btn" title="${esc(t('figure_change'))}" aria-label="${esc(t('figure_change'))}"><span class="figure-mini face-${state.user?.figure === 'woman' ? 'man' : 'woman'}"></span><span aria-hidden="true">⇄</span></button>
    </div>
    ${choose ? `<div class="dress-panel stack">
      <div><h2 class="small-h">${t('occasion')}</h2>
        <div class="chips">${OCCASIONS.map(o => `<button class="chip" data-o="${o}" aria-pressed="${o === state.occasion}">${t('occ_' + o)}</button>`).join('')}</div></div>
      <button class="big" id="dress">👕 ${t('choose_clothes')}</button>
      <div id="dressed" class="stack"></div></div>` : ''}`;
  // ცოცხალი ბუნება კაცუნას უკან: ამინდის, დღე-ღამის და სეზონის მიხედვით (public/landscape.js)
  mountLandscape($('.scene', box), { kind, phase, season: seasonOf(f, state.coords?.lat), wind: cur?.wind ?? 8, temp: cur?.temp ?? 15,
    showers: cur?.showers, thunder: cur?.thunder, heavySnow: cur?.condition === 'heavy_snow' });
  attach3d($('.pxman', box), $('.scene', box)); // თითით/მაუსით ტრიალი (public/man3d.js)
  $('.figure-btn', box).onclick = pickFigure;
  if (!choose) return;
  box.querySelectorAll('.chip').forEach(b => b.onclick = () => {
    state.occasion = b.dataset.o; box.result = null;
    box.querySelectorAll('.chip').forEach(x => x.setAttribute('aria-pressed', x === b));
    $('#dress', box).innerHTML = `👕 ${t('choose_clothes')}`;
  });
  $('#dress', box).onclick = () => dressUp(box);
}

// AI ირჩევს რამდენიმე ჩაცმულობას; „სხვა ვარიანტი“ ჯერ მათ შორის გადადის, ბოლოს ახლებს სთხოვს
async function dressUp(box) {
  const btn = $('#dress', box), out = $('#dressed', box), man = $('.pxman', box), stage = $('.scene', box);
  btn.disabled = true;
  try {
    let r = box.result;
    if (!r || box.pick + 1 >= r.outfits.length) {
      btn.innerHTML = `<span class="spinner"></span> ${t('thinking')}`;
      const demo = await tourOutfits(); // ტუტორიალი: მზა სატესტო ლუქი
      const [res] = demo ? [demo] : await Promise.all([api('POST', '/api/outfit', { ...state.coords, tz: TZ, occasion: state.occasion }), loadItems()]);
      r = box.result = { ...res, outfits: res.outfits || [], total: state.items.length };
      box.pick = -1;
    }
    box.pick += 1;
    const o = r.outfits[box.pick];
    const byId = new Map([...state.items, ...(r.demo || [])].map(i => [i.id, i]));
    if (r.hints?.empty || !o) {
      box.result = null;
      out.innerHTML = `<div class="card stack"><p>${t(r.hints?.all_laundry ? 'all_laundry' : r.total ? 'not_enough' : 'empty_wardrobe')}</p>
        <a class="btn" href="#/add">${t('nav_add')}</a></div>`;
      btn.innerHTML = `👕 ${t('choose_clothes')}`;
      return;
    }
    const set = o.item_ids.map(id => byId.get(id)).filter(Boolean);
    const missing = r.demo ? [] : needIcon(set);
    if (missing.length) await iconsFor(missing, (i, total) => {
      btn.innerHTML = `<span class="spinner"></span> ${t('drawing_progress', { n: i + 1, total })}`;
    });
    // ტანსაცმლის პიქსელები ზემოდან ცვივა და კაცუნაზე აეწყობა, მერე ცოტას ახტება
    btn.innerHTML = `<span class="spinner"></span> ${t('dressing')}`;
    out.innerHTML = '';
    box.worn = set;
    if (!r.demo) state.outfit = { ids: set.map(i => i.id), title: o.title || '' }; // გარდერობში გადასვლისას იგივე სეტი გაჰყვება
    if (innerWidth < 820) stage.scrollIntoView({ behavior: 'smooth', block: 'center' });
    await dressMan(man, set, { stage });
    man.classList.remove('hop'); void man.offsetWidth; man.classList.add('hop');
    showOutfit(box, o, set);
    btn.innerHTML = `🔄 ${t('choose_again')}`;
  } catch (e) {
    out.innerHTML = `<p class="error">${errText(e)}</p>`;
    btn.innerHTML = `👕 ${t('choose_clothes')}`;
  } finally { btn.disabled = false; }
}

// არჩეული სეტის ბარათი: ნივთები სარეცხის ღილაკებით, ახსნა, რჩევები. note: ზემოთ პატარა შეტყობინება (მაგ. „X სარეცხშია“)
function showOutfit(box, o, set, note = '') {
  const r = box.result, out = $('#dressed', box);
  const hints = [r.hints?.need_outer && t('hint_need_outer'), r.hints?.need_waterproof && t('hint_need_waterproof'), r.tip].filter(Boolean);
  out.innerHTML = `<article class="card outfit"><h3><span>${esc(o.title || t('outfit_n', { n: box.pick + 1 }))}</span>
      <span class="badge">${t(r.by === 'ai' ? 'by_ai' : 'by_rules')}</span></h3>
    ${note}${lookHtml(set, { laundry: true })}<p class="small muted laundry-hint">${WASHER} ${t('laundry_hint')}</p>
    ${o.reason ? `<p>${esc(o.reason)}</p>` : ''}
    ${hints.map(h => `<div class="tip"><b>${t('tip')}:</b> ${esc(h)}</div>`).join('')}</article>`;
  out.querySelectorAll('[data-wash]').forEach(b => b.onclick = () => toLaundry(box, +b.dataset.wash, b));
  const undo = $('[data-undo]', out);
  if (undo) undo.onclick = () => fromLaundry(box, +undo.dataset.undo);
}

// ნივთი სარეცხშია: ვინიშნავთ, AI ცვლის მხოლოდ მას (სტილის შენარჩუნებით) ან, საჭიროებისას, ახალ სეტს აწყობს
async function toLaundry(box, id, btn) {
  const r = box.result, o = r?.outfits[box.pick];
  if (!o || box.busy) return;
  let done; box.busy = new Promise(ok => { done = ok; });
  const man = $('.pxman', box), stage = $('.scene', box), card = $('.outfit', box);
  const it = state.items.find(i => i.id === id);
  btn.innerHTML = '<span class="spinner"></span>';
  card?.classList.add('busy');
  try {
    const prev = { o: { ...o }, worn: box.worn };
    await api('POST', `/api/items/${id}/laundry`, { on: true });
    if (it) it.laundry = true;
    const res = await api('POST', '/api/outfit', { ...state.coords, tz: TZ, occasion: state.occasion, replace: id, keep: o.item_ids.filter(x => x !== id) });
    const no = { ...o, ...res.outfit, title: res.replaced_only ? o.title : res.outfit.title, reason: res.outfit.reason || (res.replaced_only ? o.reason : null) };
    if (r.by !== res.by && !res.replaced_only) r.by = res.by;
    r.outfits[box.pick] = no;
    // შემდეგი ვარიანტებიდან ამოვაგდებთ იმას, რაშიც ეს ნივთი ერევა
    r.outfits = r.outfits.filter((x, i) => i <= box.pick || !x.item_ids.includes(id));
    box.undo = { id, prev };
    const byId = new Map(state.items.map(i => [i.id, i]));
    const set = no.item_ids.map(x => byId.get(x)).filter(Boolean);
    const missing = needIcon(set);
    if (missing.length) await iconsFor(missing);
    box.worn = set;
    state.outfit = { ids: set.map(i => i.id), title: no.title || '' };
    const added = set.filter(i => !o.item_ids.includes(i.id));
    const msg = !added.length ? t('laundry_none', { name: it?.name || '' })
      : res.replaced_only ? t('laundry_swapped', { name: it?.name || '', other: added.map(i => i.name).join(', ') })
      : t('laundry_new_set', { name: it?.name || '' });
    showOutfit(box, no, set, `<div class="laundry-note">${WASHER}<span>${esc(msg)}</span><button class="linkish" data-undo="${id}">${t('laundry_undo')}</button></div>`);
    await dressMan(man, set, { stage });
  } catch (e) {
    btn.innerHTML = WASHER;
    toast(errText(e));
  } finally { box.busy = null; done(); card?.classList.remove('busy'); }
}

// „დაბრუნება“: ნივთი სარეცხიდან გამოვიდა, ძველი სეტი ბრუნდება
async function fromLaundry(box, id) {
  if (box.busy) await box.busy; // ჩაცმის ანიმაცია ჯერ მიმდინარეობს: ვიცდით და მერე ვაბრუნებთ
  const u = box.undo;
  if (!u || u.id !== id || box.busy) return;
  let done; box.busy = new Promise(ok => { done = ok; });
  try {
    await api('POST', `/api/items/${id}/laundry`, { on: false });
    const it = state.items.find(i => i.id === id); if (it) it.laundry = false;
    box.result.outfits[box.pick] = u.prev.o;
    box.undo = null;
    const byId = new Map(state.items.map(i => [i.id, i]));
    const set = u.prev.o.item_ids.map(x => byId.get(x)).filter(Boolean);
    box.worn = set;
    state.outfit = { ids: set.map(i => i.id), title: u.prev.o.title || '' };
    showOutfit(box, u.prev.o, set);
    await dressMan($('.pxman', box), set, { stage: $('.scene', box) });
  } catch (e) { toast(errText(e)); } finally { box.busy = null; done(); }
}

// ---------- ნივთის ფორმა (დამატებისას და რედაქტირებისას) ----------
function itemForm(item = {}) {
  const colors = new Set(item.colors || []);
  const html = `<div class="stack itemform">
    <div class="grid2">
      <div><label for="f_name">${t('f_name')}</label><input id="f_name" value="${esc(item.name)}" required></div>
      <div><label for="f_brand">${t('f_brand')}</label><input id="f_brand" value="${esc(item.brand)}"></div>
    </div>
    <div class="grid2">
      <div><label for="f_category">${t('f_category')}</label><select id="f_category">${CATEGORIES.map(c =>
        `<option value="${c}" ${c === (item.category || 'top') ? 'selected' : ''}>${t('cat_' + c)}</option>`).join('')}</select></div>
      <div><label for="f_style">${t('f_style')}</label><select id="f_style">${STYLES.map(s =>
        `<option value="${s}" ${s === (item.style || 'casual') ? 'selected' : ''}>${t('style_' + s)}</option>`).join('')}</select></div>
    </div>
    <div><label>${t('f_colors')}</label><div class="colorpick">${Object.keys(COLOR_HEX).map(c =>
      `<button type="button" data-color="${c}" aria-pressed="${colors.has(c)}"><span class="sw" style="background:${COLOR_HEX[c]}"></span>${t('color_' + c)}</button>`).join('')}</div></div>
    <div class="grid2">
      <div><label for="f_warmth">${t('f_warmth')}</label><select id="f_warmth">${[1, 2, 3, 4, 5].map(w =>
        `<option value="${w}" ${w === (item.warmth || 3) ? 'selected' : ''}>${t('warmth_' + w)}</option>`).join('')}</select></div>
      <div><label for="f_material">${t('f_material')}</label><input id="f_material" value="${esc(item.material)}"></div>
    </div>
    <label style="display:flex;gap:8px;align-items:center;font-weight:500"><input type="checkbox" id="f_waterproof" style="width:auto" ${item.waterproof ? 'checked' : ''}> ${t('f_waterproof')}</label>
  </div>`;
  const bind = root => root.querySelectorAll('[data-color]').forEach(b => b.onclick = () =>
    b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'));
  const read = root => ({
    name: $('#f_name', root).value.trim(), brand: $('#f_brand', root).value.trim() || null,
    category: $('#f_category', root).value, style: $('#f_style', root).value,
    colors: [...root.querySelectorAll('[data-color][aria-pressed="true"]')].map(b => b.dataset.color),
    warmth: +$('#f_warmth', root).value, material: $('#f_material', root).value.trim() || null,
    waterproof: $('#f_waterproof', root).checked,
    subtype: item.subtype || null, product_url: item.product_url || null,
  });
  return { html, bind, read };
}

// ---------- დამატება ----------
function viewAdd(view) {
  let mode = 'label', image = null, sample = false; // sample: ტუტორიალის სატესტო მაისური, AI არ ირთვება
  view.innerHTML = `<div class="stack"><h1>${t('add_title')}</h1>
    <div class="modes">
      <button class="mode" data-m="label" aria-pressed="true"><b>🏷️ ${t('mode_label')}</b><span class="small muted">${t('mode_label_desc')}</span></button>
      <button class="mode" data-m="photo" aria-pressed="false"><b>📷 ${t('mode_photo')}</b><span class="small muted">${t('mode_photo_desc')}</span></button>
    </div>
    <section class="card stack" id="step1">
      <div class="drop" id="drop"><span>📸<br>${t('choose_photo')}</span></div>
      <div class="photobtns">
        <label class="cam" for="file_cam">📷 ${t('take_photo')}</label>
        <label class="gal" for="file_gal">🖼️ ${t('from_gallery')}</label>
      </div>
      <input type="file" id="file_cam" accept="image/*" capture="environment" hidden>
      <input type="file" id="file_gal" accept="image/*" hidden>
      <p class="error" id="photo_err"></p>
      <div class="row"><button id="analyze" disabled>${t('analyze')}</button>
        <button class="secondary" id="manual">${t('fill_manually')}</button></div>
    </section>
    <section class="card stack" id="step2" hidden></section></div>`;

  view.querySelectorAll('.mode').forEach(b => b.onclick = () => {
    mode = b.dataset.m;
    view.querySelectorAll('.mode').forEach(x => x.setAttribute('aria-pressed', x === b));
  });
  const onFile = async e => {
    const f = e.target.files[0]; if (!f) return;
    $('#photo_err', view).textContent = '';
    image = await resizeImage(f); sample = false;
    showImage();
  };
  const showImage = () => {
    $('#drop', view).innerHTML = `<img src="${image}" alt="">`;
    $('#analyze', view).disabled = false;
  };
  $('#step1', view).addEventListener('sample-photo', async () => { // public/tour.js
    try { image = await resizeImage(await (await fetch('/tour-tshirt.jpg')).blob()); sample = true; showImage(); }
    catch { $('#photo_err', view).textContent = t('err_generic'); }
  });
  $('#drop', view).onclick = () => $('#file_gal', view).click();
  $('#file_cam', view).onchange = $('#file_gal', view).onchange = e => onFile(e).catch(() => {
    $('#photo_err', view).textContent = t('err_bad_image');
  });
  $('#manual', view).onclick = () => showForm({}, null);
  $('#analyze', view).onclick = async () => {
    const step2 = $('#step2', view), btn = $('#analyze', view);
    btn.disabled = true; step2.hidden = false;
    step2.innerHTML = `<p><span class="spinner"></span> ${t(mode === 'label' ? 'analyzing_label' : 'analyzing_photo')}</p>`;
    step2.scrollIntoView({ behavior: 'smooth' });
    try {
      const barcode = mode === 'label' ? await detectBarcode(image) : null;
      const r = sample ? await new Promise(ok => setTimeout(ok, 1100, { ai: true, item: { ...SAMPLE_ITEM, name: t('tour_sample_name'), material: t('tour_sample_material') } }))
        : await api('POST', '/api/items/analyze', { image, mode, barcode });
      let msg = '';
      if (!r.ai) msg = t('ai_off');
      else if (!r.item) msg = t('ai_failed');
      else if (mode === 'label') msg = t(r.item.found_online ? 'found_online' : 'not_found_online');
      const item = r.item || {};
      showForm(item, msg, r.item?.found_online, { candidates: r.candidates || [], query: (r.queries || [])[0] || item.search_query || '' }, true);
    } catch (e) { step2.innerHTML = `<p class="error">${errText(e)}</p>`; }
    finally { btn.disabled = false; }
  };

  function showForm(item, msg, ok, found = { candidates: [], query: '' }, analyzed = false) {
    const step2 = $('#step2', view); step2.hidden = false;
    const form = itemForm(item);
    // იარლიყის რეჟიმში იარლიყის ფოტო არ ინახება: ვირჩევთ ინტერნეტში ნაპოვნ ფოტოს ან ნივთის ფოტოს
    const labelMode = mode === 'label';
    let candidates = found.candidates, choice = candidates.length ? { kind: 'web', i: 0 } : { kind: 'none' }, ownPhoto = null;
    let photoSearched = false, similar = [], showSimilar = false; // მე-2 ნაბიჯი (იარლიყი + ნივთის ფოტო) უკვე გაკეთდა
    const search_on = !!state.config.image_search;
    const askColor = item.color_visible === false;
    // AI-მ შეავსო -> ფორმა იმალება, ჩანს მოკლე შეჯამება და "შეცვლა"
    const collapsed = analyzed && !!item.name;
    if (analyzed) {
      // ანალიზის შემდეგ ზედა ნაწილი (რეჟიმები, დიდი ფოტო) აღარ გვჭირდება: რჩება პატარა ზოლი
      view.querySelector('.modes')?.setAttribute('hidden', '');
      $('#step1', view).hidden = true;
      $('#srcbar', view)?.remove();
      step2.insertAdjacentHTML('beforebegin', `<div class="srcbar" id="srcbar">${image ? `<img src="${image}" alt="">` : ''}
        <span class="small muted">${t(labelMode ? 'mode_label' : 'mode_photo')}</span>
        <button type="button" class="link" id="redo">${t('other_photo')}</button></div>`);
      $('#redo', view).onclick = () => viewAdd(view);
    }
    const colorq = search_on && labelMode ? `<div class="stack colorq" style="gap:6px">
          <p class="small ${askColor ? 'notice' : 'muted'}" style="margin:0">${t(askColor ? 'color_ask' : 'color_confirm')}</p>
          <div class="colorpick" id="qcolors">${Object.keys(COLOR_HEX).map(c =>
            `<button type="button" data-qc="${c}" aria-pressed="${!askColor && (item.colors || [])[0] === c}"><span class="sw" style="background:${COLOR_HEX[c]}"></span>${t('color_' + c)}</button>`).join('')}</div>
        </div>` : '';
    step2.innerHTML = `${msg && !(collapsed && labelMode) ? `<div class="notice ${ok ? 'ok' : ''}">${esc(msg)}</div>` : ''}
      ${collapsed ? `<div class="summary" id="summary">
        <div class="sumtext">${ok ? `<span class="okline">✓ ${t('found_short')}</span>` : ''}<b id="sum_name"></b><span class="small muted" id="sum_meta"></span></div>
        <button type="button" class="secondary small" id="editbtn">${t('edit_short')}</button></div>` : ''}
      ${labelMode ? `<div class="stack" id="pickphoto" style="gap:10px">
        <h3 style="margin:0">${t('pick_photo_title')}</h3>
        ${askColor ? colorq : ''}
        <div id="cands"></div>
        <button type="button" class="link morebtn" id="morebtn" aria-expanded="false">${t('not_here')}</button>
        <div class="stack more" id="more" hidden>
          <div id="step2box"></div>
          ${askColor ? '' : colorq}
          ${search_on ? `<div class="row searchrow"><input id="iq" value="${esc(found.query)}" aria-label="${esc(t('search_again'))}">
            <button class="secondary" id="iqgo">${t('search_again')}</button></div>` : ''}
          <button type="button" class="link" id="nophoto">${t('photo_none_add')}</button>
        </div>
        <input type="file" id="own_cam" accept="image/*" capture="environment" hidden>
        <input type="file" id="own_gal" accept="image/*" hidden>
      </div>` : ''}
      <div id="formwrap" ${collapsed ? 'hidden' : ''}>${collapsed ? '' : `<p class="muted small">${t('check_fields')}</p>`}${form.html}</div>
      <div class="savebar"><p class="error" id="err2"></p><button class="big" id="save">${t('add_to_wardrobe')}</button></div>`;
    form.bind(step2);
    if (collapsed) {
      const sum = () => {
        const d = form.read(step2);
        $('#sum_name', step2).textContent = d.name || '';
        $('#sum_meta', step2).textContent = [d.brand, templateFor(d) === 'zipup' ? t('type_zipup') : t('cat_short_' + d.category), d.colors.map(c => t('color_' + c)).join(', ')].filter(Boolean).join(' · ');
      };
      sum();
      $('#editbtn', step2).onclick = () => { $('#summary', step2).remove(); $('#formwrap', step2).hidden = false; $('#formwrap', step2).scrollIntoView({ behavior: 'smooth', block: 'start' }); };
    }
    let moreOpen = !candidates.length;
    const setMore = open => {
      moreOpen = open;
      const m = $('#more', step2), b = $('#morebtn', step2); if (!m) return;
      m.hidden = !open; b.hidden = open && !candidates.length; b.setAttribute('aria-expanded', open);
    };
    const renderCands = () => {
      const box = $('#cands', step2); if (!box) return;
      const note = !search_on ? t('photo_search_off')
        : (!candidates.length ? (photoSearched ? t('step2_none') : '') : (photoSearched ? t('step2_found') : ''));
      // ნაჩვენებია მხოლოდ ნაპოვნი ფოტოები + მომხმარებლის მიერ არჩეული (საკუთარი ფოტო / ფოტოს გარეშე)
      const tiles = [...candidates.map((c, i) => `<button type="button" class="cand" data-i="${i}" aria-pressed="${choice.kind === 'web' && choice.i === i}">
          <img src="${esc(c.pthumb)}" alt="${esc(c.title)}" loading="lazy"><span>${esc(c.source)}</span></button>`),
        ownPhoto ? `<button type="button" class="cand" data-ownpick="1" aria-pressed="${choice.kind === 'own'}"><img src="${ownPhoto}" alt=""><span>${t('photo_own_short')}</span></button>` : '',
        choice.kind === 'none' && !candidates.length && !ownPhoto ? '' : choice.kind === 'none' ? `<button type="button" class="cand opt" aria-pressed="true"><b>${EMOJI[$('#f_category', step2)?.value] || '👕'}</b><span>${t('photo_none')}</span></button>` : ''].join('');
      box.innerHTML = `${note ? `<p class="small muted" style="margin:0 0 8px">${esc(note)}</p>` : ''}${tiles.trim() ? `<div class="cands">${tiles}</div>` : ''}
      ${photoSearched && similar.length ? (showSimilar ? `<p class="small muted">${t('similar_hint')}</p><div class="cands">
        ${similar.map((c, i) => `<button type="button" class="cand" data-s="${i}" aria-pressed="${choice.kind === 'sim' && choice.i === i}">
          <img src="${esc(c.pthumb)}" alt="${esc(c.title)}" loading="lazy"><span>${esc(c.source)}</span></button>`).join('')}</div>`
        : `<button type="button" class="link" id="showsim">${t('show_similar')} (${similar.length})</button>`) : ''}`;
      // მე-2 ნაბიჯი: ნივთის ფოტო (იარლიყთან ერთად ახალი ძიება); ძიების შემდეგ უბრალოდ ფოტოს შეცვლა
      const sb = $('#step2box', step2);
      if (sb) sb.innerHTML = `<div class="notice step2 stack" style="gap:8px">
          ${search_on && !photoSearched ? `<b style="display:block">${t(candidates.length ? 'step2_title_maybe' : 'step2_title')}</b>
          <span class="small" style="display:block">${t('step2_desc')}</span>` : `<b style="display:block">${t('photo_own_title')}</b>`}
          <div class="row"><button type="button" class="secondary" data-own="cam">📷 ${t('take_photo')}</button>
            <button type="button" class="secondary" data-own="gal">🖼️ ${t('from_gallery')}</button></div></div>`;
      box.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { choice = { kind: 'sim', i: +b.dataset.s }; renderCands(); });
      const ss = box.querySelector('#showsim'); if (ss) ss.onclick = () => { showSimilar = true; renderCands(); };
      box.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { choice = { kind: 'web', i: +b.dataset.i }; renderCands(); });
      const op = box.querySelector('[data-ownpick]'); if (op) op.onclick = () => { choice = { kind: 'own' }; renderCands(); };
      step2.querySelectorAll('#step2box [data-own]').forEach(b => b.onclick = () => $(b.dataset.own === 'cam' ? '#own_cam' : '#own_gal', step2).click());
      box.querySelectorAll('img').forEach(img => img.onerror = () => img.closest('.cand')?.remove());
      setMore(moreOpen || !candidates.length);
    };
    if (labelMode) {
      $('#morebtn', step2).onclick = () => setMore(!moreOpen);
      $('#nophoto', step2).onclick = () => { choice = { kind: 'none' }; renderCands(); };
      renderCands();
      const ownChange = async e => {
        const f = e.target.files[0]; if (!f) return;
        e.target.value = '';
        try { ownPhoto = await resizeImage(f); choice = { kind: 'own' }; renderCands(); }
        catch { $('#err2', step2).textContent = t('err_bad_image'); return; }
        if (state.config.image_search) photoSearch();
      };
      // იარლიყის ინფორმაცია + ნივთის ფოტო ერთად: AI ადგენს ახალ ძიებას და Google Lens ეძებს ფოტოთი
      const photoSearch = async () => {
        $('#cands', step2).innerHTML = `<p><span class="spinner"></span> ${t('searching_photo')}</p>`;
        $('#cands', step2).scrollIntoView({ behavior: 'smooth', block: 'center' });
        const pressed = [...step2.querySelectorAll('.itemform [data-color][aria-pressed="true"]')].map(x => x.dataset.color);
        try {
          const r = await api('POST', '/api/images/search-photo', { image: ownPhoto, label: {
            brand: $('#f_brand', step2).value, name: $('#f_name', step2).value, material: $('#f_material', step2).value,
            article_code: item.article_code, barcode: item.barcode, brand_domain: item.brand_domain, subtype: item.subtype,
            category: $('#f_category', step2).value, color: pressed[0] } });
          photoSearched = true;
          candidates = r.candidates || [];
          similar = r.similar || []; showSimilar = false;
          if (r.queries?.[0] && $('#iq', step2)) $('#iq', step2).value = r.queries[0];
          const it = r.item;
          if (it) {
            // ფოტოზე ჩანს ტიპი და ფერი: ფორმაში ვაზუსტებთ
            if (it.subtype) item.subtype = it.subtype;
            if (it.category && $('#f_category', step2)) $('#f_category', step2).value = it.category;
            if (it.colors?.length) {
              item.color_visible = true;
              step2.querySelectorAll('.itemform [data-color]').forEach(x => x.setAttribute('aria-pressed', it.colors.includes(x.dataset.color)));
              step2.querySelectorAll('[data-qc]').forEach(x => x.setAttribute('aria-pressed', x.dataset.qc === it.colors[0]));
            }
            if (it.name && !$('#f_name', step2).value.trim()) $('#f_name', step2).value = it.name;
          }
          // ვიპოვეთ -> ნაპოვნი ფოტო; ვერა -> ნივთის საკუთარი ფოტო (მისგან დაიხატება)
          choice = candidates.length ? { kind: 'web', i: 0 } : { kind: 'own' };
          moreOpen = !candidates.length;
        } catch (e) { photoSearched = true; choice = { kind: 'own' }; $('#err2', step2).textContent = errText(e); }
        renderCands();
      };
      $('#own_cam', step2).onchange = $('#own_gal', step2).onchange = ownChange;
      const search = async (body, btn) => {
        if (btn) btn.disabled = true;
        $('#cands', step2).innerHTML = `<p><span class="spinner"></span> ${t('searching')}</p>`;
        try {
          const r = await api('POST', '/api/images/search', body);
          candidates = r.candidates;
          if (r.queries?.[0] && $('#iq', step2)) $('#iq', step2).value = r.queries[0];
          if (choice.kind !== 'own') choice = candidates.length ? { kind: 'web', i: 0 } : { kind: 'none' };
        } catch (e) { $('#err2', step2).textContent = errText(e); }
        finally { if (btn) btn.disabled = false; renderCands(); }
      };
      const go = $('#iqgo', step2);
      if (go) go.onclick = () => search({ q: $('#iq', step2).value, category: $('#f_category', step2).value, subtype: item.subtype }, go);
      // ფერის არჩევა: ფორმაშიც ინიშნება და ძებნა თავიდან იწყება ამ ფერით
      step2.querySelectorAll('[data-qc]').forEach(b => b.onclick = () => {
        const c = b.dataset.qc;
        step2.querySelectorAll('[data-qc]').forEach(x => x.setAttribute('aria-pressed', x === b));
        step2.querySelectorAll('.itemform [data-color]').forEach(x => x.setAttribute('aria-pressed', x.dataset.color === c));
        search({ category: $('#f_category', step2).value, brand: $('#f_brand', step2).value, brand_domain: item.brand_domain, barcode: item.barcode,
          article_code: item.article_code, subtype: item.subtype, color: c });
      });
    }
    $('#save', step2).onclick = async () => {
      const data = form.read(step2);
      if (!data.name) { $('#err2', step2).textContent = t('err_no_name'); return; }
      $('#save', step2).disabled = true;
      try {
        const body = { item: data, source: sample ? 'tutorial' : mode };
        // ფოტოს ბრაუზერი ამზადებს (public/pix/photo.js): ამცირებს და, თუ ნივთი ადამიანს აცვია, ჭრის
        let known = null; // AI-მ ფოტო უკვე შეამოწმა: ხატვისას იგივეს აღარ ვეკითხებით
        const prep = src => { known = null; return prepareGarmentPhoto(src, data, api, !!state.config.ai, g => { known = g; }); };
        if (sample) body.image = image;
        else if (!labelMode) body.image = await prep(image);
        else if (choice.kind === 'own') body.image = await prep(ownPhoto);
        else if (choice.kind === 'web' || choice.kind === 'sim') {
          const c = (choice.kind === 'sim' ? similar : candidates)[choice.i];
          // ინტერნეტის ფოტო მოდის ჩვენი სერვერის გავლით; დიდი თუ ვერ ჩამოვიდა, ძებნის სისტემის პატარა ასლი
          try { body.image = await prep(c.pimage); }
          catch (err) {
            if (err.code === 'rate_limited') throw err;
            try { body.image = await prep(c.pthumb); } catch { const e = new Error('image_download_failed'); e.code = 'image_download_failed'; throw e; }
          }
          if (!data.product_url && c.link) data.product_url = c.link;
        }
        const saved = (await api('POST', '/api/items', body)).item;
        if (itemsCached()) state.items = [saved, ...state.items.filter(i => i.id !== saved.id)];
        // ფოტო აქვს: მაშინვე ვიწყებთ პიქსელურ გადახატვას და შედეგს აქვე ვაჩვენებთ
        if (saved?.image_url || (saved && needsTplIcon(saved) && saved.icon_url)) drawNow(saved, known);
        else { toast(t('added')); location.hash = '#/wardrobe'; }
      } catch (e) { $('#err2', step2).textContent = errText(e); $('#save', step2).disabled = false; }
    };
    step2.scrollIntoView({ behavior: 'smooth' });
  }

  // დამატების ბოლო ნაბიჯი: ნივთი შენახულია, ვხატავთ პიქსელურად და ვაჩვენებთ
  async function drawNow(it, known) {
    const step2 = $('#step2', view);
    $('#step1', view).hidden = true;
    view.querySelector('.modes')?.setAttribute('hidden', '');
    const done = (ok) => {
      step2.innerHTML = `<div class="notice ${ok ? 'ok' : ''}">${t(ok ? 'drawn_ready' : 'drawn_failed')}</div>
        ${ok ? `<div class="drawn"><div class="ph" data-id="${it.id}">${photo(it)}</div><b>${esc(it.name)}</b></div>` : ''}
        <div class="row"><a href="#/wardrobe" class="btn">${t('to_wardrobe')}</a>
          <button class="secondary" id="addmore">${t('add_another')}</button></div>`;
      $('#addmore', step2).onclick = () => viewAdd(view);
    };
    step2.innerHTML = `<div class="drawn"><div class="ph drawing">${it.image_url ? `<img src="${esc(it.image_url)}" alt="">` : ''}</div>
      <p><span class="spinner"></span> ${t('drawing_now')}</p></div>`;
    step2.scrollIntoView({ behavior: 'smooth' });
    try {
      Object.assign(it, await makeItemIcon(it, apiFor(it, api), known));
      done(true);
    } catch { done(false); }
  }
}

// ---------- რედაქტირება ----------
async function viewEdit(view, id) {
  const items = (await api('GET', '/api/items')).items;
  if (!view.isConnected) return;
  const item = items.find(i => i.id === +id);
  if (!item) { location.hash = '#/wardrobe'; return; }
  const form = itemForm(item);
  view.innerHTML = `<div class="stack"><h1>${t('edit')}</h1><section class="card stack">
    ${item.image_url ? `<img src="${esc(item.image_url)}" alt="" style="max-height:240px;border-radius:10px;align-self:start">` : ''}
    ${form.html}<p class="error" id="err"></p>
    <div class="row"><button id="save">${t('save')}</button><a href="#/wardrobe" class="btn" style="background:none;color:var(--ink);border:1px solid var(--line)">${t('cancel')}</a></div>
  </section></div>`;
  form.bind(view);
  $('#save', view).onclick = async () => {
    const data = form.read(view);
    if (!data.name) { $('#err', view).textContent = t('err_no_name'); return; }
    $('#save', view).disabled = true;
    try {
      const saved = (await api('PATCH', `/api/items/${item.id}`, { item: data })).item;
      if (itemsCached()) state.items = state.items.map(i => (i.id === saved.id ? saved : i));
      toast(t('saved')); location.hash = '#/wardrobe'; }
    catch (e) { $('#err', view).textContent = errText(e); $('#save', view).disabled = false; }
  };
}

// ---------- გაშვება ----------
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}

async function start() {
  const boot = window.boot || {}; // index.html-ში უკვე გაგზავნილი მოთხოვნები
  const early = p => p && (() => p);
  state.dict = await (await (state.lang === 'ka' && boot.dict || fetch(`/i18n/${state.lang}.json`))).json();
  document.documentElement.lang = state.lang;
  applyT();
  setupTour({ state, t, esc, api, toast, reload: router, photo, loadItems });
  $('#help').title = t('tour_replay'); $('#help').setAttribute('aria-label', t('tour_replay'));
  $('#help').onclick = async () => { // ტუტორიალის თავიდან ნახვა
    try { await api('POST', '/api/tutorial', { active: true }); } catch (e) { toast(errText(e)); return; }
    state.user.tutorial = true;
    if (location.hash === '#/today') router(); else location.hash = '#/today';
  };
  $('#logout').onclick = async () => {
    await api('POST', '/api/logout').catch(() => {});
    forgetUser();
  };
  // უკვე გახსნილ გვერდზე დაჭერა (მაგ. „დამატება“ ნივთის დამატების შემდეგ): გვერდი თავიდან იხსნება
  document.querySelectorAll('.top a[href^="#/"]').forEach(a => a.addEventListener('click', () => {
    if (location.hash === a.getAttribute('href')) router();
  }));
  // ორივე ერთად (ადრე ერთმანეთის მერე)
  const [me, config] = await Promise.all([api('GET', '/api/me', null, early(boot.me)).catch(() => null), api('GET', '/api/config', null, early(boot.config)).catch(() => ({}))]);
  state.user = me?.user || null;
  state.config = config;
  window.addEventListener('hashchange', router);
  watchGarments();
  router();
  setTimeout(preloadPix, 3000);
}
start();
