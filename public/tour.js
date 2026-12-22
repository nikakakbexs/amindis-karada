// ტუტორიალი ახალი მომხმარებლისთვის: კაცუნა თვითონ აჩვენებს საიტს და სატესტო მაისურს ატვირთვინებს.
// მთლიანად ჩვეულებრივი კოდია, AI არ ირთვება: სატესტო მაისურის „ამოცნობის“ პასუხი აქვე წერია (SAMPLE).
// ნაბიჯი ან „შემდეგ“ ღილაკით გადადის, ან მაშინ, როცა მომხმარებელი განათებულ ადგილს დააჭერს და შედეგი გამოჩნდება.
import { SAMPLE_CHECK, sampleLook } from './tour-sample.js';

let deps = null;   // { state, t, esc, api, toast, reload, photo, loadItems } (app.js)
let run = null;    // მიმდინარე ტუტორიალი, null = გამორთულია
const $ = s => document.querySelector(s);
const route = () => (location.hash.split('/')[1] || 'today');
const testItem = () => deps.state.items.find(i => i.source === 'tutorial');
// სად გავჩერდით: გვერდი რომ დაიხუროს ან განახლდეს, იქიდან გრძელდება
const placeKey = () => `tour_${deps.state.user?.id}`;

export const setupTour = d => { deps = d; };
export const tourActive = () => !!run;

// სატესტო ნივთის ხატულას ბრაუზერი ხატავს; AI-სთან მისასვლელი კითხვები აქ ჩერდება
export const apiFor = (it, api) => it.source !== 'tutorial' ? api : async (method, url, body) => {
  if (url.endsWith('/icon/check')) return SAMPLE_CHECK;
  if (url.endsWith('/icon/redraw')) throw new Error('no_ai');
  return api(method, url, body);
};

// სატესტო ლუქი ახლანდელი ტემპერატურით (tour-sample.js). null = ამინდი ჯერ არ ვიცით
function look() {
  const { state, t } = deps, f = state.forecast;
  if (!f) return null;
  const temp = Math.round(f.current.temp), { kind, items } = sampleLook(temp, testItem());
  return { temp, kind: t(`tour_look_${kind}`), items: items.map(i => (i.key ? { ...i, name: t(`tour_item_${i.key}`) } : i)) };
}
// „ტანსაცმლის არჩევა“ ტუტორიალის დროს: სერვერის (და AI-ს) მაგივრად პასუხს აქედან იღებს (app.js dressUp)
export async function tourOutfits() {
  if (run?.step.id !== 'pick') return null;
  if (!testItem()) await deps.loadItems(); // გვერდი თავიდან გაიხსნა
  const l = look(), day = deps.state.forecast?.next24;
  if (!l) return null;
  await new Promise(ok => setTimeout(ok, 700));
  return { demo: l.items, by: 'rules', hints: { need_waterproof: day.rain_chance >= 50 && !['snow', 'heavy_snow'].includes(day.condition) },
    outfits: [{ item_ids: l.items.map(i => i.id), title: deps.t('tour_look_name', { kind: l.kind }), reason: deps.t('tour_look_reason', l) }] };
}

// ---------- ნაბიჯები ----------
// target: რა უნდა განათდეს (null = ჯერ არ ჩანს, ველოდებით); hit: რაზე შეიძლება დაჭერა; advance: როდის გადავიდეს შემდეგზე
// skip: ნაბიჯი საერთოდ არ გვჭირდება; vars: ტექსტში ჩასასმელი; extra: დამატებითი HTML ტექსტის ქვეშ
// save: აქედან გაგრძელდება გვერდის თავიდან გახსნისას; settle: რამდენი მწ დაველოდოთ ანიმაციას
const STEPS = [
  { id: 'welcome', route: 'today', save: true, modal: true, next: 'tour_start' },
  { id: 'weather', route: 'today', target: () => $('#wx .weather') && $('#wx'), next: 'tour_next', optional: () => $('#wx .error') },
  { id: 'man', route: 'today', target: () => $('#scene .pxman') && $('#scene .scene'), next: 'tour_next', optional: () => $('#wx .error') },
  { id: 'dress', route: 'today', target: () => $('#dress'), next: 'tour_next', optional: () => $('#wx .error') },
  { id: 'open_add', route: 'today', target: () => $('.top nav a[href="#/add"]'), hit: true, advance: () => route() === 'add' },
  { id: 'mode', route: 'add', save: true, target: () => $('.mode[data-m="photo"]'), hit: true,
    advance: () => $('.mode[data-m="photo"]')?.getAttribute('aria-pressed') === 'true' },
  { id: 'photo', route: 'add', target: sampleTile, hit: true, advance: () => $('#drop img') },
  { id: 'analyze', route: 'add', target: () => $('#analyze'), hit: true, advance: () => $('#step2 .spinner, #step2 #save') },
  { id: 'add', route: 'add', target: () => $('#step2 #save') && $('#step2'), hit: () => $('#step2 #save'),
    advance: () => $('#step2 .drawn') },
  { id: 'drawn', route: 'add', target: () => $('#step2 .drawn img.pixel, #step2 .drawn canvas') && $('#step2 .drawn'), next: 'tour_next',
    optional: () => $('#step2 a[href="#/wardrobe"]') && !$('#step2 .drawn') },
  { id: 'wear', route: 'wardrobe', save: true, target: () => testItem() && $('#scene .pxman') && $(`.item .ph[data-id="${testItem().id}"]`), hit: true,
    advance: () => $('.item.worn'), back: () => $('#items .item, #items .empty-note') && !testItem() && 'mode' },
  { id: 'worn', route: 'wardrobe', target: () => $('#scene .pxman.dressed') && $('#scene .scene'), next: 'tour_next', settle: 1500 },
  { id: 'look', route: 'wardrobe', modal: true, next: 'tour_look_btn', skip: () => !look(), vars: look,
    extra: () => `<div class="tour-look">${look().items.map(i => deps.photo(i)).join('')}</div>` },
  { id: 'pick', route: 'today', save: true, target: () => $('#scene .pxman') && $('#dress'), hit: true, optional: () => $('#wx .error'),
    advance: () => $('#dress:disabled') },
  { id: 'picked', route: 'today', target: () => $('#dressed .outfit') && $('#scene .scene'), next: 'tour_next', settle: 900,
    optional: () => $('#wx .error, #dressed .error') },
  { id: 'tip', route: 'today', modal: true, next: 'tour_next' },
  { id: 'finish', route: 'today', modal: true, next: 'tour_finish_btn' },
];

// ატვირთვის გვერდზე ვამატებთ სატესტო მაისურის ღილაკს (მხოლოდ ტუტორიალის დროს)
function sampleTile() {
  const step1 = $('#step1');
  if (!step1 || step1.hidden) return null;
  let b = $('#sample');
  if (!b) {
    b = document.createElement('button');
    b.type = 'button'; b.id = 'sample'; b.className = 'sample-tile';
    b.innerHTML = `<img src="/tour-tshirt.jpg" alt=""><span><b>${deps.t('tour_sample')}</b><span class="small">${deps.t('tour_sample_hint')}</span></span>`;
    b.onclick = () => step1.dispatchEvent(new CustomEvent('sample-photo'));
    step1.prepend(b);
  }
  return b;
}

// ---------- მსვლელობა ----------
export function startTour() {
  if (run) return;
  const saved = localStorage.getItem(placeKey());
  const i = Math.max(0, STEPS.findIndex(s => s.id === saved && s.save));
  const root = document.createElement('div');
  root.className = 'tour';
  root.innerHTML = '<div class="tour-hole" hidden></div><div class="tour-bubble" role="dialog" aria-live="polite" hidden></div>';
  document.body.appendChild(root);
  run = { root, hole: root.firstChild, bubble: root.lastChild, i: -1, shown: false };
  run.welcomed = new Promise(ok => { run.passWelcome = ok; });
  document.addEventListener('click', guard, true);
  run.timer = setInterval(tick, 120);
  const frame = () => { if (!run) return; place(); run.raf = requestAnimationFrame(frame); };
  go(i); frame();
}

// ბრაუზერის კითხვა მდებარეობაზე მისალმების შემდეგ უნდა გაჩნდეს, რომ ახალმა მომხმარებელმა იცოდეს, რატომ ეკითხებიან
export const afterWelcome = () => run?.welcomed;

export function stopTour() {
  if (!run) return;
  clearInterval(run.timer); cancelAnimationFrame(run.raf);
  document.removeEventListener('click', guard, true);
  run.root.remove(); $('#sample')?.remove();
  run.passWelcome();
  run = null;
}

// დასრულება ან გამოტოვება: სატესტო მაისური იშლება და ტუტორიალი აღარ გამოჩნდება
async function endTour(skipped) {
  localStorage.removeItem(placeKey());
  stopTour();
  const hadItem = !!testItem() || !!$('#dressed .outfit');
  deps.state.user.tutorial = false;
  deps.state.items = deps.state.items.filter(i => i.source !== 'tutorial');
  try { await deps.api('POST', '/api/tutorial', { active: false }); }
  catch { /* ინტერნეტი გაწყდა: შემდეგ გახსნაზე ისევ შევთავაზებთ */ }
  if (skipped) {
    deps.toast(deps.t('tour_skipped'));
    if (hadItem || route() === 'add') deps.reload();
  } else location.hash = '#/add';
}

function go(i) {
  while (STEPS[i]?.skip?.()) i++;
  if (i >= STEPS.length) { endTour(false); return; }
  const s = STEPS[i];
  if (i > 0) run.passWelcome();
  Object.assign(run, { i, step: s, shown: false, since: Date.now(), ready: 0, rect: '' });
  if (s.save) localStorage.setItem(placeKey(), s.id);
  if (route() !== s.route) location.hash = `#/${s.route}`;
  render(); tick();
}

function tick() {
  if (!run) return;
  if (!deps.state.user) { stopTour(); return; }
  const s = run.step;
  if (s.advance?.()) { go(run.i + 1); return; }
  if (route() !== s.route) { location.hash = `#/${s.route}`; return; } // სხვა გვერდზე გადავიდა: ვაბრუნებთ
  const back = s.back?.();
  if (back) { go(STEPS.findIndex(x => x.id === back)); return; }
  if (s.modal) { show(); return; }
  const el = s.target();
  if (!el) {
    if (s.optional?.()) { go(run.i + 1); return; } // მაგ. ამინდი ვერ ჩაიტვირთა
    if (run.shown) { run.shown = false; render(); }
    run.ready = 0;
    return;
  }
  // ველოდებით, სანამ გვერდი გაჩერდება, მერე ვანათებთ; ეკრანს გარეთაა -> გადავახვევთ
  run.ready ||= Date.now();
  if (Date.now() - run.ready < (s.settle ?? 150)) return;
  const r = el.getBoundingClientRect(), sig = `${Math.round(r.top)},${Math.round(r.height)}`;
  if (sig !== run.rect) { run.rect = sig; run.moves = (run.moves || 0) + 1; if (run.moves < 25) return; }
  run.moves = 0;
  if (!run.shown || !visible(r)) scrollTo(el, r);
  show();
}

const topBar = () => $('#top')?.getBoundingClientRect().height || 0;
const fits = r => r.height < innerHeight * .5;
const visible = r => (fits(r) ? r.top >= topBar() - 4 && r.bottom <= innerHeight + 4 : r.top < innerHeight * .4 && r.bottom > innerHeight * .5);
function scrollTo(el, r) {
  if (el.closest('.top')) return;
  const top = fits(r) ? r.top - Math.max(topBar() + 12, (innerHeight - r.height) / 3) : r.top - topBar() - 10;
  if (Math.abs(top) > 6) scrollBy({ top, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}

function show() {
  if (run.shown) return;
  run.shown = true; render();
  run.bubble.querySelector('.tour-next')?.focus({ preventScroll: true });
}

function render() {
  const { step: s, bubble, hole, shown, i } = run, { t, esc, state } = deps;
  hole.hidden = !shown || !!s.modal;
  run.root.classList.toggle('modal', shown && !!s.modal);
  run.root.classList.toggle('waiting', !shown);
  bubble.hidden = false;
  bubble.className = `tour-bubble${s.modal ? ' is-modal' : ''}`;
  bubble.removeAttribute('style');
  const skip = `<button type="button" class="tour-skip">${t('tour_skip')}</button>`;
  if (!shown) bubble.innerHTML = `<span class="spinner"></span>${skip}`; // ველოდებით: მხოლოდ გამოტოვების ღილაკი
  else {
    const bar = `<div class="tour-bar" role="progressbar" aria-valuemin="1" aria-valuemax="${STEPS.length}" aria-valuenow="${i + 1}"><i style="width:${(i + 1) / STEPS.length * 100}%"></i></div>`;
    const geo = s.id === 'welcome' && !state.coords && !localStorage.getItem('coords') ? `<p class="tour-geo small">📍 ${t('tour_geo')}</p>` : '';
    bubble.innerHTML = `${bar}<div class="tour-body"><span class="tour-face face-${state.user.figure || 'man'}" aria-hidden="true"></span>
      <div class="tour-text"><b>${esc(t(`tour_${s.id}_title`, { name: state.user.name }))}</b><p>${esc(t(`tour_${s.id}`, s.vars?.()))}</p>${geo}${s.extra?.() || ''}</div></div>
      <div class="tour-actions">${s.id === 'finish' ? '' : skip}
        ${s.next ? `<button type="button" class="tour-next">${t(s.next)}</button>` : ''}</div>`;
  }
  const sk = bubble.querySelector('.tour-skip'), nx = bubble.querySelector('.tour-next');
  if (sk) sk.onclick = () => endTour(true);
  if (nx) nx.onclick = () => go(run.i + 1);
}

// განათებული ადგილი და ბუშტი ყოველ კადრზე მიჰყვება ელემენტს (გადახვევა, ზომის შეცვლა)
function place() {
  const s = run.step;
  if (!run.shown || s.modal) return;
  const el = s.target(); if (!el) return;
  const { hole, bubble } = run, r = el.getBoundingClientRect(), pad = 6, gap = 14, W = innerWidth, H = innerHeight;
  const x = Math.max(4, r.left - pad), y = Math.max(4, r.top - pad);
  const right = Math.min(W - 4, r.right + pad), bottom = Math.min(H - 4, r.bottom + pad);
  Object.assign(hole.style, { left: `${x}px`, top: `${y}px`, width: `${Math.max(0, right - x)}px`, height: `${Math.max(0, bottom - y)}px` });
  hole.classList.toggle('tap', !!s.hit);
  const bw = bubble.offsetWidth, bh = bubble.offsetHeight;
  let bx = Math.min(W - bw - 12, Math.max(12, (x + right) / 2 - bw / 2)), by;
  if (H - bottom >= bh + gap + 8) by = bottom + gap;
  else if (y >= bh + gap + 8) by = y - gap - bh;
  else if (W - right >= bw + gap + 12) { bx = right + gap; by = Math.min(H - bh - 12, Math.max(12, (y + bottom - bh) / 2)); }
  else { // დიდი სცენა: ბუშტი ქვემოთ, კომპიუტერზე კუთხეში, რომ კაცუნა არ დაიფაროს
    by = H - bh - 12;
    if (W > 820) bx = Math.min(W - bw - 12, right - bw - 16);
    // დასაჭერი ღილაკი არასოდეს უნდა დაიფაროს (პატარა ეკრანი): ბუშტი ზემოთ ადის
    const h = s.hit && (s.hit === true ? el : s.hit())?.getBoundingClientRect();
    if (h && h.bottom > by && h.top < by + bh) by = topBar() + 12;
  }
  bubble.style.left = `${bx}px`; bubble.style.top = `${by}px`;
}

// სანამ ნაბიჯი ნაჩვენებია, დაჭერა მხოლოდ განათებულ ღილაკზე მუშაობს
function guard(e) {
  if (!run?.shown || run.root.contains(e.target)) return;
  const s = run.step, hit = s.hit === true ? s.target() : s.hit?.();
  if (hit?.contains(e.target)) return;
  e.preventDefault(); e.stopPropagation();
}
