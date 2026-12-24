// ONUS! Digital — interfaz (menús, preparación, partida, IA, PWA)
import * as E from './engine.js';
import * as AI from './ai.js';
import * as R from './render.js';
import * as F from './fort.js';
import * as NET from './net.js';
const { Core, T, K, M, G } = E;
import { C, U, alive, leadership, genUnit, genOf, genActive, genDown, hasAb, movePoints, attackStats, defStats, moralValue, inRadius } from './core.js';
import * as SFX from './sfx.js';
import * as CP from './campaign.js';

const $ = (q, r = document) => r.querySelector(q);
const $$ = (q, r = document) => [...r.querySelectorAll(q)];
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const LS = { get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } }, del(k) { try { localStorage.removeItem(k); } catch { } } };

export const ABIL = {
  cuadro: ['Cuadro', 'Formación: contra caballería +2/+2; no puede moverse mientras se mantiene.'],
  maniobrables: ['Maniobrables', 'Puede cambiar de formación y ampliar/acortar con movimiento normal, y cargar ese turno.'],
  terror: ['Terror', 'Quien combata contra ella chequea moral siempre, con −1.'], jabalinas: ['Jabalinas', 'Se beneficia del evento «¡Lanzad Jabalinas!».'],
  embestir: ['Embestir', 'Al cargar contra infantería: +1/+1 y ataque prioritario en el primer ataque.'], profesionales: ['Profesionales', 'Repite una vez cada dado que saque 1.'],
  mortal: ['Mortal', 'Cada 6 al herir en melé causa 2 heridas.'], muro: ['Muro de escudos', 'Formación: +1/+1 de defensa; movimiento reducido pero puede cargar.'],
  precision: ['Precisión', 'Si no se movió, cada 6 al herir con proyectiles causa doble daño.'], atletas: ['Atletas', '+1 de movimiento (F) al cargar.'],
  lanceros: ['Lanceros', '+1/+1 en ataque contra monturas.'], romboidales: ['Romboidales', 'Como punta de flecha, más un giro libre gratis por movimiento.'],
  hostigadores: ['Hostigadores', 'Maniobran y disparan con movimiento normal; pueden fraccionar el movimiento.'], montaneses: ['Montañeses', 'Sin penalización en terreno inclinado o montañoso.'],
  montaraces: ['Montaraces', 'Sin penalización en bosques.'], impetuosas: ['Impetuosas', 'Cargan obligatoriamente si hay un enemigo a distancia de carga.'],
  anfibios: ['Anfibios', 'Cruzan ríos como si fueran vados.'], firmeza: ['Firmeza', 'Se rompen pero nunca huyen salvo que tú lo decidas.'],
  complementarias: ['Complementarias', 'Unidad principal y auxiliar que actúan conjuntamente.'], bravura: ['Bravura', '+1/+1 de ataque y −1/−1 de defensa (activable).'],
  falange: ['Falange', 'Formación: lanceros, +1/+1 de ataque, combate prioritario; movimiento reducido pero puede cargar.'], sarissas: ['Sarissas', 'Como lanceros; en falange ataca sin réplica.'], punta: ['Punta de flecha', 'Formación: +1/+1 al cargar (se pierde tras el primer combate).']
};
const PHASE_ICO = { activation: ['🂠', 'Activación'], movement: ['👣', 'Movimiento'], shooting: ['🏹', 'Disparo'], skirmish: ['🌀', 'Hostigadores'], combat: ['⚔', 'Combate'], flight: ['💨', 'Huida'], end: ['⏳', 'Fin de turno'] };
const EVICO = { att: '⚔', def: '🛡', bow: '🏹' };
const FNAME = { muro: 'Muro de escudos', falange: 'Falange', cuadro: 'Cuadro', punta: 'Punta de flecha', romb: 'Romboidales' };
const FACTIONS = ['Romanos', 'Partos', 'Dacios', 'Germanos', 'Sármatas', 'Celtas', 'Persas', 'Espartanos', 'Griegos', 'Atenienses', 'Macedonios', 'Cartagineses'];

const spd = () => (A.settings?.speed ?? 1) * (A.settings?.slow ? 2 : 1);
const A = { D: null, s: null, cfg: null, view: null, timer: null, busy: false, anim: {}, ui: {}, seat: 0, vsAI: true, level: 'medium', speed: 1, weights: null, rawLen: 0, saveKey: 'onus_save_v1', ready: false };
let setup = null;
let SCEN = null; let HISTD = {};
async function loadHist() { try { HISTD = await fetch('data/hist.json').then(r => r.json()); } catch { HISTD = {}; } return HISTD; }
async function loadScen() { await loadHist(); if (!SCEN) { try { SCEN = await fetch('data/scenarios.json').then(r => r.json()); } catch { SCEN = []; } } return SCEN; }
function applyScenario(S, sc) {
  S.scen = sc.id; S.points = sc.points || 1000; S.victory = sc.victory || 'bajas'; S.terrain = !!sc.terrain; S.river = !!sc.river; S.defenses = !!sc.defenses; S.atalayas = !!sc.atalayas;
  S.scRules = [sc.ra && { faction: sc.a[0], ...sc.ra }, sc.rb && { faction: sc.b[0], ...sc.rb }]; S.mul = sc.mul || [1, 1]; S.lims = sc.lims || null;
  { const ec = sc.eng ? CP.engineCfg({ ...sc.eng }) : {}; S.events = ec.events || null; S.march = ec.march ?? null; S.deploySeq = ec.deploySeq ?? null; S.lead = ec.lead || null; S.auto = ec.auto || null; S.placeTerrain = ec.placeTerrain || null; S.zoneSet = ec.zoneSet || null; S.lakes = ec.lakes || null; }
  S.fort = !!sc.fort; if (sc.fort) S.fortCfg = { ...F.FORT_DEFAULT, ...sc.fort }; S.first = sc.first ?? null; S.ffa = false;
  if (S.players.length !== 2) S.players.length = 2;
  [sc.a, sc.b].forEach((x, i) => { const p = S.players[i]; if (x) { p.faction = x[0]; p.gen = x[1]; p.gen2 = ''; } p.team = i; p.novato = false; p.vet = {}; });
  S.players.forEach(p => autoFill(p, limOf(p)));
  if (sc.hist && HISTD[sc.hist]) { const H = HISTD[sc.hist]; S.cunits = [0, 1].map(o => H.sides[o].flatMap(e => Array(e[1]).fill(e[0]))); S.exp = S.cunits.map(l => l.map(() => ({ vet: 0, hero: false }))); S.hist = [0, 1].map(o => H.sides[o].map(e => ({ card: e[0], n: e[1], row: e[2], al: e[3] }))); } else { S.cunits = null; S.exp = null; S.hist = null; }
}

// ---------------- Arranque ----------------
async function boot() {
  const [units, generals, actions] = await Promise.all(['units', 'generals', 'actions'].map(n => fetch(`data/${n}.json`).then(r => r.json())));
  A.D = E.makeData({ units, generals, actions });
  try { A.trained = await fetch('data/ai_weights.json').then(r => r.ok ? r.json() : null).catch(() => null); } catch { A.trained = null; }
  A.settings = LS.get('onus_settings', { speed: 1, trail: true, zones: false }); document.body.classList.toggle('big', !!A.settings.big);
  A.view = new R.View($('#board')); R.setRedraw(() => A.draw && A.draw());
  SFX.configure({ sound: A.settings.sound !== false, volume: A.settings.volume ?? 0.6, haptics: A.settings.haptics !== false });
  document.addEventListener('pointerdown', (e) => { if (e.target.closest && e.target.closest('.btn,.icon-btn,.seg button,.ucard button')) SFX.play('click'); }, true);
  bindMenu(); bindGame(); showMenu();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
  initLayout();
  window.addEventListener('offline', () => toast('Sin conexión: puedes seguir jugando', 3000)); window.addEventListener('online', () => toast('Conexión recuperada', 1800));
  window.addEventListener('resize', () => { if (A.s && !$('#screen-game').hidden) { A.view.resize(); redraw(); } });
  A.ready = true;
  if (location.hash === '#demo') demoStart();
}
function show(id) { for (const sc of $$('.screen')) sc.hidden = sc.id !== id; }
function showMenu() {
  if (A.online) { try { A.online.link?.close(); } catch { } A.online = null; }
  show('screen-menu'); $('#m-cont').disabled = !LS.get(A.saveKey, null);
  const lr = LS.get('onus_learn', null);
  $('#m-foot').textContent = lr ? `La IA ha aprendido de ${lr.games} partidas · ${lr.aiWins} victorias de la IA` : 'La IA aprende de tus partidas';
}
function bindMenu() {
  $('#m-new').onclick = () => openSetup();
  $('#m-cont').onclick = () => { const st = LS.get(A.saveKey, null); if (!st) return; if (st.meta?.online) { A.online = { link: null, role: st.meta.online.role, seat: st.meta.online.seat, q: Promise.resolve(), n: 0 }; startFromState(st.s, st.meta); reconnectModal(); } else startFromState(st.s, st.meta); };
  $('#m-import').onclick = () => importModal();
  $('#m-online').onclick = () => onlineModal();
  $('#m-camp').onclick = () => campModal();
  $('#m-rules').onclick = () => rulesModal(); if ($('#m-docs')) $('#m-docs').onclick = () => docsModal();
  $('#m-settings').onclick = () => settingsModal();
}
function modal(html, opts = {}) { const m = $('#modal'); m.innerHTML = `<div class="mbox">${html}</div>`; m.hidden = false; if (opts.dismiss) m.onclick = (e) => { if (e.target === m) closeModal(); }; else m.onclick = null; return m; }
function closeModal() { const m = $('#modal'); m.hidden = true; m.innerHTML = ''; }
function toast(msg, ms = 2600) { const t = $('#toast'); const d = document.createElement('div'); d.textContent = msg; t.appendChild(d); while (t.children.length > 4) t.firstChild.remove(); setTimeout(() => d.remove(), ms); }

function quickGuide() {
  modal(`<h3>Guía rápida de ONUS!</h3><div style="font-size:13.5px;line-height:1.45">
  <p><b>Objetivo:</b> eliminar al enemigo, hacerle abandonar (bajas &gt; 50% y chequeo de Liderazgo 2d6 fallido) o matar a su General.</p>
  <p><b>Turno (7 fases):</b> 1 Activación (juegas órdenes de tu mano) · 2 Movimiento · 3 Disparo · 4 Hostigadores · 5 Combate · 6 Huida · 7 Fin de turno (robas carta).</p>
  <p><b>Movimiento:</b> normal (hasta M UD, giros de hasta 90° cuestan 1 UD), marcha forzada (×2, sin cargar ni disparar; te atacan como por la retaguardia) o reducido (mitad). Toca una unidad activa para ver sus movimientos.</p>
  <p><b>Dados:</b> impactar = dado + Ataque &gt; Esquiva; herir = dado + Fuerza &gt; Armadura. 6 siempre acierta, 1 siempre falla. Flanco −1/−1 y −1 moral; retaguardia −2/−2 y −2 moral.</p>
  <p><b>Moral:</b> 1d6 &gt; Moral = fallo (1 siempre pasa). Rota → huye si falla otra vez. Cada herida −1 moral; cada 3 heridas −1/−1 de ataque.</p>
  <p><b>Eventos:</b> en cada disparo o combate se levanta un evento aleatorio; después el atacante y el defensor pueden jugar un evento de su mano.</p>
  <p><b>Rastro del rival:</b> 👁 muestra en sombra lo que hizo el rival en su último turno (movimientos, disparos, combates, bajas).</p>
  </div><div class="btns"><button class="btn" id="qg-full">📚 Reglamento completo</button><button class="btn gold" id="qg-ok">Cerrar</button></div>`, { dismiss: true });
  $('#qg-ok').onclick = closeModal; $('#qg-full').onclick = () => rulesModal();
}


// ---------------- FAQ contextual: reglas que aplican a la acción en curso ----------------
const PH_SEC = { activation: /^1\. ?Fase de Activaci/i, movement: /^2\. ?Fase de Movimiento/i, skirmish: /^4\. ?Fase de Hostigadores/i, shooting: /^3\. ?Fase de Disparo/i, combat: /^5\. ?Fase de Combate/i, flight: /^6\. ?Fase de Huida/i, end: /^7\. ?Fase de Fin/i };
const PH_NAME = { activation: 'Fase de Activación', movement: 'Fase de Movimiento', skirmish: 'Fase de Hostigadores', shooting: 'Fase de Disparo', combat: 'Fase de Combate', flight: 'Fase de Huida', end: 'Fin de turno', deploy: 'Despliegue', general: 'General' };
function faqContext(a) { // devuelve { title, topics:[{t, re}], card? }
  const s = A.s, D = A.D; const topics = []; let title = PH_NAME[s.phase] || 'Acción'; let card = null; const add = (t, re) => topics.push({ t, re });
  let o = null, u = null;
  try {
    if (a && a.t === 'opt') { u = U(s, a.u); o = T.unitOptions(D, s, a.u).find(x => x.id === a.id); }
    else if (!a) { u = selUnit(); o = A.ui.preview && A.ui.preview.kind ? A.ui.preview : null; }
    if (a && a.t === 'order') { const ord = D.orders[K.cardOrder(D, a.card)]; if (ord) card = { name: ord.name, text: ord.text }; }
    else if (!a && A.ui.tool === 'order' && A.ui.orderName) { const ord = Object.values(D.orders).find(x => x.name === A.ui.orderName); if (ord) card = { name: ord.name, text: ord.text }; }
  } catch { }
  if (card) title = 'Carta: ' + card.name;
  const k = o?.kind;
  if (k === 'move' || k === 'free') {
    title = o.mode === 'forced' ? 'Marcha forzada' : o.mode === 'reduced' ? 'Movimiento reducido' : o.label === 'lateral' || o.label?.startsWith('giro libre') ? 'Movimiento en todas direcciones / giro libre' : 'Movimiento normal';
    if (o.mode === 'forced') add('Marcha forzada', /^MARCHA FORZADA$/); else if (o.mode === 'reduced') add('Movimiento reducido', /^MOVIMIENTO REDUCIDO$/); else if (k === 'free') { add('Movimiento en todas las direcciones', /^MOVIMIENTO EN TODAS LAS DIRECCIONES$/); add('Giro libre', /^GIRO LIBRE$/); } else add('Movimiento normal', /^MOVIMIENTO NORMAL$/);
    add('Atravesar unidades', /^ATRAVESAR UNIDADES:/); add('Solapamiento', /^SOLAPAMIENTO:/);
  } else if (k === 'charge') { title = 'Cargar'; add('Cargar', /^2\.c\. ?Cargar/i); if (o.wrap) add('Envolver al enemigo', /^ENVOLVER AL ENEMIGO$/); add('Cargar contra varias unidades', /^CARGAR CONTRA VARIAS UNIDADES$/); }
  else if (k === 'form') { title = 'Formación especial'; add('Adoptar o cambiar formación', /^ADOPTAR O CAMBIAR FORMACIÓN ESPECIAL$/); }
  else if (k === 'ext') { title = 'Ampliar / acortar formación'; add('Ampliar o acortar', /^AMPLIAR O ACORTAR LA FORMACIÓN$/); add('Reducir unidad ampliada', /^REDUCIR UNIDAD AMPLIADA$/); }
  else if (k === 'retire') { title = 'Retirarse'; add('Retirarse', /^RETIRARSE$/); }
  else if (k === 'fallback') { title = 'Replegarse'; add('Replegarse', /^REPLEGARSE$/); }
  else if (k === 'reloc') { title = 'Recolocar unidad trabada'; add('Recolocar', /^RECOLOCAR UNA UNIDAD TRABADA EN COMBATE$/); }
  else if (k === 'wrap') { title = 'Envolver al enemigo'; add('Envolver', /^ENVOLVER AL ENEMIGO$/); }
  else if (a?.t === 'shoot' || (!a && s.phase === 'shooting')) { title = 'Disparo'; add('Fase de Disparo', PH_SEC.shooting); add('Alcance', /^ALCANCE$/); add('Resolución del disparo', /^RESOLUCIÓN DEL DISPARO$/); }
  else if (a?.t === 'fight' || (!a && s.phase === 'combat')) { title = 'Combate'; add('Fase de Combate', PH_SEC.combat); add('Desarrollo del combate', /^DESARROLLO DEL COMBATE$/); add('Dados', /^DADOS$/); add('Daños', /^DAÑOS$/); }
  if (!topics.length && PH_SEC[s.phase] && !card) add(PH_NAME[s.phase], PH_SEC[s.phase]);
  if (card) add('Fase de Activación', PH_SEC.activation);
  if (a?.t === 'next' || a?.t === 'endTurn') { const key = a.t === 'endTurn' ? 'end' : s.phase; title = a.t === 'endTurn' ? 'Fin de turno' : 'Pasar de fase: ' + PH_NAME[s.phase]; topics.length = 0; add(PH_NAME[key], PH_SEC[key]); }
  return { title, topics, card };
}
function faqExtract(book, re) { // texto de la sección cuyo encabezado casa con re
  for (let pi = 4; pi < book.pages.length; pi++) {
    const lines = book.pages[pi].split('\n'); for (let i = 0; i < lines.length; i++) {
      const l = lines[i].trim(); if (l.length > 70 || !re.test(l)) continue;
      const out = []; let n = 0, pj = pi, li = i + 1, pages = [pi + 1];
      while (n < 1500) {
        if (li >= (book.pages[pj]?.split('\n').length ?? 0)) { pj++; li = 0; if (pj >= book.pages.length || pj > pi + 1) break; pages.push(pj + 1); }
        const cur = book.pages[pj].split('\n')[li++]?.trim() ?? ''; if (/^\d+$/.test(cur)) continue;
        if (out.length && (/^\d+\.[a-z0-9]*\.? ?[A-ZÁÉÍÓÚ]/.test(cur) && cur.length < 60 || (cur.length > 5 && cur.length < 46 && cur === cur.toUpperCase() && /[A-ZÁÉÍÓÚ]{4}/.test(cur) && !/:$/.test(cur)))) break;
        out.push(cur); n += cur.length;
      }
      const txt = out.join('\n').replace(/\n{2,}/g, '\n\n'); if (txt.length > 120) return { text: txt, page: pi + 1 };
    }
  }
  return null;
}
async function faqModal(ctx, back) {
  if (!RULES) { try { RULES = await fetch('data/rules.json').then(r => r.json()); } catch { toast('No se pudo cargar el reglamento'); return; } }
  const book = RULES[0];
  const secs = ctx.topics.map(tp => ({ t: tp.t, r: faqExtract(book, tp.re) }));
  const fmt = (t) => t.split(/\n\n+/).map(x => `<p style="margin:0 0 7px">${esc(x).replace(/\n/g, ' ')}</p>`).join('');
  modal(`<h3>❓ FAQ · ${esc(ctx.title)}</h3><div style="font-size:13.5px;line-height:1.45">
    ${ctx.card ? `<div class="card" style="margin-bottom:8px"><b>${esc(ctx.card.name)}</b><br>${esc(ctx.card.text || '')}</div>` : ''}
    ${secs.map(x => x.r ? `<div style="margin-bottom:10px"><div style="color:var(--gold2);font-size:12.5px;margin-bottom:3px">${esc(x.t)} · pág. ${x.r.page} <a href="#" data-pg="${x.r.page - 1}" style="color:var(--gold2)">abrir ›</a></div>${fmt(x.r.text)}</div>` : '').join('') || (ctx.card ? '' : '<p>No hay una sección específica; consulta el reglamento completo.</p>')}
  </div><div class="btns"><button class="btn" id="fq-full">📚 Reglamento</button><button class="btn gold" id="fq-ok">${back ? '◀ Volver' : 'Cerrar'}</button></div>`, { dismiss: !back });
  $$('[data-pg]').forEach(x => x.onclick = (e) => { e.preventDefault(); rulesModal({ b: 0, p: Number(x.dataset.pg), q: '' }); });
  $('#fq-full').onclick = () => rulesModal(); $('#fq-ok').onclick = () => { if (back) back(); else closeModal(); };
}
// ---------------- Reglamento completo consultable ----------------
let RULES = null;
const rState = { b: 0, p: 0, q: '' };

// ---------------- Visor de PDFs (reglas, solitario, terrenos, campaña) con desplegable y buscador ----------------
const DPACK = {};
async function docPage(d, p) {
  try {
    if (!DPACK[d.id]) DPACK[d.id] = fetch(`docs/${d.id}/pack.jpg`).then(r => r.arrayBuffer());
    const buf = await DPACK[d.id]; const a = d.offs[p - 1], b = d.offs[p];
    return URL.createObjectURL(new Blob([buf.slice(a, b)], { type: 'image/jpeg' }));
  } catch { delete DPACK[d.id]; return ''; }
}
let DOCS = null; const DTXT = {}; const dState = { d: 0, p: 1, q: '', zoom: 1 };
async function docsModal(jump) {
  if (!DOCS) { try { DOCS = await fetch('docs/index.json').then(r => r.json()); } catch { toast('No se pudieron cargar los documentos'); return; } }
  if (jump) Object.assign(dState, jump);
  const d = DOCS[dState.d]; if (!DTXT[d.id]) { try { DTXT[d.id] = await fetch(`docs/${d.id}/text.json`).then(r => r.json()); } catch { DTXT[d.id] = []; } }
  renderDocs();
}
function renderDocs() {
  const d = DOCS[dState.d]; const q = dState.q.trim().toLowerCase(); const words = q.split(/\s+/).filter(w => w.length > 1);
  const norm = (x) => x.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); const nw = words.map(norm);
  const hits = []; if (nw.length) for (const dd of DOCS) for (let i = 0; i < (DTXT[dd.id] || []).length; i++) { const tx = norm(DTXT[dd.id][i]); if (nw.every(w => tx.includes(w))) { const k = tx.indexOf(nw[0]); hits.push({ d: DOCS.indexOf(dd), p: i + 1, s: DTXT[dd.id][i].slice(Math.max(0, k - 40), k + 90) }); } }
  const n = d.pages; dState.p = Math.max(1, Math.min(n, dState.p));
  modal(`<div style="display:flex;flex-direction:column;gap:6px;max-height:88vh"><div style="display:flex;gap:6px;align-items:center"><select id="dc-sel" style="flex:1;min-width:0">${DOCS.map((x, i) => `<option value="${i}" ${i === dState.d ? 'selected' : ''}>${esc(x.name)} (${x.pages} pág.)</option>`).join('')}</select><button class="btn" id="dc-x">✕</button></div>
  <div style="display:flex;gap:6px"><input id="dc-q" type="search" placeholder="Buscar palabras en todos los PDF…" value="${esc(dState.q)}" style="flex:1;min-width:0"><button class="btn" id="dc-go">🔍</button></div>
  ${nw.length ? `<div style="max-height:22vh;overflow:auto;font-size:12px;border:1px solid var(--line,#444);border-radius:6px;padding:4px">${hits.length ? hits.slice(0, 60).map((h, i) => `<div data-h="${i}" style="padding:4px;cursor:pointer;border-bottom:1px solid #3333"><b>${esc(DOCS[h.d].name)} · p.${h.p}</b> — ${esc(h.s)}</div>`).join('') + (hits.length > 60 ? `<div style="padding:4px">… ${hits.length - 60} más</div>` : '') : '<div style="padding:4px">Sin resultados</div>'}</div>` : ''}
  <div style="display:flex;gap:6px;align-items:center;justify-content:center"><button class="btn" id="dc-pr">◀</button><span style="font-size:13px">Página <input id="dc-pg" type="number" min="1" max="${n}" value="${dState.p}" style="width:56px"> / ${n}</span><button class="btn" id="dc-nx">▶</button><button class="btn" id="dc-zm">🔎 ×${dState.zoom}</button></div>
  <div id="dc-view" style="overflow:auto;flex:1;min-height:40vh;background:#222;border-radius:6px"><img id="dc-img" alt="" style="width:${100 * dState.zoom}%;display:block"></div></div>`);
  docPage(d, dState.p).then(u => { const im = $('#dc-img'); if (im) im.src = u; });
  const go = (patch) => { Object.assign(dState, patch); renderDocs(); };
  $('#dc-x').onclick = closeModal; $('#dc-sel').onchange = (e) => docsModal({ d: Number(e.target.value), p: 1 });
  $('#dc-go').onclick = () => go({ q: $('#dc-q').value }); $('#dc-q').onkeydown = (e) => { if (e.key === 'Enter') go({ q: e.target.value }); };
  $('#dc-pr').onclick = () => go({ p: dState.p - 1 }); $('#dc-nx').onclick = () => go({ p: dState.p + 1 }); $('#dc-pg').onchange = (e) => go({ p: Number(e.target.value) || 1 });
  $('#dc-zm').onclick = () => go({ zoom: dState.zoom >= 3 ? 1 : dState.zoom + 1 });
  $$('[data-h]').forEach(x => x.onclick = () => { const h = hits[Number(x.dataset.h)]; docsModal({ d: h.d, p: h.p }); });
}
async function rulesModal(jump) {
  if (!RULES) { try { RULES = await fetch('data/rules.json').then(r => r.json()); } catch { toast('No se pudo cargar el reglamento'); return quickGuide(); } }
  if (jump) Object.assign(rState, jump);
  renderRules();
}
function renderRules() {
  const bk = RULES[rState.b]; const q = rState.q.trim().toLowerCase(); const hl = (t) => { let h = esc(t); if (q.length > 1) { const re = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/[<>&]/g, '.'), 'gi'); h = h.replace(re, (m) => `<mark>${m}</mark>`); } return h; };
  let body;
  if (q.length > 1) {
    const res = []; RULES.forEach((b, bi) => b.pages.forEach((t, pi) => { const low = t.toLowerCase(); let i = low.indexOf(q); let n = 0; while (i >= 0 && n < 2) { res.push({ bi, pi, sn: t.slice(Math.max(0, i - 50), i + 90).replace(/\s+/g, ' '), i }); n++; i = low.indexOf(q, i + 90); } }));
    body = `<p style="font-size:12.5px;color:var(--mut)">${res.length} resultado(s)</p>` + res.slice(0, 80).map(r => `<div class="rres" data-b="${r.bi}" data-p="${r.pi}" style="padding:8px 0;border-bottom:1px solid #fff2;cursor:pointer"><div style="font-size:11.5px;color:var(--gold2)">${esc(RULES[r.bi].title)} · pág. ${r.pi + 1}</div><div style="font-size:13px">…${hl(r.sn)}…</div></div>`).join('');
  } else {
    const paras = bk.pages[rState.p].split(/\n\n+/).map(x => `<p style="margin:0 0 9px">${esc(x).replace(/\n/g, ' ')}</p>`).join('');
    body = `<div style="font-size:14px;line-height:1.5">${paras}</div>`;
  }
  const toc = bk.toc.length ? `<select id="rl-toc" style="width:100%;margin:4px 0"><option value="">Índice…</option>${bk.toc.map(t => `<option value="${t.p}">${esc(t.t)} (pág. ${t.p + 1})</option>`).join('')}</select>` : '';
  modal(`<h3>📚 Reglamento</h3>
  <div class="seg" id="rl-b" style="margin-bottom:6px">${RULES.map((b, i) => `<button data-v="${i}" class="${i === rState.b ? 'on' : ''}">${esc(b.title)}</button>`).join('')}</div>
  <input id="rl-q" type="search" placeholder="Buscar en todo el reglamento…" value="${esc(rState.q)}" style="width:100%;margin:4px 0">${q.length > 1 ? '' : toc}
  <div id="rl-body" style="margin-top:8px">${body}</div>
  <div class="btns">${q.length > 1 ? '' : `<button class="btn" id="rl-prev" ${rState.p ? '' : 'disabled'}>◀</button><span style="align-self:center;font-size:13px">Pág. ${rState.p + 1} / ${bk.pages.length}</span><button class="btn" id="rl-next" ${rState.p < bk.pages.length - 1 ? '' : 'disabled'}>▶</button>`}<button class="btn" id="rl-quick">Guía rápida</button><button class="btn gold" id="rl-ok">Cerrar</button></div>`, { dismiss: true });
  $$('#rl-b button').forEach(x => x.onclick = () => { rState.b = Number(x.dataset.v); rState.p = 0; renderRules(); });
  const qi = $('#rl-q'); qi.onchange = () => { rState.q = qi.value; setTimeout(renderRules, 0); };
  qi.onkeydown = (e) => { if (e.key === 'Enter') qi.blur(); };
  if ($('#rl-toc')) $('#rl-toc').onchange = (e) => { if (e.target.value !== '') { rState.p = Number(e.target.value); renderRules(); } };
  if ($('#rl-prev')) { $('#rl-prev').onclick = () => { rState.p = Math.max(0, rState.p - 1); renderRules(); }; $('#rl-next').onclick = () => { rState.p = Math.min(bk.pages.length - 1, rState.p + 1); renderRules(); }; }
  $$('.rres').forEach(x => x.onclick = () => { rState.b = Number(x.dataset.b); rState.p = Number(x.dataset.p); rState.q = ''; renderRules(); });
  $('#rl-quick').onclick = () => quickGuide(); $('#rl-ok').onclick = closeModal;
}
function settingsModal() {
  const st = A.settings; const lr = LS.get('onus_learn', null);
  modal(`<h3>Ajustes</h3>
  <div class="card"><h3>Velocidad de la IA</h3><div class="seg" id="st-speed">${[['Rápida', 0.35], ['Normal', 1], ['Lenta', 1.8]].map(([n, v]) => `<button data-v="${v}" class="${st.speed === v ? 'on' : ''}">${n}</button>`).join('')}</div></div>
  <div class="card"><h3>Uso sin conexión</h3><p id="off-st" style="font-size:13px;color:var(--mut);margin:0">Comprobando…</p></div>
    <div class="card"><h3>Sonido y vibración</h3><label class="row"><input type="checkbox" id="st-sound" ${st.sound !== false ? 'checked' : ''}> Efectos de sonido</label><label class="row" style="margin-top:8px">Volumen <input type="range" id="st-vol" min="0" max="1" step="0.05" value="${st.volume ?? 0.6}" style="flex:1"></label><label class="row" style="margin-top:8px"><input type="checkbox" id="st-hap" ${st.haptics !== false ? 'checked' : ''}> Vibración (si el dispositivo la admite)</label></div>
  <div class="card"><h3>Confirmación</h3><label class="row"><input type="checkbox" id="st-confirm" ${st.confirm ? 'checked' : ''}> Confirmar mis acciones (resumen con Confirmar / Cancelar antes de ejecutar)</label></div>
  <div class="card"><h3>Ayudas visuales</h3><label class="row"><input type="checkbox" id="st-big" ${st.big ? 'checked' : ''}> Texto y cartas más grandes</label><label class="row"><input type="checkbox" id="st-cam" ${st.cam !== false ? 'checked' : ''}> La cámara sigue las acciones de la IA</label><label class="row"><input type="checkbox" id="st-trail" ${st.trail ? 'checked' : ''}> Mostrar el rastro del rival</label><label class="row"><input type="checkbox" id="st-zones" ${st.zones ? 'checked' : ''}> Mostrar zonas de despliegue</label></div>
  <div class="card"><h3>IA con autoaprendizaje</h3><p style="font-size:13px;color:var(--mut)">La IA difícil usa pesos entrenados por partidas contra sí misma y sigue ajustándose con tus partidas.${lr ? ` Partidas aprendidas: ${lr.games}.` : ''}${oppSummary()}${(() => { const h = LS.get('onus_hist', {}); return ['medium', 'hard'].filter(k => h[k]?.n).map(k => ` ${k === 'hard' ? 'Difícil' : 'Media'}: ${h[k].wins}/${h[k].n} victorias (últimas ${h[k].recent.length}: ${h[k].recent.reduce((a, b) => a + b, 0)}).`).join(''); })()}</p><button class="btn red" id="st-reset">Olvidar lo aprendido</button></div>
  <div class="card"><h3>Instalar como app</h3><p style="font-size:13px;color:var(--mut)">iPhone: Safari → Compartir → «Añadir a pantalla de inicio». Android/PC: menú del navegador → «Instalar aplicación».</p></div>
  <div class="btns"><button class="btn gold" id="st-ok">Cerrar</button></div>`);
  $$('#st-speed button').forEach(b => b.onclick = () => { st.speed = Number(b.dataset.v); LS.set('onus_settings', st); $$('#st-speed button').forEach(x => x.classList.toggle('on', x === b)); });
  $('#st-big').onchange = (e) => { st.big = e.target.checked; LS.set('onus_settings', st); document.body.classList.toggle('big', !!st.big); };
  $('#st-cam').onchange = (e) => { st.cam = e.target.checked; LS.set('onus_settings', st); };
  $('#st-trail').onchange = (e) => { st.trail = e.target.checked; LS.set('onus_settings', st); };
  offlineStatus();
  const sfxApply = () => { SFX.configure({ sound: st.sound !== false, volume: st.volume ?? 0.6, haptics: st.haptics !== false }); LS.set('onus_settings', st); };
  $('#st-sound').onchange = (e) => { st.sound = e.target.checked; sfxApply(); SFX.play('select'); };
  $('#st-vol').oninput = (e) => { st.volume = +e.target.value; sfxApply(); };
  $('#st-vol').onchange = () => SFX.play('turn');
  $('#st-hap').onchange = (e) => { st.haptics = e.target.checked; sfxApply(); };
  $('#st-confirm').onchange = (e) => { st.confirm = e.target.checked; LS.set('onus_settings', st); };
  $('#st-zones').onchange = (e) => { st.zones = e.target.checked; LS.set('onus_settings', st); };
  $('#st-reset').onclick = () => { LS.del('onus_learn'); LS.del('onus_w'); LS.del('onus_hist'); LS.del('onus_opp'); toast('IA restablecida'); };
  $('#st-ok').onclick = () => { closeModal(); showMenu(); };
}
async function offlineStatus() {
  const el = $('#off-st'); if (!el) return;
  try {
    if (!('caches' in window) || !navigator.serviceWorker) { el.textContent = 'Este navegador no permite guardar la app para uso sin conexión.'; return; }
    const list = await fetch('precache.json', { cache: 'no-store' }).then(r => r.json()).catch(() => null); const c = await caches.open('onus-' + (list?.v || '')); const have = (await c.keys()).length; const tot = list?.files.length || 0;
    el.textContent = list && have >= tot ? `✔ Lista para jugar sin conexión (${tot} archivos guardados).` : `Descargando para uso sin conexión… ${have}/${tot}. Mantén la app abierta con conexión hasta que termine.`;
  } catch { el.textContent = 'No se pudo comprobar el estado sin conexión.'; }
}

// ---------------- Partida en línea (WebRTC directo, sin servidor) ----------------
function copyBtn(id, getTxt) { $(id).onclick = async () => { try { await navigator.clipboard.writeText(getTxt()); toast('Código copiado'); } catch { toast('Selecciona el código y cópialo a mano'); } }; }
function onlineModal() {
  modal(`<h3>🌐 Jugar en línea</h3><p style="font-size:13px;color:var(--mut)">Conexión directa entre los dos dispositivos, sin servidor. Solo hay que pasarse un código una vez (por mensajería); luego se juega en tiempo real. Los dos tenéis que tener la app abierta.</p>
  <div class="btns" style="flex-direction:column;justify-content:stretch"><button class="btn big gold" id="ol-host">Crear partida (soy el anfitrión)</button><button class="btn big" id="ol-join">Unirme con un código</button><button class="btn" id="ol-x">Cancelar</button></div>`, { dismiss: true });
  $('#ol-x').onclick = closeModal; $('#ol-host').onclick = () => pairModal('host', false); $('#ol-join').onclick = () => pairModal('guest', false);
}
function newOnline(role) { if (A.online?.link) { try { A.online.link.close(); } catch { } } const prev = A.online || {}; A.online = { link: new NET.Link(), role, seat: prev.seat ?? (role === 'host' ? 0 : 1), q: Promise.resolve(), n: 0 }; const l = A.online.link; l.onmsg = (m) => { const o = A.online; o.q = o.q.then(() => onNetMsg(m)).catch(e => console.error(e)); }; l.onclose = () => { toast('Conexión perdida con el rival', 3500); if (A.s && !$('#screen-game').hidden && !A.s.over) reconnectModal(); }; return l; }
function reconnectModal() { modal(`<h3>🔌 Sin conexión con el rival</h3><p style="font-size:13px;color:var(--mut)">La partida se conserva. Volved a intercambiar un código para continuar donde estabais.</p><div class="btns"><button class="btn" id="rc-x">Seguir sin conexión (solo ver)</button><button class="btn gold" id="rc-go">Reconectar</button></div>`);
  $('#rc-x').onclick = closeModal; $('#rc-go').onclick = () => pairModal(A.online.role, true); }
async function pairModal(role, reconnect) {
  const link = newOnline(reconnect ? A.online.role : role); const o = A.online;
  const connected = () => {
    if (reconnect) { if (role === 'host') { NET.pack(JSON.stringify(stripMemo(A.s))).then(code => link.send({ t: 'sync', s: code })); closeModal(); toast('Reconectado'); tick(); } else modal(`<h3>✔ Conectado</h3><p style="font-size:13px;color:var(--mut)">Esperando que el anfitrión sincronice la partida…</p>`); return; }
    if (role === 'host') { modal(`<h3>✔ Conectado con tu rival</h3><p style="font-size:13px;color:var(--mut)">Ahora configura la partida (ejércitos, puntos, opciones) y pulsa «Empezar». Tu rival jugará con el ejército que le asignes.</p><div class="btns"><button class="btn gold" id="ol-cfg">Configurar partida</button></div>`); $('#ol-cfg').onclick = () => { closeModal(); openSetup(); setup.vs = 'local'; setup.online = true; setup.players.forEach(p => p.ctl = 'human'); setup.players[1].name = 'Invitado'; renderSetup(); toast('Partida en línea: 2 jugadores', 3000); }; }
    else modal(`<h3>✔ Conectado con el anfitrión</h3><p style="font-size:13px;color:var(--mut)">Esperando a que configure y empiece la partida…</p>`);
  };
  link.onopen = connected;
  if (role === 'host') {
    modal(`<h3>🌐 Crear partida</h3><p style="font-size:13px;color:var(--mut)">Generando código…</p>`);
    let code; try { code = await link.host(); } catch (e) { return modal(`<h3>Error</h3><p>Este navegador no permite conexión directa.</p><div class="btns"><button class="btn gold" onclick="document.getElementById('modal').hidden=true">Cerrar</button></div>`); }
    modal(`<h3>🌐 Crear partida</h3><p style="font-size:13px;color:var(--mut)"><b>1.</b> Envía este código a tu rival:</p><textarea id="ol-off" readonly rows="4" style="width:100%;background:var(--bg3);color:var(--ink);border:1px solid var(--line);border-radius:8px;font:11px monospace">${code}</textarea><div class="btns"><button class="btn" id="ol-cp">📋 Copiar</button>${navigator.share ? '<button class="btn" id="ol-sh">Compartir</button>' : ''}</div>
      <p style="font-size:13px;color:var(--mut);margin-top:10px"><b>2.</b> Pega aquí el código de respuesta que te devuelva:</p><textarea id="ol-ans" rows="4" style="width:100%;background:var(--bg3);color:var(--ink);border:1px solid var(--line);border-radius:8px;font:11px monospace"></textarea><div class="btns"><button class="btn" id="ol-x">Cancelar</button><button class="btn gold" id="ol-go">Conectar</button></div><p id="ol-st" style="font-size:12.5px;color:var(--gold2);margin:6px 0 0"></p>`);
    copyBtn('#ol-cp', () => $('#ol-off').value); if ($('#ol-sh')) $('#ol-sh').onclick = () => navigator.share({ text: $('#ol-off').value }).catch(() => { });
    $('#ol-x').onclick = () => { link.close(); A.online = null; closeModal(); };
    $('#ol-go').onclick = async () => { try { $('#ol-st').textContent = 'Conectando…'; await link.acceptAnswer($('#ol-ans').value); setTimeout(() => { if (!link.up && $('#ol-st')) $('#ol-st').textContent = 'Sigue sin conectar: comprueba que el código de respuesta es el último y que tu rival no lo ha cerrado. Algunas redes (4G, empresa) bloquean la conexión directa.'; }, 15000); } catch (e) { $('#ol-st').textContent = 'Código de respuesta no válido'; } };
  } else {
    modal(`<h3>🌐 Unirme</h3><p style="font-size:13px;color:var(--mut)"><b>1.</b> Pega el código que te envió el anfitrión:</p><textarea id="ol-off" rows="4" style="width:100%;background:var(--bg3);color:var(--ink);border:1px solid var(--line);border-radius:8px;font:11px monospace"></textarea><div class="btns"><button class="btn" id="ol-x">Cancelar</button><button class="btn gold" id="ol-go">Generar respuesta</button></div><div id="ol-r"></div>`);
    $('#ol-x').onclick = () => { link.close(); A.online = null; closeModal(); };
    $('#ol-go').onclick = async () => { try { $('#ol-go').disabled = true; const ans = await link.join($('#ol-off').value); $('#ol-r').innerHTML = `<p style="font-size:13px;color:var(--mut);margin-top:10px"><b>2.</b> Devuelve este código al anfitrión y espera:</p><textarea id="ol-ans" readonly rows="4" style="width:100%;background:var(--bg3);color:var(--ink);border:1px solid var(--line);border-radius:8px;font:11px monospace">${ans}</textarea><div class="btns"><button class="btn" id="ol-cp">📋 Copiar</button>${navigator.share ? '<button class="btn" id="ol-sh">Compartir</button>' : ''}</div><p style="font-size:12.5px;color:var(--gold2)">Esperando conexión…</p>`; copyBtn('#ol-cp', () => $('#ol-ans').value); if ($('#ol-sh')) $('#ol-sh').onclick = () => navigator.share({ text: $('#ol-ans').value }).catch(() => { }); } catch (e) { $('#ol-go').disabled = false; toast('Código no válido'); } };
  }
}
async function onNetMsg(m) {
  const o = A.online; if (!o) return;
  if (m.t === 'start' || m.t === 'sync') {
    const s = JSON.parse(await NET.unpack(m.s)); const seat = m.t === 'start' ? m.seat : o.seat; o.seat = seat; closeModal(); A.seat = seat;
    startFromState(s, { vsAI: true, level: 'remote', seat, online: { role: o.role, seat } }); return;
  }
  if (m.t === 'needsync') { if (o.role === 'host' && A.s) o.link.send({ t: 'sync', s: await NET.pack(JSON.stringify(stripMemo(A.s))) }); return; }
  if (m.t === 'act' && A.s) {
    A.remoteApply = true; let ok = false; try { ok = act(m.a, true); } finally { A.remoteApply = false; }
    if (!ok || NET.hashState(A.s) !== m.h) { toast('Resincronizando partida…', 1800); if (o.role === 'host') o.link.send({ t: 'sync', s: await NET.pack(JSON.stringify(stripMemo(A.s))) }); else o.link.send({ t: 'needsync' }); }
    tick();
  }
}

function importModal() {
  modal(`<h3>Importar partida</h3><p style="font-size:13px;color:var(--mut)">Pega el código de partida que te ha enviado tu rival (menú ☰ → «Copiar código»).</p><textarea id="imp" rows="6" style="width:100%;background:var(--bg3);color:var(--ink);border:1px solid var(--line);border-radius:10px;padding:8px"></textarea><div class="btns"><button class="btn" id="imp-c">Cancelar</button><button class="btn gold" id="imp-ok">Importar</button></div>`);
  $('#imp-c').onclick = closeModal;
  $('#imp-ok').onclick = async () => { try { const code = $('#imp').value.trim(); const st = await decodeState(code); closeModal(); startFromState(st.s, st.meta); } catch (e) { toast('Código no válido'); } };
}
async function encodeState() {
  const s = stripMemo(A.s); const payload = JSON.stringify({ s, meta: { vsAI: A.vsAI, level: A.level, seat: A.seat } });
  if (window.CompressionStream) { const cs = new Blob([payload]).stream().pipeThrough(new CompressionStream('gzip')); const buf = new Uint8Array(await new Response(cs).arrayBuffer()); let bin = ''; buf.forEach(b => bin += String.fromCharCode(b)); return 'ONUS2:' + btoa(bin); }
  return 'ONUS1:' + btoa(unescape(encodeURIComponent(payload)));
}
async function decodeState(code) {
  if (code.startsWith('ONUS1:')) return JSON.parse(decodeURIComponent(escape(atob(code.slice(6)))));
  const bin = atob(code.slice(6)); const buf = Uint8Array.from(bin, c => c.charCodeAt(0)); const ds = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip')); return JSON.parse(await new Response(ds).text());
}

// ---------------- Campaña ----------------
let CAMPS = null;
async function loadCamps() { await loadHist(); if (!CAMPS) { try { CAMPS = await fetch('data/campaigns.json').then(r => r.json()); } catch { CAMPS = []; } } await loadScen(); return CAMPS; }
function campState() { return LS.get('onus_camp', null); }
function campSides(c, sc, other) { const aHero = c.hero.includes(sc.a[0]); const bHero = c.hero.includes(sc.b[0]); let side = aHero ? 0 : 1; if (aHero && bHero) side = 0; return other ? 1 - side : side; }
async function campModal() {
  const cs = await loadCamps(); if (c2State()) return campHub(); const st = campState(); const cur = st && cs.find(c => c.id === st.id && !c.official);
  if (cur) {
    const sc = (SCEN || []).find(x => x.id === cur.battles[st.idx]);
    const done = st.idx >= cur.battles.length;
    modal(`<h3>🚩 ${esc(cur.name)}</h3><p style="font-size:13px;color:var(--mut)">${esc(cur.desc)}</p><div style="margin:8px 0">${cur.battles.map((b, i) => { const s2 = (SCEN || []).find(x => x.id === b); const r = st.res[i]; return `<div class="row" style="justify-content:space-between;padding:4px 0"><span>${i + 1}. ${esc(s2.name)}</span><span>${r === 'w' ? '🏆 Victoria' : r === 'l' ? '💀 Derrota' : i === st.idx ? '▶ Siguiente' : '—'}</span></div>`; }).join('')}</div>
      <p style="font-size:13px">Victorias: ${st.res.filter(x => x === 'w').length} · Derrotas: ${st.res.filter(x => x === 'l').length}${st.novato ? ' · Refuerzos de veteranía (+25 % de puntos) tras la derrota' : ''}</p>
      ${done ? `<p style="font-weight:700;text-align:center">${st.res.filter(x => x === 'w').length * 2 >= cur.battles.length ? '¡Campaña ganada!' : 'Campaña perdida'}</p>` : `<p style="font-size:12.5px">${esc(sc.desc)}</p>`}
      <div class="btns"><button class="btn" id="cp-x">Cerrar</button><button class="btn" id="cp-del">Abandonar</button>${done ? '' : '<button class="btn gold" id="cp-go">Jugar batalla</button>'}</div>`);
    $('#cp-x').onclick = closeModal; $('#cp-del').onclick = () => { LS.del('onus_camp'); closeModal(); };
    if (!done) $('#cp-go').onclick = () => { closeModal(); startCampBattle(cur, st, sc); };
    return;
  }
  modal(`<h3>🚩 Modo campaña</h3><p style="font-size:13px;color:var(--mut)">Encadena batallas históricas con un mismo bando. Si pierdes una batalla, en la siguiente recibes +25 % de puntos (refuerzos) para poder remontar; la campaña se gana con la mayoría de victorias.</p>
    <div style="display:flex;flex-direction:column;gap:8px;margin:10px 0">${cs.filter(c => c.official).map(c => `<div class="card" style="margin:0"><b>🏅 ${esc(c.name)}</b><p style="font-size:12.5px;color:var(--mut);margin:4px 0">${esc(c.desc)} (${c.battles.length} batallas)</p><div class="btns">${c.sides.map((sd, i) => `<button class="btn gold" data-o2="${c.id}" data-s="${i}" data-m="1">${esc(sd.name)}</button>`).join('')}<button class="btn" data-o2="${c.id}" data-s="0" data-m="2">×2 pts (4 jugadores)</button></div></div>`).join('')}${cs.filter(c => !c.official).map(c => `<div class="card" style="margin:0"><b>${esc(c.name)}</b><p style="font-size:12.5px;color:var(--mut);margin:4px 0">${esc(c.desc)} (${c.battles.length} batallas)</p><div class="btns"><button class="btn gold" data-c="${c.id}" data-o="0">Como ${esc(c.hero[0])}</button><button class="btn" data-c="${c.id}" data-o="1">Bando contrario</button></div></div>`).join('')}</div><div class="btns"><button class="btn" id="cp-x">Cerrar</button></div>`);
  $('#cp-x').onclick = closeModal;
  $$('#modal [data-o2]').forEach(b => b.onclick = () => { const def = cs.find(c => c.id === b.dataset.o2); campNewOfficial(def, Number(b.dataset.s), Number(b.dataset.m)); });
  $$('#modal [data-c]').forEach(b => b.onclick = () => { LS.set('onus_camp', { id: b.dataset.c, other: b.dataset.o === '1', idx: 0, res: [], novato: false }); campModal(); });
}
function startCampBattle(c, st, sc0) {
  const sc = JSON.parse(JSON.stringify(sc0)); const side = campSides(c, sc, st.other);
  openSetup(); const S = setup; applyScenario(S, sc);
  S.camp = c.id; S.vs = 'ai';
  S.players.forEach((p, i) => { p.ctl = i === side ? 'human' : 'ai'; p.name = i === side ? 'Jugador 1' : 'Rival'; p.novato = i === side && !!st.novato; autoFill(p, limOf(p)); });
  renderSetup(); toast('Campaña: ' + sc.name);
}
function campRecord(win) {
  const st = campState(); if (!st) return; st.res[st.idx] = win ? 'w' : 'l'; st.novato = !win; st.idx++; LS.set('onus_camp', st);
}

// ---------------- Campañas oficiales (libro de campañas) ----------------
function c2State() { return LS.get('onus_camp2', null); }
function c2Save(st) { LS.set('onus_camp2', st); }
const sideRules = (bat, side, st) => { const r = side === 0 ? bat.ra : bat.rb; return { faction: CAMP_DEF.sides[side].faction, factions: CAMP_DEF.sides[side].factions, ...(r || {}), avail: CP.availMap(st, side) }; };
let CAMP_DEF = null;
const CAMP_ID = () => c2State()?.id;
function ptsOfList(ids, gen) { const base = ids.reduce((a, id) => a + A.D.units[id].cost, 0); return Math.round(base * (1 + (A.D.gens[gen]?.pct || 0) / 100)); }
function countsHtml(counts, pool, plus) { return pool.map(u => { const n = counts[u.id] || 0; return `<div class="row" style="justify-content:space-between;padding:3px 0;border-bottom:1px solid var(--line,#0002)"><span style="flex:1;font-size:13px">${esc(u.name)} <small style="color:var(--mut)">(${esc(u.faction)} · ${u.cost})</small></span><span><button class="btn" data-q="${u.id}" data-d="-1">−</button> <b style="display:inline-block;min-width:22px;text-align:center">${n}</b> <button class="btn" data-q="${u.id}" data-d="1">＋</button></span></div>`; }).join(''); }
async function campNewOfficial(def, human, mult) {
  CAMP_DEF = def; const st = CP.newCampaign(def, human, null); st.mult = mult; st.level = 'medium';
  const pts = def.start ? def.start[human] * mult : 0; const fac = def.sides[human].factions;
  const pool = A.D.list.filter(u => fac.includes(u.faction) && !A.D.units[u.id].art || fac.includes(u.faction) && /balista|onagro|scorpion/i.test(u.name) === false);
  const counts = {}; const tmp = { rng: (Math.random() * 1e9) >>> 0 };
  const fill = () => { Object.keys(counts).forEach(k => delete counts[k]); if (!pts) return; E.autoArmy(A.D, tmp, def.sides[human].faction, pts, 'sine-nomine', { factions: fac }).forEach(id => counts[id] = (counts[id] || 0) + 1); };
  fill();
  const draw = () => {
    const tot = Object.entries(counts).reduce((a, [id, n]) => a + n * A.D.units[id].cost, 0);
    modal(`<h3>🚩 ${esc(def.name)} — tu ejército de campaña (${esc(def.sides[human].name)})</h3><p style="font-size:12.5px;color:var(--mut)">${pts ? `Ejército secreto de hasta ${pts} puntos. Todas las unidades son normales al inicio; irás ganando veteranía, héroes y bajas durante la campaña. Podrás reclutar más cartas de las que existen en el mazo, pero en una batalla solo usas las que permita el juego.` : 'En esta campaña tu ejército lo fija cada batalla.'}</p>
      <div class="army-sum"><span class="pill ${tot > pts ? 'bad' : ''}">${tot} / ${pts} pts</span><button class="btn" id="ca-auto">🎲 Auto</button><button class="btn" id="ca-clear">Vaciar</button></div>
      <div style="max-height:46vh;overflow:auto;margin:8px 0">${countsHtml(counts, pool)}</div>
      <div class="btns"><button class="btn" id="ca-x">Cancelar</button><button class="btn gold" id="ca-ok">Empezar campaña</button></div>`);
    $('#ca-x').onclick = closeModal; $('#ca-auto').onclick = () => { fill(); draw(); }; $('#ca-clear').onclick = () => { Object.keys(counts).forEach(k => delete counts[k]); draw(); };
    $$('#modal [data-q]').forEach(b => b.onclick = () => { const id = b.dataset.q; const n = Math.max(0, (counts[id] || 0) + Number(b.dataset.d)); if (n) counts[id] = n; else delete counts[id]; const sc = $('#modal div[style*=overflow]').scrollTop; draw(); $('#modal div[style*=overflow]').scrollTop = sc; });
    $('#ca-ok').onclick = () => {
      const t = Object.entries(counts).reduce((a, [id, n]) => a + n * A.D.units[id].cost, 0);
      if (t > pts) return toast('El ejército supera los ' + pts + ' puntos'); if (pts && t < 300) return toast('Reúne al menos 300 puntos');
      const mine = Object.entries(counts).flatMap(([id, n]) => Array(n).fill(id)); const rnd = Math.random; const fpts = def.start ? def.start[1 - human] * mult : 0; const foe = fpts ? E.autoArmy(A.D, { rng: (rnd() * 1e9) >>> 0 }, def.sides[1 - human].faction, fpts, 'sine-nomine', { factions: def.sides[1 - human].factions }) : [];
      const armies = [[], []]; armies[human] = mine; armies[1 - human] = foe;
      const s2 = CP.newCampaign(def, human, armies); s2.mult = mult; s2.level = 'medium'; c2Save(s2); closeModal(); campHub();
    };
  };
  draw();
}
async function campHub() {
  const cs = await loadCamps(); const st = c2State(); if (!st) return campModal(); const def = cs.find(c => c.id === st.id); CAMP_DEF = def;
  const D = A.D; const me = st.human; const bat = st.over ? null : CP.battleAt(def, st, D);
  const armyRows = (side) => { const m = {}; st.army[side].forEach(u => { const k = u.card + '|' + (u.vet || 0) + '|' + (u.hero ? 1 : 0); m[k] = (m[k] || 0) + 1; }); return Object.entries(m).map(([k, n]) => { const [c, v, h] = k.split('|'); return `<div style="display:flex;justify-content:space-between;font-size:12.5px"><span>${esc(D.units[c].name)}${v > 0 ? ` <b>${['', 'V', 'É'][v]}</b>` : ''}${h === '1' ? ' ★' : ''}</span><span>×${n}</span></div>`; }).join(''); };
  const hist = def.battles.map((b, i) => { const h = st.hist.find(x => x.node === i); return `<div class="row" style="justify-content:space-between;padding:3px 0"><span>${esc(b.name)}</span><span>${h ? (h.winner === me ? '🏆' : '💀') + ` ${h.vp[me]}–${h.vp[1 - me]} PV` : i === st.node && !st.over ? '▶' : '—'}</span></div>`; }).join('');
  const myArmy = CP.armyCost(D, st.army[me]), n0 = st.army[me].length;
  if (st.over) {
    const o = st.over; const mine = o.winner === me;
    modal(`<h3 style="text-align:center">${mine ? '🏆' : '💀'} ${CP.KIND_NAME[o.kind]} ${mine ? 'para ti' : 'del rival'}</h3><p style="text-align:center">${esc(o.why)}</p><div>${hist}</div><p style="text-align:center">Puntos de victoria: ${st.vp[me]} (tú) – ${st.vp[1 - me]} (rival) · Batallas ganadas ${st.wins[me]}–${st.wins[1 - me]}</p><div class="btns" style="justify-content:center"><button class="btn gold" id="ch-del">Cerrar campaña</button></div>`);
    $('#ch-del').onclick = () => { LS.del('onus_camp2'); closeModal(); }; return;
  }
  modal(`<h3>🚩 ${esc(def.name)}</h3><p style="font-size:12.5px;color:var(--mut)">Tú: ${esc(def.sides[me].name)}${st.mult > 1 ? ' · puntos ×' + st.mult : ''} · PV ${st.vp[me]}–${st.vp[1 - me]} · Ejército: ${n0} unidades (${myArmy} pts)</p>
    <div style="margin:6px 0">${hist}</div>
    <div class="card" style="margin:6px 0"><b>${esc(bat.name)}</b>${def.mode === 'ladder' && st.hist.length ? ` <span class="pill">Ventaja: ${bat.col === 'L' ? def.sides[0].name : bat.col === 'R' ? def.sides[1].name : 'ninguna'}</span>` : ''}<p style="font-size:12.5px;margin:4px 0">${esc(bat.desc || '')}</p>
    ${bat.choose ? `<p style="font-size:12.5px;margin:4px 0">Puntos de la batalla (a elegir): <select id="ch-pick">${[...Array((bat.choose[1] - bat.choose[0]) / 100 + 1).keys()].map(i => bat.choose[0] + i * 100).map(v => `<option value="${v}" ${v * (st.mult || 1) === bat.lims[0] ? 'selected' : ''}>${v * (st.mult || 1)}</option>`).join('')}</select></p>` : ''}<p style="font-size:12px;color:var(--mut);margin:2px 0">Puntos: ${esc(def.sides[0].name)} ${bat.lims[0]} · ${esc(def.sides[1].name)} ${bat.lims[1]} · Reemplazo (perdedor/ganador): ${bat.repl.map((r, i) => `${def.sides[i].name} ${r[0]}/${r[1]}`).join(' · ')}${bat.notes ? `<br><b>A mano:</b> ${esc(bat.notes)}` : ''}</p></div>
    ${CP.unusable(D, def, st, me).length ? `<p style="font-size:12.5px">⚠ ${CP.unusable(D, def, st, me).length} unidad(es) no podrán usarse en el resto de la campaña. <button class="btn gold" id="ch-sw">Sustituir</button></p>` : ''}
    <details><summary style="font-size:13px;cursor:pointer">Tu ejército de campaña</summary><div style="max-height:30vh;overflow:auto">${armyRows(me)}</div></details>
    <div class="btns"><button class="btn" id="ch-x">Cerrar</button><button class="btn" id="ch-del">Abandonar</button><button class="btn gold" id="ch-go">Preparar batalla</button></div>`);
  if ($('#ch-sw')) $('#ch-sw').onclick = () => swapModal(def, st);
  if ($('#ch-pick')) $('#ch-pick').onchange = e => { st.pick = Number(e.target.value); st.pickAt = st.hist.length; c2Save(st); campHub(); };
  $('#ch-x').onclick = closeModal; $('#ch-del').onclick = () => { LS.del('onus_camp2'); closeModal(); }; $('#ch-go').onclick = () => { const g = CP.grants(A.D, def, st, bat, Math.random); if (g) { c2Save(st); const nb = CP.battleAt(def, st, A.D); const lv = g.levy.map((l, i) => l.length ? `${def.sides[i].name}: ${l.length} unidad(es) de leva` : '').filter(Boolean).concat(g.give.map((l, i) => l.length ? `${def.sides[i].name}: +${l.length} unidad(es) fijas del libro` : '').filter(Boolean)); if (lv.length) { modal(`<h3>Refuerzos del libro</h3><p style="font-size:13px">${lv.map(esc).join('<br>')}</p><p style="font-size:12px;color:var(--mut)">Tu ejército de campaña no cubría lo que exige el escenario: las cartas que faltaban se añaden gratis.</p><div class="btns"><button class="btn gold" id="gr-ok">OK</button></div>`); $('#gr-ok').onclick = () => campPrep(def, st, nb); return; } campPrep(def, st, nb); } else campPrep(def, st, CP.battleAt(def, st, A.D)); };
}
function swapModal(def, st) {
  const D = A.D, me = st.human; const list = CP.unusable(D, def, st, me);
  modal(`<h3>Sustituir unidades no usables</h3><p style="font-size:12.5px">Puedes reemplazarlas por otras de igual o menor coste que sí admitan las batallas que quedan.</p>${list.map(u => { const ch = CP.swapChoices(D, def, st, me, u.uid); return `<div class="row" style="justify-content:space-between;gap:6px;padding:3px 0"><span style="font-size:13px">${esc(D.units[u.card].name)} (${D.units[u.card].cost})</span><select data-u="${u.uid}"><option value="">— mantener —</option>${ch.map(x => `<option value="${x.id}">${esc(x.name)} (${x.cost})</option>`).join('')}</select></div>`; }).join('')}<div class="btns"><button class="btn gold" id="sw-ok">Aceptar</button></div>`);
  $('#sw-ok').onclick = () => { $$('select[data-u]', $('#modal')).forEach(sel => { if (sel.value) CP.swapUnit(D, def, st, me, Number(sel.dataset.u), sel.value); }); c2Save(st); campHub(); };
}
function campPrep(def, st, bat) {
  const D = A.D; const me = st.human; const owner = bat.side.indexOf(me); const rules = sideRules(bat, me, st); const lim = bat.lims[me]; const gen = CP.genFor(st, bat.gens[me]);
  const pool = D.list.filter(u => (rules.avail[u.id] || 0) > 0); const counts = {}; const tmp = { rng: (Math.random() * 1e9) >>> 0 };
  const fill = () => { Object.keys(counts).forEach(k => delete counts[k]); (bat.give && bat.give[me] ? bat.give[me].slice() : E.autoArmy(D, tmp, def.sides[me].faction, lim, gen, rules)).forEach(id => counts[id] = (counts[id] || 0) + 1); };
  fill();
  const draw = () => {
    const ids = Object.entries(counts).flatMap(([id, n]) => Array(n).fill(id)); const val = ptsOfList(ids, gen); const vio = E.checkRules(D, ids, rules);
    modal(`<h3>⚔ ${esc(bat.name)} — elige tus unidades</h3><p style="font-size:12.5px;color:var(--mut)">General: ${esc(bat.gname[me])}${gen !== bat.gens[me] ? ' (el titular murió: Sine nomine)' : ''} · ${esc(D.gens[gen]?.name || '')} +${D.gens[gen]?.pct || 0}% · Solo unidades disponibles de tu ejército de campaña.</p>
      <div class="army-sum"><span class="pill ${val > lim ? 'bad' : ''}">${val} / ${lim} pts</span><span class="pill">${ids.length} unidades</span><button class="btn" id="cp-auto">🎲 Auto</button><button class="btn" id="cp-clear">Vaciar</button></div>
      ${vio.length ? `<p style="color:#d86a5f;font-size:12.5px">${vio.map(esc).join(' · ')}</p>` : ''}
      <div style="max-height:44vh;overflow:auto;margin:8px 0">${pool.map(u => { const n = counts[u.id] || 0; const have = rules.avail[u.id]; const vets = st.army[me].filter(x => x.card === u.id && !x.hurt).map(x => ['', 'V', 'É'][x.vet || 0] + (x.hero ? '★' : '')).filter(Boolean).join(' '); return `<div class="row" style="justify-content:space-between;padding:3px 0"><span style="flex:1;font-size:13px">${esc(u.name)} <small style="color:var(--mut)">(${u.cost}) disp. ${have}${vets ? ' · ' + vets : ''}</small></span><span><button class="btn" data-q="${u.id}" data-d="-1">−</button> <b style="display:inline-block;min-width:22px;text-align:center">${n}</b> <button class="btn" data-q="${u.id}" data-d="1">＋</button></span></div>`; }).join('')}</div>
      <div class="btns"><button class="btn" id="cp-x">Volver</button><button class="btn gold" id="cp-go">¡A la batalla!</button></div>${(bat.hist || []).length ? `<p style="font-size:12.5px;margin:8px 0 2px">Despliegue histórico del libro (opcional; ambos ejércitos y posiciones del libro, sin usar tu ejército):</p><div class="btns">${bat.hist.map(k => `<button class="btn" data-hist="${k}">${esc((HISTD[k] || {}).title || k)}</button>`).join('')}</div>` : ''}`);
    $('#cp-x').onclick = () => campHub(); $('#cp-auto').onclick = () => { fill(); draw(); }; $('#cp-clear').onclick = () => { Object.keys(counts).forEach(k => delete counts[k]); draw(); };
    $$('#modal [data-q]').forEach(b => b.onclick = () => { const id = b.dataset.q; const n = (counts[id] || 0) + Number(b.dataset.d); if (n < 0 || n > rules.avail[id]) return; if (n) counts[id] = n; else delete counts[id]; const bx = $('#modal div[style*=overflow]'); const sc = bx.scrollTop; draw(); $('#modal div[style*=overflow]').scrollTop = sc; });
    $$('#modal [data-hist]').forEach(b => b.onclick = () => { closeModal(); campStart(def, st, bat, [], b.dataset.hist); });
    $('#cp-go').onclick = () => {
      if (!ids.length) return toast('Elige al menos una unidad'); if (val > lim) return toast(`El ejército supera los ${lim} puntos`); if (vio.length) return toast(vio[0] + ' (regla de la batalla)');
      closeModal(); campStart(def, st, bat, ids);
    };
  };
  draw();
}
function campStart(def, st, bat, myIds, histKey) {
  const D = A.D; const me = st.human; const sidesOrder = bat.side; const units = [], exp = [], gens = [], names = []; const histE = [];
  for (let o = 0; o < 2; o++) {
    const side = sidesOrder[o]; const gen = CP.genFor(st, bat.gens[side]); gens.push(gen);
    let ids = side === me ? myIds : E.autoArmy(D, { rng: (Math.random() * 1e9) >>> 0 }, def.sides[side].faction, bat.lims[side], gen, sideRules(bat, side, st));
    if (histKey && HISTD[histKey]) { const ent = HISTD[histKey].sides[side]; const cards = ent.flatMap(e => Array(e[1]).fill(e[0])); units.push(cards); exp.push(cards.map(() => ({ vet: 0, hero: false }))); histE[o] = ent.map(e => ({ card: e[0], n: e[1], row: e[2], al: e[3] })); continue; }
    const picked = CP.pickUids(st, side, ids); const pu = CP.toPlayerUnits(picked); units.push(pu.units); exp.push(pu.exp);
  }
  openSetup(); const S = setup; S.vs = 'ai'; S.level = st.level || 'medium'; S.points = bat.points; S.victory = 'bajas'; S.terrain = !!bat.terrain || !!bat.river || !!bat.defenses; S.river = (bat.river > 1 ? bat.river : !!bat.river); S.defenses = !!bat.defenses; S.atalayas = !!bat.atalayas;
  S.fort = !!bat.fort; S.fortCfg = bat.fort ? { ...F.FORT_DEFAULT, ...bat.fort } : undefined; S.first = bat.first ?? null;
  S.players = [0, 1].map(o => { const side = sidesOrder[o]; return { faction: def.sides[side].faction, gen: gens[o], gen2: '', units: {}, name: side === me ? 'Tú' : 'Rival (' + def.sides[side].name + ')', tab: 'fac', team: o, ctl: side === me ? 'human' : 'ai', vet: {} }; });
  S.cunits = units; S.exp = exp; S.hist = histKey ? histE : null; S.cityGate = CP.engineCfg(bat).cityGate ?? null; S.march = CP.engineCfg(bat).march ?? null; { const ec = CP.engineCfg(bat); S.lead = ec.lead || null; S.auto = ec.auto || null; S.deckEnd = ec.deckEnd || null; S.genDeath = ec.genDeath || null; S.deploySeq = ec.deploySeq != null ? ec.deploySeq : null; S.events = ec.events || null; S.placeTerrain = ec.placeTerrain || null; S.unitZone = ec.unitZone || null; S.zoneTrim = ec.zoneTrim || null; S.zoneSet = ec.zoneSet || null; S.lakes = ec.lakes || null; S.dism = ec.dism || null; S.dismWall = ec.dismWall || null; } S.camp2Key = st.id + ':' + st.hist.length;
  A.camp2 = true; A.camp2Bat = bat; startNew(S);
}
async function campAfterBattle(s) {
  const st = c2State(); if (!st) return false; const cs = await loadCamps(); const def = cs.find(c => c.id === st.id); if (!def) return false; CAMP_DEF = def; const bat = A.camp2Bat || CP.battleAt(def, st, A.D); A.camp2 = false; A.camp2Bat = null;
  const w = s.over.winner; const winSide = bat.side[w]; const me = st.human;
  // ascenso a elección del jugador vencedor (libro de campañas): popup con las unidades que pueden ascender
  let promoPick; { const opts = winSide === me ? CP.promoOptions(A.D, st, s, bat, winSide) : []; if (opts.length > 2) promoPick = await new Promise(res => { const sel = new Set(); const dr = () => { modal(`<h3>🎖 Ascensos</h3><p style="font-size:13px">Como vencedor puedes ascender <b>2 unidades</b> (normal → veterana, veterana → élite). Elige cuáles (${sel.size}/2).</p><div style="max-height:44vh;overflow:auto">${opts.map(cu => `<div class="row" style="justify-content:space-between;padding:3px 0"><span style="font-size:13px">${esc(A.D.units[cu.card].name)} <small style="color:var(--mut)">${['normal → veterana', 'veterana → élite'][cu.vet || 0]}${cu.hero ? ' ★' : ''}</small></span><button class="btn ${sel.has(cu.uid) ? 'gold' : ''}" data-p="${cu.uid}">${sel.has(cu.uid) ? '✓ Elegida' : 'Elegir'}</button></div>`).join('')}</div><div class="btns"><button class="btn gold" id="pr-ok" ${sel.size === 2 ? '' : 'disabled'}>Ascender</button></div>`); $$('#modal [data-p]').forEach(b => b.onclick = () => { const id = Number(b.dataset.p); if (sel.has(id)) sel.delete(id); else if (sel.size < 2) sel.add(id); dr(); }); $('#pr-ok').onclick = () => { closeModal(); res([...sel]); }; }; dr(); }); }
  const r = CP.settle(A.D, def, st, s, bat, winSide, { why: s.over.why, promoPick });
  const rec = r.rec[me]; const D = A.D;
  // la IA repone de forma voraz
  CP.aiReplacements(D, st, 1 - me);
  const draw = () => {
    const pts = st.pending.repl[me]; const hurt = st.pending.rec[me].filter(x => !x.bought);
    const vpTxt = `PV: tú +${r.vp[me]} · rival +${r.vp[1 - me]} · Pérdidas (eliminadas, huidas y con 1–2 de vida): tú ${r.loss[me]} · rival ${r.loss[1 - me]}`;
    modal(`<h3>${winSide === me ? '🏆 Victoria' : '💀 Derrota'} — ${esc(bat.name)}</h3><p style="font-size:13px">${vpTxt}</p>
      ${r.promo.length ? `<p style="font-size:12.5px">Ascienden ${r.promo.length} unidad(es) del vencedor.</p>` : ''}${r.deadGen.some(Boolean) ? `<p style="font-size:12.5px">General caído: no podrá reutilizarse (Sine nomine).</p>` : ''}
      <p><b>Puntos de reemplazo: ${pts}</b> (no se acumulan)</p>
      <div style="max-height:34vh;overflow:auto">${hurt.map(x => { const c = x.state === 'hurt' ? CP.hurtCost(D, x) : CP.fullCost(D, x); return `<div class="row" style="justify-content:space-between;padding:3px 0"><span style="font-size:13px">${esc(D.units[x.card].name)} <small style="color:var(--mut)">${x.state === 'hurt' ? 'huida/diezmada (½)' : 'eliminada'}</small></span><button class="btn" data-r="${x.uid}" ${c > pts ? 'disabled' : ''}>Recuperar ${c}</button></div>`; }).join('') || '<p style="font-size:12.5px;color:var(--mut)">Sin bajas que reponer.</p>'}</div>
      <details><summary style="cursor:pointer;font-size:13px">Reclutar unidades nuevas (coste completo)</summary><div style="max-height:26vh;overflow:auto">${D.list.filter(u => def.sides[me].factions.includes(u.faction) && !D.units[u.id].art && u.cost <= pts).map(u => `<div class="row" style="justify-content:space-between;padding:2px 0"><span style="font-size:13px">${esc(u.name)}</span><button class="btn" data-n="${u.id}">+ ${u.cost}</button></div>`).join('')}</div></details>
      <div class="btns"><button class="btn gold" id="cr-ok">Continuar</button></div>`);
    $$('#modal [data-r]').forEach(b => b.onclick = () => { CP.buyReplacements(D, st, me, [{ uid: Number(b.dataset.r) }]); draw(); });
    $$('#modal [data-n]').forEach(b => b.onclick = () => { CP.buyReplacements(D, st, me, [{ card: b.dataset.n }]); draw(); });
    $('#cr-ok').onclick = () => { CP.endReplacements(st); const f = CP.advance(D, def, st); c2Save(st); closeModal(); showMenu(); campHub(); };
  };
  c2Save(st); draw(); return true;
}

// ---------------- Preparación ----------------
function poolFor(fac, gen) { const sar = A.D.gens[gen]?.fx === 'recruit_sarmatas'; return A.D.list.filter(u => u.faction === fac || u.faction === 'Mercenarios' || (sar && u.faction === 'Sármatas') || (fac === 'Romanos' && u.faction === 'Auxiliares Romanos')); }
function gensFor(fac) { const L = A.D.genList; return [...L.filter(g => g.faction === '*' || g.faction === fac), ...L.filter(g => g.faction === 'Mercenarios' && g.faction !== fac)]; } // los Generales mercenarios (Hidarnes, Sauromates I, Shimon, Espartaco) se contratan por cualquier facción (el libro no lo prohíbe; sus habilidades presuponen un ejército de otra facción)
function fortCostS() { return setup.fort && !(setup.ffa && setup.players.length > 2) ? F.fortCost(setup.fortCfg, Math.max(14, Math.round(14 * setup.points / 1000))) : { def: 0, atk: 0 }; }
function limOf(p) { const i = setup.players.indexOf(p); const fc = fortCostS(); const extra = i === 1 ? fc.def : i === 0 ? fc.atk : 0; return Math.max(150, limOf0(p) - extra); }
function rulesOf(p) { const i = setup.players.indexOf(p); const r = setup.scRules?.[i]; return r && r.faction === p.faction ? r : null; }
function limOf0(p) { const i0 = setup.players.indexOf(p); if (setup.lims && setup.lims[i0] && setup.scRules?.[i0]?.faction === p.faction) return setup.lims[i0]; const mates = setup.ffa && setup.players.length > 2 ? setup.players.length : Math.max(1, setup.players.filter(q => q.team === p.team).length); const base = Math.floor(setup.points / mates); const mul = setup.scRules?.[i0]?.faction === p.faction ? (setup.mul?.[i0] || 1) : 1; return Math.round(base * mul) + (p.novato ? Math.round(base * 0.25) : 0); }
function newPlayerCfg(fac, i) { const gs = gensFor(fac); return { faction: fac, gen: gs.find(g => g.id !== 'sine-nomine')?.id || 'sine-nomine', units: {}, name: 'Jugador ' + (i + 1), tab: 'fac', team: i % 2, ctl: i === 0 ? 'human' : 'ai' }; }
function setupValue(p) { const ids = Object.entries(p.units).flatMap(([id, q]) => Array(q).fill(id)); const base = Math.round(ids.reduce((a, id) => a + A.D.units[id].cost * (1 + [0, 0.3, 0.5][(p.vet || {})[id] || 0]), 0)); const pct = (A.D.gens[p.gen]?.pct || 0) + (A.D.gens[p.gen2]?.pct || 0); return { base, val: Math.round(base * (1 + pct / 100)), n: ids.length, ids }; }
function autoFill(p, pts) { const tmp = { rng: (Math.random() * 1e9) >>> 0 }; const ids = E.autoArmy(A.D, tmp, p.faction, pts, p.gen, rulesOf(p)); p.units = {}; ids.forEach(id => p.units[id] = (p.units[id] || 0) + 1); }
function refillAll() { setup.players.forEach(p => autoFill(p, limOf(p))); renderSetup(); }
function openSetup() {
  const f0 = FACTIONS[Math.floor(Math.random() * FACTIONS.length)]; const f1 = FACTIONS.filter(f => f !== f0)[Math.floor(Math.random() * (FACTIONS.length - 1))];
  setup = { vs: 'ai', level: 'medium', points: 1000, victory: 'bajas', players: [newPlayerCfg('Romanos', 0), newPlayerCfg('Dacios', 1)] };
  setup.players.forEach(p => autoFill(p, limOf(p))); setup.players[1].name = 'Rival';
  show('screen-setup'); renderSetup(); loadScen().then(renderSetup);
}
function setPlayerCount(n) {
  const S = setup; while (S.players.length < n) { const i = S.players.length; const fac = FACTIONS.find(f => f !== S.players[i - 1].faction) || 'Romanos'; const p = newPlayerCfg(i % 2 ? S.players[1].faction : S.players[0].faction, i); p.ctl = S.vs === 'ai' ? 'ai' : 'human'; S.players.push(p); }
  S.players.length = n; S.players.forEach((p, i) => { p.team = i % 2; p.name = (i === 1 && n === 2 && S.vs === 'ai') ? 'Rival' : 'Jugador ' + (i + 1); autoFill(p, limOf(p)); }); renderSetup();
}
function renderSetup() {
  const S = setup; const body = $('#setup-body');
  const plCol = (p, i) => {
    const lim = limOf(p); const v = setupValue(p); const over = v.val > lim; const ai = S.vs === 'ai' && p.ctl === 'ai'; const gens = gensFor(p.faction); const g = A.D.gens[p.gen];
    const pool = poolFor(p.faction, p.gen).filter(u => p.tab === 'fac' ? (u.faction === p.faction || (p.faction === 'Romanos' && u.faction === 'Auxiliares Romanos')) : (u.faction === 'Mercenarios' || (g?.fx === 'recruit_sarmatas' && u.faction === 'Sármatas')));
    return `<div class="card pcol" data-p="${i}"><h3><span class="dot" style="background:${R.COLORS[i].main}"></span>${esc(p.name)}${(S.players.length > 2 || p.team !== i % 2) && !S.ffa ? ` <button class="btn" data-a="team">Bando ${p.team + 1}</button>` : ''}${S.vs === 'ai' && S.players.length > 2 ? ` <button class="btn" data-a="ctl">${p.ctl === 'ai' ? '🤖 IA' : '🙂 Humano'}</button>` : ''}${ai ? ' <span class="pill">IA ' + ({ easy: 'fácil', medium: 'media', hard: 'difícil' })[S.level] + '</span>' : ''}</h3>
      <div class="row"><select data-k="faction">${FACTIONS.map(f => `<option ${f === p.faction ? 'selected' : ''}>${f}</option>`).join('')}</select>
      <select data-k="gen">${gens.map(gg => `<option value="${gg.id}" ${gg.id === p.gen ? 'selected' : ''}>${esc(gg.name)} (+${gg.pct}%)</option>`).join('')}</select></div>
      <div class="row"><select data-k="gen2"><option value="">General adicional: ninguno</option>${gens.filter(gg => gg.id !== p.gen && gg.id !== 'sine-nomine').map(gg => `<option value="${gg.id}" ${gg.id === p.gen2 ? 'selected' : ''}>+ ${esc(gg.name)} (+${gg.pct}%)</option>`).join('')}</select></div>
      <p style="font-size:12px;color:var(--mut);margin:6px 0">${esc(g?.text || '')} · Liderazgo ${g?.leadership} · Radio ${g?.radius}</p>
      <div class="army-sum"><span class="pill ${over ? 'bad' : ''}">${v.val} / ${lim} pts</span><label class="pill" title="General novato: +25% de puntos"><input type="checkbox" data-k="novato" ${p.novato ? 'checked' : ''}> Novato +25%</label><span class="pill">${v.n} unidades</span><button class="btn" data-a="auto">🎲 Auto</button><button class="btn" data-a="clear">Vaciar</button></div>
      <div class="bar"><i style="width:${Math.min(100, v.val / lim * 100)}%;${over ? 'background:#b9433a' : ''}"></i></div>
      ${ai ? '' : `<div class="seg" style="margin:8px 0"><button data-t="fac" class="${p.tab === 'fac' ? 'on' : ''}">${esc(p.faction)}</button><button data-t="mer" class="${p.tab === 'mer' ? 'on' : ''}">Mercenarios</button></div>
      <div class="ulist">${pool.map(u => `<div class="ucard" data-u="${u.id}"><img loading="lazy" src="img/u/${u.id}.webp" alt=""><span class="cost">${u.cost}</span>${p.units[u.id] ? `<span class="qty">${p.units[u.id]}</span>` : ''}<div class="nm">${esc(u.name)}</div><div class="st"><span>A${u.att[0]}/${u.att[1]} D${u.def[0]}/${u.def[1]}</span><span>M${u.moral} V${u.life}</span></div><div class="qb"><button data-q="-1">−</button>${p.units[u.id] ? `<button data-vet="1" title="Veterana +30% / Élite +50%">${['☆', 'V', 'É'][(p.vet || {})[u.id] || 0]}</button>` : ''}<button data-q="1">＋</button></div></div>`).join('')}</div>`}
      ${ai ? `<p style="font-size:12.5px;color:var(--mut)">El ejército de la IA se genera automáticamente con la facción elegida.</p>` : ''}</div>`;
  };
  const scs = SCEN || []; const cur = scs.find(x => x.id === S.scen); const cats = [...new Set(scs.map(x => x.cat))];
  body.innerHTML = `<div class="card"><h3>Escenario</h3><div class="row"><select id="sv-scen"><option value="">Personalizado</option>${cats.map(c => `<optgroup label="${c}">${scs.filter(x => x.cat === c).map(x => `<option value="${x.id}" ${S.scen === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</optgroup>`).join('')}</select></div>${cur ? `<p style="font-size:12.5px;color:var(--mut);margin:6px 0 0">${cur.oficial ? '🏅 ' : ''}${esc(cur.desc)}${cur.notes ? `<br><b>Reglas:</b> ${esc(cur.notes)}` : ''}${cur.first != null ? ` Empieza: ${esc(S.players[cur.first]?.name || '')}.` : ''}</p>` : ''}</div>
    <div class="card"><h3>Modo de juego</h3><div class="row"><div class="seg" id="sv-vs"><button data-v="ai" class="${S.vs === 'ai' ? 'on' : ''}">Contra la IA</button><button data-v="local" class="${S.vs === 'local' ? 'on' : ''}">2 jugadores (mismo dispositivo / por código)</button></div></div>
    ${S.vs === 'ai' ? `<div class="row" style="margin-top:8px"><span>Nivel:</span><div class="seg" id="sv-lv">${[['easy', 'Fácil'], ['medium', 'Medio'], ['hard', 'Difícil']].map(([k, n]) => `<button data-v="${k}" class="${S.level === k ? 'on' : ''}">${n}</button>`).join('')}</div></div>` : ''}
    <div class="row" style="margin-top:8px"><span>Puntos:</span><div class="seg" id="sv-pts">${[500, 750, 1000, 1500, 2000].map(v => `<button data-v="${v}" class="${S.points === v ? 'on' : ''}">${v}</button>`).join('')}</div></div>
    <div class="row" style="margin-top:8px"><span>Victoria:</span><div class="seg" id="sv-win"><button data-v="bajas" class="${S.victory === 'bajas' ? 'on' : ''}">Por bajas</button><button data-v="aniq" class="${S.victory === 'aniq' ? 'on' : ''}">Aniquilación</button><button data-v="gen" class="${S.victory === 'gen' ? 'on' : ''}">Muerte del General</button><button data-v="azar">🎲 Al azar</button></div></div></div>
    <div class="row" style="margin-top:8px"><span>Terreno:</span><div class="seg" id="sv-ter"><button data-v="0" class="${!S.terrain ? 'on' : ''}">Llano</button><button data-v="1" class="${S.terrain ? 'on' : ''}">Bosques, colinas y lagos</button></div></div>
    <details class="card opts" ${S.optsOpen ? 'open' : ''}><summary>Reglas opcionales <span class="badge">${['alwaysActive','noRandom','vis','river','defenses','atalayas','fort','reforzadas','dromedarios','flancos','linea','faseAliada','alternos','ffa','fog','soloArmy'].filter(k => S[k]).length || 'ninguna'}</span></summary><div class="row" style="flex-wrap:wrap;gap:8px;margin-top:10px">${[['alwaysActive', 'General siempre activado'], ['noRandom', 'Sin evento aleatorio'], ['vis', 'Visibilidad limitada'], ['river', 'Río con vado y puente'], ['defenses', 'Zanjas, barricadas y abrojos'], ['atalayas', 'Atalayas (torres neutrales)'], ['fort', 'Fortaleza (el rival defiende)'], ['reforzadas', 'Unidades reforzadas (+2 vidas)'], ['dromedarios', 'Dromedarios intimidantes'], ['flancos', 'Flancos protegidos'], ['linea', 'Avance en línea'], ...(S.players.length > 2 ? [['faseAliada', 'Turno aliado fase por fase'], ['alternos', 'Turnos alternos entre bandos'], ['ffa', 'Todos contra todos']] : []), ['fog', 'Niebla de guerra (6 UD)'], ...(S.vs === 'ai' ? [['soloArmy', 'Ejército IA según Modo Solitario']] : [])].map(([k, n]) => `<label class="pill" style="cursor:pointer"><input type="checkbox" data-opt="${k}" ${S[k] ? 'checked' : ''}> ${n}</label>`).join('')}</div></details>
    ${S.fort ? (() => { const fc = F.fortCost(S.fortCfg, Math.max(14, Math.round(14 * S.points / 1000))); const c = S.fortCfg; const sel = (k, opts) => `<select data-fk="${k}">${opts.map(([v, n]) => `<option value="${v}" ${String(c[k]) === String(v) ? 'selected' : ''}>${n}</option>`).join('')}</select>`; return `<div class="card" style="margin:8px 0"><h3>🏰 Fortaleza (compra de puntos)</h3><div class="row" style="flex-wrap:wrap;gap:6px">${sel('mat', [['madera', 'Madera'], ['piedra', 'Piedra (×2)']])}${sel('segs', [3, 4, 5, 6, 7].map(v => [v, v + ' tramos']))}${sel('towers', [0, 1, 2, 3, 4].map(v => [v, v + ' torres']))}${sel('siege', [[true, 'Con torre de asedio (100)'], [false, 'Sin torre de asedio']])}${sel('rams', [0, 1, 2, 3, 4, 5].map(v => [v, v + ' arietes (40)']))}</div><p style="font-size:12.5px;color:var(--mut);margin:6px 0 0">Defensor (Jugador 2): −${fc.def} pts de su ejército · Atacante (Jugador 1): −${fc.atk} pts · toda fortaleza lleva puerta · máx. 2 artillerías defensoras.</p></div>`; })() : ''}
    <div class="row" style="margin:8px 0"><span>Ejércitos / Generales:</span><div class="seg" id="sv-n">${[2, 3, 4, 5, 6].map(v => `<button data-v="${v}" class="${S.players.length === v ? 'on' : ''}">${v}</button>`).join('')}</div></div>
    ${S.players.length > 2 ? `<p style="font-size:12.5px;color:var(--mut)">Partida de ${S.players.length} Generales: cada uno con su ejército, mano de cartas y zona de despliegue (flanco). Los aliados juegan sus turnos seguidos. Los puntos de cada bando se reparten entre sus generales. En partidas de 3 o 5 jugadores, uno de ellos puede manejar dos generales.</p>` : ''}
    <div class="two">${S.players.map((p, i) => plCol(p, i)).join('')}</div>`;
  { const dt = body.querySelector('details.opts'); if (dt) dt.addEventListener('toggle', () => { S.optsOpen = dt.open; }); }
  { const sel = $('#sv-scen'); if (sel) sel.onchange = () => { const sc = (SCEN || []).find(x => x.id === sel.value); if (sc) applyScenario(S, sc); else { S.scen = ''; S.first = null; S.events = null; S.march = null; S.deploySeq = null; S.scRules = null; S.mul = null; S.lims = null; } renderSetup(); }; }
  $$('#sv-n button').forEach(b => b.onclick = () => setPlayerCount(Number(b.dataset.v)));
  $$('input[data-opt]').forEach(i => i.onchange = () => { S[i.dataset.opt] = i.checked; if (i.dataset.opt === 'fort') { S.fortCfg = S.fortCfg || { ...F.FORT_DEFAULT }; refillAll(); } if (i.dataset.opt === 'ffa') refillAll(); });
  $$('select[data-fk]').forEach(el => el.onchange = () => { const k = el.dataset.fk; const v = el.value; S.fortCfg[k] = k === 'mat' ? v : k === 'siege' ? v === 'true' : Number(v); refillAll(); });
  $$('#sv-ter button').forEach(b => b.onclick = () => { S.terrain = b.dataset.v === '1'; renderSetup(); });
  $$('#sv-vs button').forEach(b => b.onclick = () => { S.vs = b.dataset.v; S.players.forEach((p, i) => { if (S.vs === 'ai') { p.ctl = i === 0 ? 'human' : 'ai'; if (S.players.length === 2 && i === 1) p.name = 'Rival'; } else p.ctl = 'human'; }); if (S.vs === 'ai') autoFill(S.players[S.players.length - 1], limOf(S.players[S.players.length - 1])); renderSetup(); });
  $$('#sv-lv button').forEach(b => b.onclick = () => { S.level = b.dataset.v; renderSetup(); });
  $$('#sv-pts button').forEach(b => b.onclick = () => { S.points = Number(b.dataset.v); S.players.forEach(p => autoFill(p, limOf(p))); renderSetup(); });
  $$('#sv-win button').forEach(b => b.onclick = () => { if (b.dataset.v === 'azar') { const r = 1 + Math.floor(Math.random() * 6); S.victory = E.Core.soloVictoria(r); toast(`1d6 = ${r}: ${({ bajas: 'por bajas', aniq: 'por aniquilación total', gen: 'por muerte del General' })[S.victory]}`, 2600); } else S.victory = b.dataset.v; renderSetup(); });
  $$('.pcol').forEach(col => {
    const i = Number(col.dataset.p); const p = S.players[i];
    $$('[data-k=novato]', col).forEach(cb => cb.onchange = () => { p.novato = cb.checked; renderSetup(); });
    $$('select', col).forEach(sel => sel.onchange = () => { if (sel.dataset.k === 'faction') { p.faction = sel.value; p.gen2 = ''; p.gen = gensFor(p.faction).find(g => g.id !== 'sine-nomine')?.id || 'sine-nomine'; p.tab = 'fac'; autoFill(p, S.points); } else if (sel.dataset.k === 'gen2') p.gen2 = sel.value; else { p.gen = sel.value; if (p.gen2 === p.gen) p.gen2 = ''; } renderSetup(); });
    $$('[data-t]', col).forEach(b => b.onclick = () => { p.tab = b.dataset.t; renderSetup(); });
    $$('[data-a]', col).forEach(b => b.onclick = () => { const k = b.dataset.a; if (k === 'auto') autoFill(p, limOf(p)); else if (k === 'team') { p.team = 1 - p.team; if (!S.players.some(q => q.team === 0) || !S.players.some(q => q.team === 1)) p.team = 1 - p.team; S.players.forEach(q => autoFill(q, limOf(q))); } else if (k === 'ctl') p.ctl = p.ctl === 'ai' ? 'human' : 'ai'; else p.units = {}; renderSetup(); });
    $$('.ucard', col).forEach(card => { const id = card.dataset.u; $$('[data-vet]', card).forEach(b => b.onclick = (e) => { e.stopPropagation(); p.vet = p.vet || {}; p.vet[id] = ((p.vet[id] || 0) + 1) % 3; renderSetup(); }); $$('[data-q]', card).forEach(b => b.onclick = (e) => { e.stopPropagation(); const d = Number(b.dataset.q); const q = (p.units[id] || 0) + d; const max = Math.max(1, A.D.units[id].copies || 3); if (q < 0 || q > max) return; if (q === 0) delete p.units[id]; else p.units[id] = q; const sc = $('.ulist', col).scrollTop; renderSetup(); const nl = $$('.pcol')[i] && $('.ulist', $$('.pcol')[i]); if (nl) nl.scrollTop = sc; }); });
  });
}
$('#s-back').onclick = () => showMenu();
$('#s-start').onclick = () => {
  const S = setup; for (const p of S.players) { const v = setupValue(p); if (!v.n) { toast('Cada ejército necesita al menos una unidad'); return; } if (v.val > limOf(p)) { toast(`${p.name}: el ejército supera los ${limOf(p)} puntos`); return; } const vio = E.checkRules(A.D, v.ids, rulesOf(p)); if (vio.length) { toast(`${p.name}: ${vio[0]} (regla del escenario)`); return; } }
  startNew(S);
};

// ---------------- Nueva partida ----------------
function weightsFor(level) {
  const saved = LS.get('onus_w', {}); if (saved[level]) return saved[level];
  if (A.trained?.[level]) return { ...AI.DEFAULT_W, ...A.trained[level] };
  return { ...AI.DEFAULT_W };
}
function startNew(S) {
  const seed = (Math.random() * 4e9) >>> 0;
  const two = S.players.length === 2; const solo = S.vs === 'ai' && S.soloArmy && two ? E.soloArmy(A.D, { rng: seed }, S.players[1].faction, setupValue(S.players[0]).ids, setupValue(S.players[0]).val) : null;
  const players = S.players.map((p, i) => ({ faction: p.faction, gen: p.gen, name: p.name, gens2: p.gen2 && p.gen2 !== p.gen ? [p.gen2] : [], units: S.cunits ? S.cunits[i] : i === 1 && solo ? solo : setupValue(p).ids, exp: S.exp ? S.exp[i] : undefined, vet: i === 1 && solo ? {} : (p.vet || {}), ai: S.vs === 'ai' && p.ctl === 'ai' ? S.level : null }));
  if (S.fort && players[1] && players[1].units.filter(id => A.D.units[id].art).length > 2) return toast('El defensor solo puede llevar 2 unidades de Artillería');
  const humans = players.map((p, i) => i).filter(i => !players[i].ai);
  const s = E.newGame(A.D, { points: S.points, seed, players, teams: S.ffa && S.players.length > 2 ? S.players.map((_, i) => i) : S.players.map(p => p.team), sides: S.players.map((p, i) => S.ffa && S.players.length > 2 ? i % 2 : p.team), victory: S.victory, camp2: S.camp2Key, deckEnd: S.deckEnd || undefined, deploySeq: S.deploySeq != null ? S.deploySeq : undefined, events: S.events || undefined, genDeath: S.genDeath || undefined, hist: S.hist || undefined, cityGate: S.cityGate ?? undefined, march: S.march ?? undefined, placeTerrain: S.placeTerrain || undefined, unitZone: S.unitZone || undefined, zoneTrim: S.zoneTrim || undefined, zoneSet: S.zoneSet || undefined, lakes: S.lakes || undefined, dism: S.dism || undefined, dismWall: S.dismWall || undefined, lead: S.lead || undefined, auto: S.auto || undefined, first: S.first ?? undefined, terrain: !!S.terrain || !!S.river || !!S.defenses, river: (S.river > 1 ? S.river : !!S.river), defenses: !!S.defenses, atalayas: !!S.atalayas && !S.fort, fort: !!S.fort && !(S.ffa && S.players.length > 2), fortCfg: S.fort ? S.fortCfg : undefined, opts: { alwaysActive: !!S.alwaysActive, noRandom: !!S.noRandom, vis: !!S.vis, reforzadas: !!S.reforzadas, dromedarios: !!S.dromedarios, flancos: !!S.flancos, linea: !!S.linea, alternos: !!S.alternos && !S.faseAliada, faseAliada: !!S.faseAliada && !S.ffa, fog: !!S.fog } });
  A.camp = S.camp || null; A.vsAI = S.vs === 'ai' && humans.length === 1; A.level = S.level; A.seat = humans[0] ?? 0;
  A.used = { W: weightsFor(S.level) }; if (players.some(p => p.ai)) A.used.W = perturb(A.used.W, S.level);
  if (S.online && A.online) { // partida en línea: el anfitrión es el jugador 0 y el invitado el 1; se envía el estado inicial
    if (!A.online.link?.up) return toast('Sin conexión con el rival');
    s.players.forEach((p, i) => { p.ai = i === 0 ? null : 'remote'; }); A.online.seat = 0; A.online.role = 'host';
    NET.pack(JSON.stringify(stripMemo(s))).then(code => { A.online.link.send({ t: 'start', seat: 1, s: code }); A.vsAI = true; A.level = 'remote'; A.seat = 0; startFromState(s, { vsAI: true, level: 'remote', seat: 0, online: { role: 'host', seat: 0 } }); });
    return;
  }
  startFromState(s, { vsAI: A.vsAI, level: A.level, seat: A.seat, W: A.used.W });
}
function perturb(W, level) { if (level !== 'hard' && level !== 'medium') return W; const r = {}; for (const k of Object.keys(W)) r[k] = Math.max(0.05, W[k] * (1 + (Math.random() - 0.5) * (level === 'hard' ? 0.12 : 0.25))); return r; }
function startFromState(s, meta) {
  if (meta?.online) s.players.forEach((p, i) => { p.ai = i === meta.seat ? null : 'remote'; });
  else if (meta?.vsAI && !s.players.some(p => p.ai)) s.players.forEach((p, i) => { if (i !== (meta.seat ?? 0)) p.ai = meta.level || 'medium'; }); // partidas guardadas con el bug antiguo
  A.undo = []; A.undoOwner = null; A.recCur = null; A.lastRec = null; A.replayOn = false; A.camDriven = false;
  A.s = s; A.vsAI = meta?.vsAI ?? s.players.some(p => p.ai); A.level = meta?.level || s.players.find(p => p.ai)?.ai || 'medium'; A.seat = meta?.seat ?? 0; A.used = { W: meta?.W || weightsFor(A.level) };
  A.ui = { sel: null, tool: null, opts: [], preview: null, cands: [], ci: 0, trail: A.settings.trail, orderSel: [], logN: 0, seen: s.log.length, deploySel: null, hover: null, zones: A.settings.zones, shoot: null }; A.anim = {}; A.over = false;
  show('screen-game'); A.view.W = s.W; A.view.H = s.H; requestAnimationFrame(() => { A.view.resize(); A.view.flip = false; updateFlip(); setView3D(true, true); refresh(); tick(); });
}
function stripMemo(s) { return JSON.parse(JSON.stringify(s, function (k, v) { return k === 'ai' && this === s ? undefined : v; })); } // quita solo la memoria de la IA (s.ai), no el nivel de cada jugador
function save() { try { const s = stripMemo(A.s); LS.set(A.saveKey, { s, meta: { vsAI: A.vsAI, level: A.level, seat: A.seat, W: A.used?.W, online: A.online ? { role: A.online.role, seat: A.online.seat } : undefined } }); } catch { } }
function setView3D(on, quiet) { const v = A.view; v.mode3d = !!on; if (on && !v.yawUser) { const rot = v.h > v.w * 1.1 && v.W >= v.H * 1.1; v.pitch = 45; v.setYaw(rot ? 90 : 0); } document.body.classList.toggle('v3d', !!on); const b = $('#b-3d'); if (b) { b.classList.toggle('on', !!on); b.textContent = on ? '2D' : 'Persp.'; } v.fit(); redraw(); if (!quiet) { A.settings.view3d = !!on; LS.set('onus_settings', A.settings); } }
function updateFlip() { const s = A.s; if (!s) return; const tm = (o) => (s.side ? s.side[o] : s.team ? s.team[o] : o); if (A.vsAI) A.view.flip = tm(A.seat) === 1; else { const who = E.toAct(s); A.view.flip = tm(who ?? 0) === 1; } }

// ---------------- Control del juego ----------------
const isHuman = (o) => !A.s.players[o].ai;
function whoActs() { return E.toAct(A.s); }
const ACT_NAMES = { opt: 'Movimiento / acción de unidad', order: 'Jugar carta de orden', next: 'Pasar a la siguiente fase', endTurn: 'Terminar el turno', fight: 'Resolver combate', shoot: 'Disparar', struct: 'Acción de estructura', lineAdvance: 'Avance en línea', pursue: 'Perseguir', general: 'Colocar general', autoDeploy: 'Despliegue automático', event: 'Respuesta a evento', deploy: 'Desplegar unidad' };
function describeAct(a) {
  const s = A.s; let t = ACT_NAMES[a.t] || a.t; const u = a.u != null ? s.units.find(x => x.id === a.u) : null; const parts = [];
  try {
    if (u) parts.push(`Unidad: ${C(A.D, u).name || u.id}`);
    if (a.t === 'opt' && u) { const o = T.unitOptions(A.D, s, u.id).find(x => x.id === a.id); if (o) { t = o.kind === 'charge' ? 'Cargar' : o.kind === 'form' ? 'Cambiar formación' : 'Mover'; if (o.label) parts.push(`Tipo: ${o.label}`); } }
    if (a.t === 'order') { const ord = A.D.orders[K.cardOrder(A.D, a.card)]; if (ord) parts.push(`Carta: ${ord.name || ord.id}`); if (a.targets?.length) parts.push(`Objetivos: ${a.targets.length} unidad(es)`); }
    if (a.t === 'shoot' && a.target != null) { const e = s.units.find(x => x.id === a.target); if (e) parts.push(`Objetivo: ${C(A.D, e).name || e.id}`); }
  } catch { }
  return { t, parts };
}
function act(a, quiet, confirmed) {
  if (A.replayOn) return false;
  if (A.online && !A.remoteApply && !(A.online.link && A.online.link.up)) { if (!quiet) toast('Sin conexión con el rival'); return false; }
  if (!quiet && !confirmed && A.settings.confirm && A.s && !A.s.over && isHuman(whoActs() ?? 0) && !A.confirming) {
    const d = describeAct(a); A.confirming = true;
    const show = () => {
      modal(`<h3>Confirmar acción</h3><p style="margin:6px 0"><b>${esc(d.t)}</b></p>${d.parts.map(x => `<p style="font-size:13px;color:var(--mut);margin:2px 0">${esc(x)}</p>`).join('')}<div class="btns"><button class="btn" id="cf-faq">❓ FAQ</button><button class="btn" id="cf-no">Cancelar</button><button class="btn gold" id="cf-yes">Confirmar</button></div>`);
      $('#cf-faq').onclick = () => faqModal(faqContext(a), show);
      $('#cf-no').onclick = () => { A.confirming = false; closeModal(); refresh(); };
      $('#cf-yes').onclick = () => { A.confirming = false; closeModal(); if (act(a, false, true)) { if (a.t === 'opt' && a.u != null) { try { reselect(a.u); } catch { } } else if (a.t !== 'opt') clearSel(); tick(); } };
    };
    show();
    return false;
  }
  const s = A.s; const before = new Map(s.units.map(u => [u.id, { x: u.x, y: u.y, a: u.a }])); const n0 = s.log.length; const aiActing = !!s.players[E.toAct(s) ?? 0]?.ai;
  const uWho = E.toAct(s); const uTrack = !quiet && !A.online && !A.remoteApply && uWho != null && isHuman(uWho) && !s.over; let uSnap = null, uRng = s.rng;
  if (!A.replayOn && uWho != null && !isHuman(uWho) && (!A.recCur || A.recCur.key !== s.turn + ':' + s.active)) camStartSnap();
  if (A.undoOwner !== uWho) { A.undo = []; A.undoOwner = uWho; } if (uTrack) { try { uSnap = JSON.stringify(s); } catch { } }
  try { E.apply(A.D, s, a); } catch (e) { if (!quiet) { toast(e.message); SFX.play('err'); } console.warn(e); return false; }
  if (uTrack && uSnap) { A.undo = A.undo || []; let desc = ''; try { desc = describeAct(a).t; } catch { desc = a.t; } A.undo.push({ snap: uSnap, desc, rolled: s.rng !== uRng }); if (A.undo.length > 40) A.undo.shift(); }
  const now = performance.now(); for (const u of s.units) { const b = before.get(u.id); if (b && (Math.abs(b.x - u.x) + Math.abs(b.y - u.y) > 0.05 || Math.abs(G.norm(b.a - u.a)) > 0.05)) A.anim[u.id] = { from: b, t0: now, dur: 420 * Math.max(0.5, spd()) }; }
  onLog(n0, aiActing); oppObserve(n0); camRecord(s, before, n0, uWho, aiActing || (!isHuman(uWho))); save();
  if (A.online && !A.remoteApply) A.online.link.send({ t: 'act', a, h: NET.hashState(A.s) });
  return true;
}
const FLASH_LABEL = { charge: 'Carga', shoot: 'Disparo', melee: 'Combate', aim: 'Apunta', jav: 'Jabalinas', wrap: 'Envuelve', retire: 'Se retira', reloc: 'Recoloca', flee: 'Huye', broke: 'Rota', recover: 'Se recupera', kill: 'Baja' };
function flashLog(n0) {
  const s = A.s; const now = performance.now(); A.flash = A.flash || {};
  for (let i = n0; i < s.log.length; i++) { const l = s.log[i]; let label = FLASH_LABEL[l.kind]; if (l.kind === 'move') label = l.mode === 'forced' ? 'Marcha forzada' : l.mode === 'reduced' ? 'Mov. reducido' : 'Mueve'; if (!label) continue;
    for (const id of [l.u, l.atk, l.def, l.t].filter(x => x != null)) { const own = l.kind === 'melee' || l.kind === 'shoot' ? id === l.atk || id === l.def : true; if (own) A.flash[id] = { t0: now, label: id === l.def ? (l.kind === 'shoot' ? 'Es disparada' : 'Es atacada') : id === l.t ? 'Objetivo' : label, bad: l.kind === 'kill' || l.kind === 'broke' || l.kind === 'flee' }; } }
  redraw();
}
function onLog(n0, ai) {
  { const seen = new Set(); let k = 0; for (let i = n0; i < A.s.log.length && k < 2; i++) { const sn = SFX.kindSound[A.s.log[i].kind]; if (sn && sn !== 'move' && !seen.has(sn)) { seen.add(sn); SFX.play(sn); k++; } } }
  if (ai && A.settings.trail !== false && A.ui.trail) flashLog(n0);
  const s = A.s;  for (let i = n0; i < s.log.length; i++) { const l = s.log[i]; if (['melee', 'shoot', 'moral', 'flee', 'kill', 'order', 'charge', 'broke', 'jav', 'recover', 'gen', 'play', 'lead', 'over', 'retire', 'wrap', 'reloc', 'aim'].includes(l.kind) || (l.kind === 'rand')) toast(l.msg.replace(/^Evento aleatorio: /, '🎴 '), l.kind === 'melee' || l.kind === 'shoot' ? 3600 : 2600); }
  if (s.over && !A.over) { A.over = true; setTimeout(() => endModal(), 900); }
}
function tick() {
  if (A.replayOn) return;
  if (A.s) A.s.ask = A.s.players.map((p, i) => i).filter(i => !A.s.players[i].ai); // decisiones del jugador en mitad de una resolución
  clearTimeout(A.timer); const s = A.s; if (!s || $('#screen-game').hidden) return;
  if (s.over) { refresh(); return; }
  const who = whoActs(); const p = s.players[who];
  if (p.ai) { refresh(); const delay = (s.pending || s.phase === 'deploy' || s.phase === 'general') ? 350 : 330; A.timer = setTimeout(aiStep, delay * spd()); return; }
  if (A.camDriven) { A.camDriven = false; A.camTok = (A.camTok || 0) + 1; const V = A.view, z0 = V.zoom, p0 = V.px, q0 = V.py; V.fit(); const z1 = V.zoom, p1 = V.px, q1 = V.py; V.zoom = z0; V.px = p0; V.py = q0; const t0 = performance.now(), tok = A.camTok, ms = 500 * spd(); const st = (now) => { if (tok !== A.camTok) return; const k = Math.min(1, (now - t0) / ms); V.zoom = z0 + (z1 - z0) * k; V.px = p0 + (p1 - p0) * k; V.py = q0 + (q1 - q0) * k; redraw(); if (k < 1) requestAnimationFrame(st); }; requestAnimationFrame(st); }
  // humano: en modo local, cubrir pantalla al cambiar de jugador
  if (!A.vsAI && A.shownFor !== who && !s.over) { A.shownFor = who; updateFlip(); cover(who); return; }
  if (!A.vsAI) updateFlip();
  refresh(); maybeHumanPrompts();
}
function aiStep() {
  if (A.online) return; // el rival es una persona conectada: se espera su jugada
  const s = A.s; if (!s || s.over) return; const who = whoActs(); const lvl = s.players[who].ai; let a;
  try { a = AI.aiAction(A.D, s, lvl, effW()); } catch (e) { console.error(e); a = null; }
  if (!a) { a = s.phase === 'end' ? { t: 'endTurn', mode: 'draw' } : { t: 'next' }; }
  let ok = act(a, true);
  if (!ok) { ok = act(s.pending ? (s.pending.kind === 'decide' ? { t: 'decide', v: s.pending.key === 'wind' ? s.pending.info.cands[0] : s.pending.key === 'imp' ? s.pending.info.opts[0].id : s.pending.key === 'chief' || s.pending.key === 'hero500' ? s.pending.info.cands[0] : s.pending.key === 'fire-extra' ? s.pending.info.pieces[0] : false } : s.pending.kind === 'follow' ? { t: 'follow', follow: true } : s.pending.kind === 'face' ? { t: 'face', u: s.pending.u } : s.pending.kind === 'evann' ? { t: 'evAck' } : s.pending.kind === 'evplace' ? { t: 'evPlace', u: s.pending.items[0].u, auto: true } : s.pending.kind === 'terr' ? { t: 'terrPlace', kind: s.pending.kinds[0], auto: true } : { t: 'event', card: null }) : (s.phase === 'end' ? { t: 'endTurn', mode: 'draw' } : { t: 'next' }), true); if (!ok) { console.error('IA atascada', a); toast('La IA no puede continuar'); return; } }
  refresh();
  const dur = (a.t === 'next' || a.t === 'endTurn' || a.t === 'autoDeploy') ? 120 : 280; A.timer = setTimeout(tick, dur * spd());
}

// ---------------- Deshacer acciones del turno propio ----------------
function undoModal() {
  const L = A.undo || []; if (!L.length || A.undoOwner == null || !isHuman(A.undoOwner)) { toast('No hay acciones de tu turno que deshacer'); return; }
  modal(`<h3>↩ Deshacer</h3><p style="font-size:13px;color:var(--mut)">Elige el punto de tu turno al que volver. Las acciones con 🎲 incluyeron una tirada: si las repites, el resultado puede ser distinto (el azar no se conserva).</p><div style="max-height:50vh;overflow:auto;display:flex;flex-direction:column;gap:4px">${L.map((x, i) => ({ x, i })).reverse().map(({ x, i }) => `<button class="btn" data-u="${i}" style="text-align:left">Antes de: ${esc(x.desc)}${x.rolled ? ' 🎲' : ''}</button>`).join('')}</div><div class="btns"><button class="btn" id="un-c">Cerrar</button></div>`);
  $('#un-c').onclick = closeModal;
  $$('[data-u]').forEach(b => b.onclick = () => { const i = Number(b.dataset.u); const e = L[i]; const cur = A.s; const prev = JSON.parse(e.snap); prev.rng = cur.rng; /* el azar continúa: el resultado puede cambiar */ for (const k of Object.keys(cur)) if (!(k in prev) && k === 'memo') prev[k] = cur[k]; A.s = prev; A.undo = L.slice(0, i); A.anim = {}; A.flash = {}; try { clearSel(); } catch { } closeModal(); save(); toast('Acción(es) deshecha(s)'); tick(); });
}

// ---------------- Cámara que sigue a la IA y repetición del último turno del rival ----------------
function focusPts(s, before, n0) {
  const ids = new Set(); for (const u of s.units) { const b = before.get(u.id); if (b && (Math.abs(b.x - u.x) + Math.abs(b.y - u.y) > 0.05)) ids.add(u.id); }
  for (let i = n0; i < s.log.length; i++) { const l = s.log[i]; for (const id of [l.u, l.atk, l.def, l.t]) if (id != null) ids.add(id); }
  return [...ids].map(id => U(s, id)).filter(u => u && u.placed).map(u => ({ x: u.x, y: u.y }));
}
function camTween(pts, ms) {
  const V = A.view; if (!V || !pts.length || !V.w) return; const cx = pts.reduce((a, p) => a + p.x, 0) / pts.length, cy = pts.reduce((a, p) => a + p.y, 0) / pts.length;
  const spread = Math.max(...pts.map(p => Math.hypot(p.x - cx, p.y - cy)), 0.5); const z1 = Math.max(1, Math.min(2.4, 3.2 / (spread + 1.2)));
  const z0 = V.zoom, px0 = V.px, py0 = V.py; A.camTok = (A.camTok || 0) + 1; const tok = A.camTok;
  const apply = (z) => { V.zoom = z; const sc = V.toScreen({ x: cx, y: cy }); return { dx: V.w / 2 - sc.x, dy: V.h / 2 - sc.y }; };
  V.zoom = z1; V.px = px0; V.py = py0; const d = apply(z1); const tx = px0 + d.dx, ty = py0 + d.dy; V.zoom = z0; V.px = px0; V.py = py0; const t0 = performance.now();
  const step = (now) => { if (tok !== A.camTok) return; const k = Math.min(1, (now - t0) / ms), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; V.zoom = z0 + (z1 - z0) * e; V.px = px0 + (tx - px0) * e; V.py = py0 + (ty - py0) * e; V.clampPan(); redraw(); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step); A.camDriven = true;
}
function camRecord(s, before, n0, who, opp) {
  if (A.replayOn || !opp) return; const key = s.turn + ':' + s.active;
  if (!A.recCur || A.recCur.key !== key) { if (A.recCur && A.recCur.items.length) A.lastRec = A.recCur; A.recCur = { key, start: A._recStart || null, items: [] }; }
  const pts = focusPts(s, before, n0); const msgs = []; for (let i = n0; i < s.log.length; i++) if (s.log[i].msg) msgs.push(s.log[i].msg);
  if (A.settings.cam !== false && !A.noCam) camTween(pts, 520 * spd());
  if (msgs.length) { const r = $('#ai-ribbon'); if (r) { r.textContent = msgs[0].replace(/^Evento aleatorio: /, '🎴 '); r.classList.add('on'); clearTimeout(A.ribT); A.ribT = setTimeout(() => r.classList.remove('on'), 2200 * spd()); } }
  A.recCur.items.push({ units: JSON.stringify(s.units), pts, msgs: msgs.slice(0, 3) });
}
function camStartSnap() { try { if (A.s) A._recStart = JSON.stringify(A.s.units); } catch { } }
async function replayLast() {
  const rec = (A.recCur && A.recCur.items.length && A.recCur.key !== (A.s.turn + ':' + A.s.active)) ? A.recCur : A.lastRec || (A.recCur && A.recCur.items.length ? A.recCur : null);
  if (!rec || !rec.items.length) { toast('Aún no hay un turno del rival que repetir'); return; }
  if (A.replayOn) return; A.replayOn = true; clearTimeout(A.timer); const real = A.s; const s2 = JSON.parse(JSON.stringify(real)); if (rec.start) s2.units = JSON.parse(rec.start); A.s = s2; const z0 = A.view.zoom, px0 = A.view.px, py0 = A.view.py; const rate = spd();
  $('#hint').textContent = '🎬 Repetición del turno del rival'; 
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  for (const it of rec.items) {
    if (!A.replayOn) break; const prev = new Map(s2.units.map(u => [u.id, { x: u.x, y: u.y, a: u.a }])); s2.units = JSON.parse(it.units); const now = performance.now();
    for (const u of s2.units) { const b = prev.get(u.id); if (b && (Math.abs(b.x - u.x) + Math.abs(b.y - u.y) > 0.05 || Math.abs(G.norm(b.a - u.a)) > 0.05)) A.anim[u.id] = { from: b, t0: now, dur: 420 * rate }; }
    camTween(it.pts, 450 * rate); for (const m of it.msgs) toast(m, 1800 * rate); redraw(); await sleep(900 * rate);
  }
  A.replayOn = false; A.s = real; A.anim = {}; Object.assign(A.view, { zoom: z0, px: px0, py: py0 }); A.camTok++; refresh(); tick();
}
function cover(who) {
  const c = $('#cover'); c.hidden = false; const p = A.s.players[who];
  c.innerHTML = `<h1 style="font-size:36px;color:${R.COLORS[who].light}">${esc(p.name)}</h1><p style="max-width:380px;color:var(--mut)">Pasa el dispositivo a ${esc(p.name)}. Tu mano está oculta hasta que toques el botón.</p><button class="btn big gold" id="cv-ok" style="max-width:300px">Estoy listo</button>`;
  $('#cv-ok').onclick = () => { c.hidden = true; tick(); };
}


// ---------------- Horizontal en móvil: mapa a pantalla completa + desplegable de acciones ----------------
function isLand() { return innerWidth > innerHeight && innerHeight <= 540; }
function applyLayout() { const l = isLand(); document.body.classList.toggle('land', l); if (!l) closeActionMenu(); if (A.s && !$('#screen-game').hidden) { setTimeout(() => { A.view.resize(); redraw(); }, 60); } }
function closeActionMenu() { const m = $('#am-menu'); if (m) m.hidden = true; }
function updateActionMenu() { const b = $('#am-btn'); if (!b) return; const n = $$('#tools button, #actions button').length; b.textContent = '☰ Acciones' + (n ? ` (${n})` : '') + ' ▾'; if (!$('#am-menu').hidden) buildActionMenu(); }
function buildActionMenu() {
  const m = $('#am-menu'); const s = A.s; const hint = $('#hint').textContent; const items = [];
  const grab = (sel, group) => $$(sel + ' button').forEach(bt => items.push({ g: group, label: bt.textContent.trim(), cls: bt.className, fn: () => bt.click(), dis: bt.disabled }));
  grab('#tools', 'Acción de la unidad'); grab('#actions', 'Fase');
  const p = s.players[seatNow()];
  items.push({ g: 'Más', label: `🃏 Cartas en mano (${p ? p.hand.length : 0})`, fn: () => { $('#panel').classList.add('open'); $('[data-tab=hand]').click(); } });
  items.push({ g: 'Más', label: '❓ FAQ de esta acción', fn: () => $('#b-faq').click() });
  items.push({ g: 'Más', label: 'ℹ Panel (unidad / registro)', fn: () => { $('#panel').classList.add('open'); } });
  let last = ''; m.innerHTML = (hint ? `<div class="am-hint">${esc(hint)}</div>` : '') + items.map((it, i) => { const h = it.g !== last ? `<div class="am-g">${it.g}</div>` : ''; last = it.g; return h + `<button class="am-it ${/gold/.test(it.cls || '') ? 'gold' : /red/.test(it.cls || '') ? 'red' : ''}" data-i="${i}" ${it.dis ? 'disabled' : ''}>${esc(it.label)}</button>`; }).join('');
  $$('.am-it', m).forEach(bt => bt.onclick = () => { const it = items[Number(bt.dataset.i)]; closeActionMenu(); it.fn(); });
}
function initLayout() {
  const b = $('#am-btn'); b.onclick = (e) => { e.stopPropagation(); const m = $('#am-menu'); if (m.hidden) { buildActionMenu(); m.hidden = false; } else m.hidden = true; };
  document.addEventListener('pointerdown', (e) => { const m = $('#am-menu'); if (m && !m.hidden && !m.contains(e.target) && e.target !== b) closeActionMenu(); });
  window.addEventListener('resize', applyLayout); window.addEventListener('orientationchange', () => setTimeout(applyLayout, 200)); applyLayout();
}

// ---------------- HUD / interfaz ----------------
function seatNow() { return A.vsAI ? A.seat : (whoActs() ?? A.s.active); }
function refresh() {
  if (A.s && A.s.players.length > 2 && A.s.players[A.s.active]?.ai && A.ui && A.ui.lastActive !== A.s.active && !['deploy', 'general', 'over'].includes(A.s.phase)) { A.ui.lastActive = A.s.active; toast(`Turno de ${A.s.players[A.s.active].name}`, 1600); } else if (A.ui && A.s && A.s.players[A.s.active] && !A.s.players[A.s.active].ai) A.ui.lastActive = A.s.active;
  const s = A.s; if (!s) return; updateHUD(); updateDock(); updateTools(); updatePanel(); redraw();
}
function updateHUD() {
  const s = A.s; for (let o = 0; o < 2; o++) {
    const mates = s.players.map((_, i) => i).filter(i => (s.side ? s.side[i] : s.team ? s.team[i] : i) === o); if (!mates.length) continue; const o0 = mates[0];
    const p = s.players[o0]; const ck = mates.length > 1 ? T.casualtiesTeam(A.D, s, o0) : T.casualties(A.D, s, o0); const el = $('#hud-p' + o);
    el.className = 'pl' + (o ? ' right' : '') + (mates.includes(s.active) && !['deploy', 'general', 'setup', 'over'].includes(s.phase) ? ' act' : '');
    if (mates.length > 1) { el.innerHTML = `<div class="nm">${mates.map(m => `<span style="color:${R.COLORS[m].light}${m === s.active ? ';text-decoration:underline' : ''}">${esc(s.players[m].name)}</span>`).join(' + ')}</div><div class="sub">bajas ${(ck.pct * 100).toFixed(0)}% · ${mates.map(m => `✋${s.players[m].hand.length}/${leadership(A.D, s, m)}${s.players[m].genStatus !== 'ok' ? '☠' : ''}`).join(' ')}</div><div class="bar" style="width:100%"><i style="width:${100 - ck.pct * 100}%;background:linear-gradient(90deg,${R.COLORS[mates[0]].dark},${R.COLORS[mates[0]].main})"></i></div>`; continue; }
    const gu = genUnit(s, o0);
    el.innerHTML = `<div class="nm" style="color:${R.COLORS[o0].light}">${esc(p.name)}</div><div class="sub">${esc(p.faction)} · bajas ${(ck.pct * 100).toFixed(0)}% · ✋${p.hand.length}/${leadership(A.D, s, o0)}${p.genStatus !== 'ok' ? ' · General ' + (p.genStatus === 'dead' ? 'muerto' : 'herido') : ''}</div><div class="bar" style="width:100%"><i style="width:${100 - ck.pct * 100}%;background:linear-gradient(90deg,${R.COLORS[o0].dark},${R.COLORS[o0].main})"></i></div>`;
  }
  const pb = $('#phasebar'); const order = T.PHASES; const cur = order.indexOf(s.phase);
  pb.innerHTML = order.map((ph, i) => `<span title="${PHASE_ICO[ph][1]}" class="${i === cur ? 'on' : (i < cur ? 'past' : '')}">${PHASE_ICO[ph][0]}<i>${i === cur ? ' ' + PHASE_ICO[ph][1] : ''}</i></span>`).join('');
  if (['deploy', 'general', 'setup'].includes(s.phase)) pb.innerHTML = `<span class="on" style="width:auto;padding:0 10px;font:700 12px system-ui">${T.PHASE_NAME[s.phase]}</span>`;
  if (s.phase === 'over') pb.innerHTML = `<span class="on" style="width:auto;padding:0 10px;font:700 12px system-ui">Fin</span>`;
  $('#b-trail').classList.toggle('on', !!A.ui.trail); $('#b-zones').classList.toggle('on', !!A.ui.zones);
}
function cardHTML(idx, cls = '') {
  const D = A.D; const o = D.orders[K.cardOrder(D, idx)], e = D.events[K.cardEvent(D, idx)];
  return `<div class="acard ${cls}" data-c="${idx}"><div class="o">${esc(o.name)}</div><div class="e"><span>${(e.icons || []).map(i => EVICO[i]).join('')}</span>${esc(e.name)}</div></div>`;
}
function updateDock() {
  const s = A.s; const seat = seatNow(); const p = s.players[seat]; const hand = $('#hand');
  if (!p) return;
  hand.innerHTML = p.hand.map((c, i) => cardHTML(c, A.ui.orderCard === c ? 'sel' : '')).join('') || '<span style="color:var(--mut);font-size:12px;padding:10px">Sin cartas en mano</span>';
  $$('.acard', hand).forEach(el => el.onclick = () => cardModal(Number(el.dataset.c)));
  const ac = $('#actions'); const human = isHuman(whoActs() ?? 0) && !s.over; let html = '';
  if (human && !s.pending) {
    if (s.phase === 'activation') { const pp = s.players[s.active]; html = T.genAbilities(D, s, s.active).map(ab => `<button class="btn gold" data-a="genab" data-w="${ab.which}">★ ${esc(ab.name)}: ${ab.which === 'activate-all' ? 'activar todas' : 'moral automática'}</button> `).join('') + ((pp.freeExtra > 0 || pp.freeCav > 0) ? `<button class="btn" data-a="freeact">★ Activación gratis (${(pp.freeExtra || 0) + (pp.freeCav || 0)})</button> ` : '') + `<button class="btn gold" data-a="next">Fin de activación ›</button>`; }
    else if (s.phase === 'movement') html = `<button class="btn gold" data-a="next">Fin movimiento ›</button>`;
    else if (s.phase === 'shooting') html = `<button class="btn gold" data-a="next">Fin disparo ›</button>`;
    else if (s.phase === 'skirmish') html = `<button class="btn gold" data-a="next">Fin hostigadores ›</button>`;
    else if (s.phase === 'combat') { const left = T.fightList(A.D, s).filter(f => f.link.done !== s.turn).length; html = left ? `<button class="btn red" data-a="fightnext">⚔ Resolver (${left})</button>` : `<button class="btn gold" data-a="next">Fin de combate ›</button>`; }
    else if (s.phase === 'end') { const mates = s.players.map((_, i) => i).filter(i => i !== s.active && s.team && s.team[i] === s.team[s.active]); html = (mates.length && s.players[s.active].hand.length ? `<button class="btn" data-a="gift">🎁 Regalar carta</button> ` : '') + `<button class="btn gold" data-a="end">Terminar turno ✔</button>`; }
    else if (s.phase === 'deploy' && s.deployTurn >= 0 && isHuman(s.deployTurn)) html = `<button class="btn" data-a="autodep">Desplegar auto</button>`;
    if (s.turn > 0 && s.phase !== 'deploy' && s.phase !== 'general') html += ``;
  }
  if (human && s.pending?.kind === 'evplace') html = `<span style="font-size:12px">${esc(s.pending.label)}: toca el tablero para colocar</span> ` + s.pending.items.map(m => `<button class="btn${m.u === A.ui.evSel ? ' gold' : ''}" data-a="evsel:${m.u}">${esc(C(A.D, U(s, m.u)).name)}</button>`).join('') + ` <button class="btn" data-a="evauto">Colocar auto</button>`;
  if (human && s.pending?.kind === 'terr') { const p = s.pending; html = `<span style="font-size:12px">${esc(p.label)}: toca el tablero para colocar (${p.left} ${p.upTo ? 'como máx.' : 'por colocar'})</span> ` + p.kinds.map(k => `<button class="btn${k === A.ui.terrKind ? ' gold' : ''}" data-a="tk:${k}">${TKN[k]}</button>`).join('') + ` <button class="btn" data-a="terrauto">Auto</button>` + (p.upTo ? ` <button class="btn red" data-a="terrdone">Terminar</button>` : ''); }
  ac.innerHTML = html;
  $$('[data-a]', ac).forEach(b => b.onclick = () => onAction(b.dataset.a, b.dataset));
}
function onAction(a, ds = {}) {
  const s = A.s; const D = A.D;
  if (a === 'next') { clearSel(); if (s.phase === 'combat' && T.fightList(D, s).some(f => f.link.done !== s.turn && !f.optional)) return toast('Quedan combates por resolver'); act({ t: 'next' }); tick(); }
  else if (a === 'fightnext') { const list = T.fightList(D, s).filter(f => f.link.done !== s.turn); if (list.length === 1) { act({ t: 'fight', i: list[0].i }); tick(); } else fightPick(list); }
  else if (a === 'end') endTurnFlow();
  else if (a.startsWith('evsel:')) { A.ui.evSel = a.slice(6); refresh(); }
  else if (a === 'evauto') { for (const m of A.s.pending.items.slice()) { if (A.s.pending?.kind !== 'evplace') break; act({ t: 'evPlace', u: m.u, auto: true }); } tick(); }
  else if (a.startsWith('tk:')) { A.ui.terrKind = a.slice(3); refresh(); }
  else if (a === 'terrauto') { const p = A.s.pending; act({ t: 'terrPlace', kind: p.kinds.includes(A.ui.terrKind) ? A.ui.terrKind : p.kinds[0], auto: true }); tick(); }
  else if (a === 'terrdone') { act({ t: 'terrDone' }); tick(); }
  else if (a === 'genab') { const w = ds.w; modal(`<h3>${w === 'activate-all' ? 'Activar todas las unidades' : 'Moral automática'}</h3><p style="font-size:14px">${w === 'activate-all' ? 'Una vez por partida: se activan todas tus unidades sin gastar cartas de orden.' : 'Una vez por partida: durante este turno las unidades de tu General dentro de su radio superan todos los chequeos de moral.'}</p><div class="btns"><button class="btn gold" id="ga-y">Usar ahora</button><button class="btn" id="ga-n">Cancelar</button></div>`); $('#ga-n').onclick = closeModal; $('#ga-y').onclick = () => { closeModal(); act({ t: 'gen', which: w }); tick(); }; }
  else if (a === 'freeact') { const pp = s.players[s.active]; const c = alive(s, s.active).filter(u => !u.act && u.placed && (pp.freeExtra > 0 || (pp.freeCav > 0 && C(D, u).mounted))); if (!c.length) return toast('No hay unidades que activar gratis'); modal(`<h3>Activación gratuita del General</h3><p>Elige la unidad que se activa sin carta de orden.</p>` + c.map(u => `<button class="btn" data-fa="${u.id}">${esc(C(D, u).name)}</button>`).join(' ') + ` <button class="btn" id="fa-no">Cancelar</button>`); $('#fa-no').onclick = closeModal; $$('[data-fa]', $('#modal')).forEach(b => b.onclick = () => { closeModal(); act({ t: 'freeAct', u: b.dataset.fa }); tick(); }); }
  else if (a === 'gift') { const o = s.active, p = s.players[o]; const mates = s.players.map((_, i) => i).filter(i => i !== o && s.team && s.team[i] === s.team[o]); let to = mates[0]; const draw = () => { modal(`<h3>Regalar una carta de Acción</h3><p style="font-size:13px">Elige aliado y carta.</p><div class="row">${mates.map(m => `<button class="btn${m === to ? ' gold' : ''}" data-to="${m}">${esc(s.players[m].name)}</button>`).join(' ')}</div><div class="row" id="gf-h">${p.hand.map((c, i) => cardHTML(c, '').replace('class="acard', `data-i="${i}" class="acard`)).join('')}</div><div class="btns"><button class="btn" id="gf-no">Cancelar</button></div>`); $('#gf-no').onclick = closeModal; $$('[data-to]', $('#modal')).forEach(b => b.onclick = () => { to = Number(b.dataset.to); draw(); }); $$('#gf-h .acard', $('#modal')).forEach(el => el.onclick = () => { closeModal(); act({ t: 'gift', from: o, card: Number(el.dataset.i), to }); tick(); }); }; draw(); }
  else if (a === 'surrender') { modal(`<h3>Rendirse</h3><p>¿Seguro que quieres rendirte? Perderás la partida de inmediato.</p><div class="row"><button class="btn red" id="sur-ok">Rendirme</button><button class="btn" id="sur-no">Cancelar</button></div>`); $('#sur-no').onclick = closeModal; $('#sur-ok').onclick = () => { closeModal(); act({ t: 'surrender', owner: s.active }); tick(); }; }
  else if (a === 'autodep') { act({ t: 'autoDeploy', owner: s.deployTurn }); tick(); }
}
function fightPick(list) {
  const D = A.D, s = A.s;
  modal(`<h3>Elige el combate</h3>${list.map(f => { const a = U(s, f.a), b = U(s, f.b); return `<button class="btn big" data-i="${f.i}" style="margin:4px 0">⚔ ${esc(C(D, a).name)} <span style="color:${R.COLORS[a.owner].light}">●</span> vs ${esc(C(D, b).name)} <span style="color:${R.COLORS[b.owner].light}">●</span></button>`; }).join('')}<div class="btns"><button class="btn" id="fp-c">Cerrar</button></div>`);
  $$('#modal [data-i]').forEach(b => b.onclick = () => { closeModal(); const i = Number(b.dataset.i); const f = list.find(x => x.i === i); const l = f.link; A.ui.focusPair = [l.a, l.b]; act({ t: 'fight', i }); tick(); });
  $('#fp-c').onclick = closeModal;
}
function endTurnFlow() {
  const s = A.s, D = A.D, o = s.active, p = s.players[o]; const ld = leadership(D, s, o);
  if (p.ordersPlayed > 0) {
    const proj = p.hand.length + 1 + (genActive(s, o) && genOf(D, s, o).fx === 'extra_draw:1' ? 1 : 0); const ex = proj - ld;
    if (ex > 0) return discardModal(`Roba 1 carta y debes quedarte con ${ld}: descarta ${ex}.`, ex, (idx) => { act({ t: 'endTurn', mode: 'draw', extraDiscard: idx }); tick(); });
    act({ t: 'endTurn', mode: 'draw', extraDiscard: [] }); tick(); return;
  }
  modal(`<h3>Fin de turno</h3><p style="font-size:14px">No has jugado ninguna orden este turno. Elige una opción:</p><div class="btns" style="justify-content:stretch;flex-direction:column"><button class="btn big gold" id="et-3">Robar 3 cartas</button><button class="btn big" id="et-d">Descartar cartas y robar ese número +1</button></div>`);
  $('#et-3').onclick = () => { closeModal(); const ex = p.hand.length + 3 - ld; if (ex > 0) discardModal(`Robarás 3 y el límite es ${ld}: descarta ${ex} cartas.`, ex, (idx) => { act({ t: 'endTurn', mode: 'draw', extraDiscard: idx }); tick(); }); else { act({ t: 'endTurn', mode: 'draw', extraDiscard: [] }); tick(); } };
  $('#et-d').onclick = () => { closeModal(); discardModal('Elige las cartas que quieres descartar (robarás ese número +1).', null, (idx) => { const ex = p.hand.length - idx.length + idx.length + 1 - ld; act({ t: 'endTurn', mode: 'discard', discard: idx, extraDiscard: [] }); tick(); }); };
}
function discardModal(title, exact, cb) {
  const s = A.s; const seat = seatNow(); const p = s.players[seat]; const sel = new Set();
  const draw = () => { modal(`<h3>Descartar</h3><p style="font-size:13.5px">${esc(title)}</p><div class="row" id="dm-h">${p.hand.map((c, i) => cardHTML(c, sel.has(i) ? 'sel' : '').replace('class="acard', `data-i="${i}" class="acard`)).join('')}</div><div class="btns"><button class="btn gold" id="dm-ok" ${exact != null && sel.size !== exact ? 'disabled' : ''}>Confirmar (${sel.size}${exact != null ? '/' + exact : ''})</button></div>`); $$('#dm-h .acard').forEach(el => el.onclick = () => { const i = Number(el.dataset.i); if (sel.has(i)) sel.delete(i); else if (exact == null || sel.size < exact) sel.add(i); draw(); }); $('#dm-ok').onclick = () => { closeModal(); cb([...sel]); }; };
  draw();
}
function cardModal(idx) {
  const s = A.s, D = A.D; const o = D.orders[K.cardOrder(D, idx)], e = D.events[K.cardEvent(D, idx)]; const seat = seatNow();
  const can = s.phase === 'activation' && !s.pending && s.active === seat && isHuman(seat) && s.players[seat].hand.includes(idx);
  modal(`<div class="bigcard"><div class="o"><div class="ty">ORDEN · ${({ act: 'ACTIVACIÓN', mando: 'MANDO', moral: 'MORAL', salud: 'SALUD' })[o.type]}</div><h4>${esc(o.name)}</h4><p>${esc(o.text)}</p></div><div class="e"><div class="ty">EVENTO ${(e.icons || []).map(i => EVICO[i]).join(' ')}</div><h4>${esc(e.name)}</h4><p>${esc(e.text)}</p></div></div>
    <div class="btns"><button class="btn" id="cm-c">Cerrar</button>${can ? '<button class="btn gold" id="cm-play">Jugar orden</button>' : ''}</div>`, { dismiss: true });
  $('#cm-c').onclick = closeModal; if (can) $('#cm-play').onclick = () => { closeModal(); startOrder(idx); };
}
const AUTO_ORD = new Set(['avance-caballeria', 'apunten-disparen', 'movilizacion-total', 'por-todos-los-dioses', 'ordenes-del-general']);
const NOTARGET = new Set(['exploradores', 'coordinar-oficiales', 'general-veterano', 'perdida-de-ordenes', 'organizar-unidades', 'buen-augurio', 'mal-augurio', 'paso-ligero']);
function startOrder(idx) {
  const s = A.s, D = A.D, o = s.active; const ord = D.orders[K.cardOrder(D, idx)];
  if (AUTO_ORD.has(ord.id) || NOTARGET.has(ord.id)) { if (act({ t: 'order', card: idx })) tick(); return; }
  let elig = T.orderTargets(D, s, o, ord, idx).filter(u => !u.ordered); let lim = T.orderLimit(D, s, o, ord) || 1;
  switch (ord.id) {
    case 'medicos-de-campana': elig = elig.filter(u => u.wounds > 0 && !M.inLink(s, u)); lim = 1; break;
    case 'reforzar-unidad': elig = elig.filter(u => u.wounds > 0); lim = 1; break;
    case 'recuperar-oficiales': elig = elig.filter(u => u.noOff); lim = 1; break;
    case 'reorganizacion': elig = elig.filter(u => u.st === 'flee'); lim = 1; break;
    case 'juntar-unidades': lim = 2; break;
    case 'traslado-del-general': { const gu = genUnit(s, o); elig = elig.filter(u => gu && u !== gu && G.distUnitToUnit(gu, u) < 2); lim = 1; break; }
  }
  if (!elig.length) return toast('No hay unidades válidas para esa orden');
  A.ui.tool = 'order'; A.ui.orderCard = idx; A.ui.orderSel = []; A.ui.orderElig = elig.map(u => u.id); A.ui.orderLim = lim; A.ui.orderName = ord.name; A.ui.sel = null; refresh();
}
function confirmOrder() { const u = A.ui; const sel = u.orderSel.slice(); const card = u.orderCard; if (u.orderLine) { const err = T.lineCheck(A.D, A.s, A.s.active, sel); if (err) return toast(err); const hand = A.s.players[A.s.active].hand; return discardModal('Avance en línea: descarta 2 cartas de Acción.', 2, (idx) => { clearSel(); A.ui.orderLine = false; if (act({ t: 'lineAdvance', cards: idx.map(i => hand[i]), targets: sel })) tick(); }); } if (!sel.length) return toast('Elige al menos una unidad'); clearSel(); if (act({ t: 'order', card, targets: sel })) tick(); }
function clearSel() { Object.assign(A.ui, { sel: null, tool: null, opts: [], preview: null, cands: [], ci: 0, orderCard: null, orderSel: [], shoot: null, chargeT: null }); }

// ---------------- Herramientas contextuales ----------------
function myTurnHuman() { const s = A.s; return !s.over && !s.pending && isHuman(whoActs() ?? 0); }
function selUnit() { return A.ui.sel ? U(A.s, A.ui.sel) : null; }
function updateTools() { updateTools1(); const ui = A.ui; $('#tools').classList.toggle('pin', !!(ui.preview || ui.tool === 'order' || (ui.chargeT && ui.preview))); updateActionMenu(); }
function updateTools1() {
  updateTools0();
  const s = A.s, D = A.D; if ((!s.fort && !s.terrain?.some(q => q.t === 'bridge' || q.t === 'villa')) || !myTurnHuman()) return; const su = selUnit(); if (!su) return; const so = T.structOptions(D, s, su.id); if (!so.length) return;
  const t = $('#tools'); const nm = { wall: 'muralla', gate: 'puerta', tower: 'torre', bridge: 'puente', atalaya: 'atalaya' };
  t.insertAdjacentHTML('beforeend', so.map(o => `<button class="btn red" data-st="${o.piece}|${o.mode}">🏰 ${o.mode === 'shoot' ? 'Disparar a' : o.mode === 'climb' ? 'Escalar' : o.mode === 'fire' ? 'Incendiar' : o.mode === 'fshoot' ? 'Disparo incendiario a' : o.mode === 'douse' ? 'Apagar fuego en' : o.mode === 'enter' ? 'Entrar en' : o.mode === 'exit' ? 'Salir de' : o.mode === 'siegemove' ? 'Mover torre de asedio' : o.mode === 'assault' ? 'Asaltar desde torre' : o.mode === 'dropram' ? 'Soltar ariete' : o.mode === 'pickram' ? 'Recoger ariete' : 'Atacar'} ${o.t === 'ram' || (o.t === 'siege' && !['enter', 'exit'].includes(o.mode)) ? '' : (nm[o.t] || 'la torre de asedio')}${['climb', 'douse', 'dropram', 'pickram', 'siegemove', 'enter', 'exit'].includes(o.mode) ? '' : ' (' + o.dice + 'd)'}</button>`).join(''));
  $$('[data-st]', t).forEach(bb => bb.onclick = () => { const [p, m] = bb.dataset.st.split('|'); if (act({ t: 'struct', u: su.id, piece: isNaN(Number(p)) ? p : Number(p), mode: m })) { clearSel(); tick(); } });
}
function updateTools0() {
  const t = $('#tools'), s = A.s, ui = A.ui, D = A.D; let h = ''; $('#hint').textContent = '';
  if (!myTurnHuman()) { t.innerHTML = ''; if (s.pending && isHuman(s.pending.who)) {} return; }
  const who = whoActs();
  if (s.phase === 'deploy') {
    const left = s.deployLeft[who].map(i => U(s, i));
    $('#hint').textContent = ui.deploySel ? `Toca en tu zona para colocar: ${C(D, U(s, ui.deploySel)).name}` : `Elige una unidad por colocar (${left.length}). Las unidades quedan boca abajo hasta terminar.`;
    t.innerHTML = left.map(u => `<button class="btn ${ui.deploySel === u.id ? 'gold' : ''}" data-dep="${u.id}">${esc(C(D, u).name)}</button>`).join(''); $$('[data-dep]', t).forEach(b => b.onclick = () => { ui.deploySel = b.dataset.dep; refresh(); }); return;
  }
  if (s.phase === 'general') { $('#hint').textContent = 'Toca la unidad que llevará a tu General.'; t.innerHTML = ''; return; }
  if (ui.tool === 'order') { $('#hint').textContent = `${ui.orderName}: elige hasta ${ui.orderLim} unidad(es) (${ui.orderSel.length})`; t.innerHTML = `<button class="btn gold" data-x="ok">Confirmar (${ui.orderSel.length})</button><button class="btn" data-x="cancel">Cancelar</button>`; $$('[data-x]', t).forEach(b => b.onclick = () => b.dataset.x === 'ok' ? confirmOrder() : (A.ui.orderLine = false, clearSel(), refresh())); return; }
  const u = selUnit();
  if (s.phase === 'activation') {
    $('#hint').textContent = 'Juega órdenes de tu mano (toca una carta) o pulsa «Fin de activación».';
    const sm = seatNow(); t.innerHTML = s.cfg.opts?.linea && s.active === sm && s.players[sm].hand.length >= 2 && !s.pending ? '<button class="btn" data-x="line">➡ Avance en línea (−2 cartas)</button>' : '';
    $$('[data-x]', t).forEach(bb => bb.onclick = () => { const el = s.units.filter(x => x.owner === sm && x.st === 'ok' && x.placed && !x.ordered && !M.inLink(s, x)); if (el.length < 2) return toast('No hay unidades libres para formar línea'); Object.assign(ui, { tool: 'order', orderCard: null, orderLine: true, orderSel: [], orderElig: el.map(x => x.id), orderLim: 99, orderName: 'Avance en línea', sel: null }); refresh(); });
    return;
  }
  if ((s.phase === 'movement' || s.phase === 'skirmish')) {
    $('#hint').textContent = u ? `${C(D, u).name} · ${u.mode ? ({ normal: 'movimiento normal', reduced: 'reducido', forced: 'forzado' })[u.mode] : 'sin mover'}${u.mvLeft ? ' · quedan ' + u.mvLeft + ' UD' : ''}` : 'Toca una de tus unidades activas (punto verde).';
    if (!u || !u.act) { t.innerHTML = ''; return; }
    const opts = ui.opts; const has = (k) => opts.some(o => o.kind === k);
    const b = (id, label, on) => `<button class="btn ${on ? 'gold' : ''}" data-tool="${id}">${label}</button>`;
    if (ui.preview) { t.innerHTML = `<button class="btn gold" data-x="ok">✔ Confirmar</button>${ui.cands.length > 1 ? '<button class="btn" data-x="rot">↻ Orientación</button>' : ''}<button class="btn" data-x="cancel">✖</button>`; }
    else {
      if (M.inLink(s, u)) { t.innerHTML = opts.map(o => o.kind === 'wrap' ? `<button class="btn" data-opt="${o.id}">Envolver</button>` : o.kind === 'retire' ? `<button class="btn red" data-opt="${o.id}">Retirarse</button>` : o.kind === 'fallback' ? `<button class="btn" data-opt="${o.id}">Replegarse ${o.cost} UD</button>` : o.kind === 'reloc' ? `<button class="btn" data-opt="${o.id}">Recolocar ${({ L90: '↺90°', R90: '↻90°', '180': '180°' })[o.turn]}</button>` : o.kind === 'brav' ? `<button class="btn" data-opt="${o.id}">Bravura ${o.on ? 'ON' : 'OFF'}</button>` : '').join(''); }
      else {
        t.innerHTML = (has('move') || has('free') ? b('move', '👣 Mover', ui.tool === 'move') : '') + (has('charge') ? b('charge', '⚔ Cargar', ui.tool === 'charge') : '') +
          opts.filter(o => o.kind === 'form').map(o => `<button class="btn" data-opt="${o.id}">${o.form ? FNAME[o.form] : 'Deshacer formación'}</button>`).join('') + opts.filter(o => o.kind === 'clearab').map(o => `<button class="btn" data-opt="${o.id}">⛏ Retirar abrojos</button>`).join('') + opts.filter(o => o.kind === 'brav').map(o => `<button class="btn" data-opt="${o.id}">Bravura ${o.on ? 'ON' : 'OFF'}</button>`).join('') +
          opts.filter(o => o.kind === 'ext').map(o => `<button class="btn" data-opt="${o.id}">${o.d > 0 ? '＋' : '−'} Sección ${o.side === 'l' ? 'izq.' : 'der.'}</button>`).join('');
      }
    }
    $$('[data-tool]', t).forEach(bb => bb.onclick = () => { ui.tool = ui.tool === bb.dataset.tool ? null : bb.dataset.tool; ui.preview = null; ui.chargeT = null; refresh(); });
    $$('[data-opt]', t).forEach(bb => bb.onclick = () => { if (act({ t: 'opt', u: u.id, id: bb.dataset.opt })) { reselect(u.id); tick(); } });
    $$('[data-x]', t).forEach(bb => bb.onclick = () => { const x = bb.dataset.x; if (x === 'ok') confirmPreview(); else if (x === 'rot') { ui.ci = (ui.ci + 1) % ui.cands.length; ui.preview = ui.cands[ui.ci]; refresh(); } else { ui.preview = null; refresh(); } });
    return;
  }
  if (s.phase === 'shooting') {
    if (u && ui.shoot) { const sh = ui.shoot; $('#hint').textContent = `${C(D, u).name}: elige el blanco (resaltados)`; t.innerHTML = `<button class="btn" data-x="cancel">Cancelar</button>`; $$('[data-x]', t).forEach(bb => bb.onclick = () => { clearSel(); refresh(); }); }
    else { $('#hint').textContent = 'Toca una unidad con proyectiles para disparar.'; t.innerHTML = ''; } return;
  }
  if (s.phase === 'combat') {
    const pu = alive(s, who).filter(x => x.pursuit);
    if (pu.length) { $('#hint').textContent = 'Persecución: elige si quieres cargar de nuevo.'; t.innerHTML = pu.map(x => `<button class="btn" data-pur="${x.id}">Perseguir con ${esc(C(D, x).name)}</button>`).join('') + `<button class="btn" data-pur="skip">Omitir</button>`; $$('[data-pur]', t).forEach(bb => bb.onclick = () => { if (bb.dataset.pur === 'skip') pu.forEach(x => x.pursuit = 0); else pursueUI(bb.dataset.pur); refresh(); }); return; }
    $('#hint').textContent = 'Pulsa «Resolver» para jugar los combates en el orden que prefieras.'; t.innerHTML = ''; return;
  }
  if (s.phase === 'end') { $('#hint').textContent = 'Fin de turno.'; }
  t.innerHTML = '';
}
function pursueUI(uid) {
  const u = U(A.s, uid); const ch = M.pursueOptions(A.D, A.s, u, movePoints(A.D, A.s, u) * u.pursuit);
  if (!ch.length) { u.pursuit = 0; return toast('No hay objetivos para perseguir'); }
  if (u.pursuitMove) { A.ui.sel = uid; A.ui.tool = 'move'; A.ui.opts = ch; A.ui.cands = []; A.ui.preview = null; toast('Embestir: avanza hasta la mitad de tu movimiento (no puedes volver a cargar)'); refresh(); return; }
  A.ui.sel = uid; A.ui.tool = 'pursue'; A.ui.opts = ch.map(c => ({ ...c, mode: 'pursue' })); A.ui.cands = []; toast('Toca un enemigo para cargar');
}
function reselect(uid) { const ui = A.ui; ui.sel = uid; ui.preview = null; ui.cands = []; ui.chargeT = null; const u = U(A.s, uid); if (u && u.st !== 'dead' && (A.s.phase === 'movement' || A.s.phase === 'skirmish')) { ui.opts = T.unitOptions(A.D, A.s, uid); ui.tool = ui.opts.some(o => o.kind === 'move' || o.kind === 'free') ? 'move' : null; } else { ui.opts = []; ui.tool = null; } }
function confirmPreview() {
  const ui = A.ui; const o = ui.preview; if (!o) return; const uid = ui.sel;
  if (ui.tool === 'pursue' || o.pm) { if (act({ t: 'pursue', u: uid, id: o.id })) { clearSel(); tick(); } return; }
  if (act({ t: 'opt', u: uid, id: o.id })) { ui.preview = null; reselect(uid); tick(); }
}

// ---------------- Panel ----------------
let tabNow = 'unit';
function setTab(t) { tabNow = t; $$('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === t)); $$('.tabbody').forEach(b => b.hidden = b.id !== 'tab-' + t); }
function updatePanel() {
  const s = A.s, D = A.D;
  // unidad
  const ui = A.ui; const u = ui.inspect ? U(s, ui.inspect) : selUnit();
  const tu = $('#tab-unit');
  if (!u) { tu.innerHTML = `<p style="color:var(--mut);font-size:13px">Toca una unidad para ver su carta, estado y modificadores actuales.</p><p style="font-size:12.5px;color:var(--mut)">Leyenda: <span class="tag">● verde = activa</span><span class="tag o">! rota</span><span class="tag">» huye</span><span class="tag b">M/F/C/P/R formación</span><span class="tag">★ General</span></p>`; }
  else {
    const c = C(D, u); const att = attackStats(D, s, u, { contact: true }); const df = defStats(D, s, u, {}); const mo = moralValue(D, s, u, {});
    const base = { a: c.att, d: c.def, m: c.moral };
    const mod = (v, b) => v > b ? 'up' : v < b ? 'dn' : '';
    tu.innerHTML = `<h3 style="font-size:17px;color:${R.COLORS[u.owner].light}">${esc(c.name)}${u.gen ? ' ★' : ''}</h3><div style="font-size:12px;color:var(--mut)">${esc(c.faction)} · ${esc(s.players[u.owner].name)} · ${c.cost} pts</div>
      <img class="ufull" src="img/u/${u.card}-full.webp" alt="" loading="lazy">
      <div class="stats"><div class="stat mod"><b class="${mod(att[0], base.a[0])}">${att[0]}/${att[1]}</b><span>ATAQUE</span></div><div class="stat mod"><b class="${mod(df[0], base.d[0])}">${df[0]}/${df[1]}</b><span>DEFENSA</span></div><div class="stat mod"><b class="${mod(mo, base.m)}">${mo}</b><span>MORAL</span></div>
      <div class="stat"><b>${c.life - u.wounds}/${c.life}</b><span>VIDA</span></div><div class="stat"><b>${movePoints(D, s, u)}</b><span>MOV. UD</span></div><div class="stat"><b>${c.rng[0] ? c.rng[0] + '(' + c.rng[1] + ')' : '—'}</b><span>DISPARO</span></div></div>
      <div>${u.st === 'broken' ? '<span class="tag o">Rota</span>' : ''}${u.st === 'flee' ? '<span class="tag r">En huida</span>' : ''}${u.forced ? '<span class="tag r">Marcha forzada</span>' : ''}${u.form ? `<span class="tag b">${FNAME[u.form]}</span>` : ''}${u.brav ? '<span class="tag b">Bravura</span>' : ''}${u.hero ? '<span class="tag">Héroe</span>' : ''}${u.noOff ? '<span class="tag r">Sin oficiales</span>' : ''}${u.vet ? `<span class="tag">${u.vet > 1 ? 'Élite' : 'Veterana'}</span>` : ''}${u.act ? '<span class="tag" style="color:#7be08f">Activa</span>' : ''}${M.inLink(s, u) ? '<span class="tag r">Trabada en combate</span>' : ''}</div>
      <div style="margin-top:6px">${[...c.abil].map(a => `<div style="margin:4px 0"><span class="tag ${['muro', 'falange', 'cuadro', 'punta', 'romboidales', 'bravura'].includes(a) ? 'b' : 'o'}">${esc(ABIL[a]?.[0] || a)}</span><span style="font-size:12px;color:var(--mut)">${esc(ABIL[a]?.[1] || '')}</span></div>`).join('')}</div>
      ${u.gen ? `<div class="card" style="margin-top:8px"><b>${esc(genOf(D, s, u.owner).name)}</b><div style="font-size:12.5px">${esc(genOf(D, s, u.owner).text)}</div></div>` : ''}`;
  }
  // registro
  const tl = $('#tab-log'); const rows = s.log.slice(-120).map(l => { const cls = l.kind === 'turn' ? 'turn' : 'p' + l.p; let extra = ''; if (l.kind === 'shoot' && l.rolls) extra = `<div class="dicebox">${l.rolls.map(r => `<span class="die ${r === 6 ? 'six' : r === 1 ? 'no' : ''}">${r}</span>`).join('')}${l.wr?.length ? '→' + l.wr.map(r => `<span class="die ${r === 6 ? 'six' : r === 1 ? 'no' : 'ok'}">${r}</span>`).join('') : ''}</div>`; if (l.kind === 'melee' && l.ra) extra = `<div class="dicebox">${l.ra.hitRolls.map(r => `<span class="die ${r === 6 ? 'six' : r === 1 ? 'no' : ''}">${r}</span>`).join('')}${l.ra.woundRolls?.length ? '→' + l.ra.woundRolls.map(r => `<span class="die ${r === 6 ? 'six' : r === 1 ? 'no' : 'ok'}">${r}</span>`).join('') : ''}</div>`; return `<div class="logrow ${cls}" data-n="${l.n}">${esc(l.msg)}${extra}</div>`; }).join('');
  const atBottom = tl.scrollTop + tl.clientHeight >= tl.scrollHeight - 30; tl.innerHTML = rows; if (atBottom || A.ui.logN !== s.log.length) tl.scrollTop = tl.scrollHeight; A.ui.logN = s.log.length;
  const th = $('#tab-hand'); const seat = seatNow(); th.innerHTML = `<div class="row">${s.players[seat].hand.map(c => cardHTML(c)).join('')}</div><p style="font-size:12px;color:var(--mut)">Mazo: ${s.deckDraw.length} · Descarte: ${s.deckDiscard.length}</p>`;
  $$('#tab-hand .acard').forEach(el => el.onclick = () => cardModal(Number(el.dataset.c)));
}

// ---------------- Eventos pendientes ----------------
function maybeHumanPrompts() {
  const s = A.s, D = A.D; if (s.over) return;
  if (s.pending && isHuman(s.pending.who) && !$('#modal').hidden === false) pendUI();
}
function pendUI() { const k = A.s.pending.kind; if (k === 'decide') decideModal(); else if (k === 'follow') followModal(); else if (k === 'face') faceModal(); else if (k === 'evann') evAnnModal(); else if (k === 'evplace') evPlaceUI(); else if (k === 'terr') terrUI(); else eventModal(); }
function evAnnModal() {
  const p = A.s.pending; const rows = (p.rows || []).map(r => `<tr>${r.map(c => `<td style="padding:3px 8px;border:1px solid var(--line,#999)">${esc(c)}</td>`).join('')}</tr>`).join('');
  modal(`<h3>${esc(p.title)}</h3><p style="font-size:14px">${esc(p.text)}</p>${rows ? `<table style="margin:6px 0;font-size:13px;border-collapse:collapse"><tr><th style="padding:3px 8px">Tirada</th><th style="padding:3px 8px">Hace falta</th><th style="padding:3px 8px">Resultado</th></tr>${rows}</table>` : ''}<button class="btn" id="ev-ok">OK</button>`);
  $('#ev-ok').onclick = () => { closeModal(); act({ t: 'evAck' }); tick(); };
}
const TKN = { forest: 'Bosque', hill: 'Colina', lake: 'Lago', villa: 'Villa', barricada: 'Barricada', zanja: 'Zanja', atalaya: 'Atalaya' };
function terrUI() { const p = A.s.pending; if (!p.kinds.includes(A.ui.terrKind)) A.ui.terrKind = p.kinds[0]; refresh(); }
function terrTap(w) { const p = A.s.pending; const kind = p.kinds.includes(A.ui.terrKind) ? A.ui.terrKind : p.kinds[0]; const x = Math.round(w.x * 4) / 4, y = Math.round(w.y * 4) / 4; if (act({ t: 'terrPlace', kind, x, y })) tick(); else toast('No se puede colocar ahí'); }
function evPlaceUI() { const p = A.s.pending; if (!p.items.some(m => m.u === A.ui.evSel)) A.ui.evSel = p.items[0]?.u; refresh(); }
function evPlaceTap(w) {
  const s = A.s, D = A.D; const p = s.pending; const it = p.items.find(m => m.u === A.ui.evSel) || p.items[0]; if (!it) return; const u = U(s, it.u); const a = (s.side ? s.side[p.who] : s.team ? s.team[p.who] : p.who) ? Math.PI / 2 : -Math.PI / 2;
  const x = Math.round(w.x * 4) / 4, y = Math.round(w.y * 4) / 4; if (act({ t: 'evPlace', u: u.id, x, y, a })) { A.ui.evSel = null; tick(); } else toast('No se puede colocar ahí');
}
function decideModal() {
  const s = A.s, D = A.D, p = s.pending, i = p.info;
  if (p.key === 'wind') { modal(`<h3>🌬 Cambia el viento</h3><p style="font-size:14px">El disparo se desvía hacia una unidad amiga del atacante a menos de 1 UD del objetivo. Elige cuál lo recibe:</p><div class="btns">${i.cands.map(id => `<button class="btn" data-w="${id}">${esc(C(D, U(s, id)).name)} (${C(D, U(s, id)).cost} pts)</button>`).join('')}</div>`); $$('[data-w]', $('#modal')).forEach(b => b.onclick = () => { closeModal(); act({ t: 'decide', v: b.dataset.w }); tick(); }); return; }
  if (p.key === 'imp') { const u = U(s, i.u); modal(`<h3>⚔ ${esc(C(D, u).name)} carga (Impetuosas)</h3><p style="font-size:14px">Debe cargar obligatoriamente. Elige el objetivo:</p><div class="btns">${i.opts.map(o => `<button class="btn" data-o="${o.id}">${esc(C(D, U(s, o.target)).name)} · ${o.dice} dados · ${o.cost} UD</button>`).join('')}</div>`); $$('[data-o]', $('#modal')).forEach(b => b.onclick = () => { closeModal(); act({ t: 'decide', v: b.dataset.o }); tick(); }); return; }
  if (p.key === 'combo') { const u = U(s, i.u); modal(`<h3>⚔ Ataque Combinado</h3><p style="font-size:14px">${esc(C(D, u).name)}: elige a quién atacas:</p><div class="btns">${i.opts.map(id => `<button class="btn" data-o="${id}">${esc(C(D, U(s, id)).name)}</button>`).join('')}</div>`); $$('[data-o]', $('#modal')).forEach(b => b.onclick = () => { closeModal(); act({ t: 'decide', v: b.dataset.o }); tick(); }); return; }
  if (p.key === 'impOrder') { modal(`<h3>⚔ Cargas obligatorias (Impetuosas)</h3><p style="font-size:14px">Varias unidades impetuosas deben cargar. Elige cuál carga ahora:</p><div class="btns">${i.opts.map(id => `<button class="btn" data-o="${id}">${esc(C(D, U(s, id)).name)}</button>`).join('')}</div>`); $$('[data-o]', $('#modal')).forEach(b => b.onclick = () => { closeModal(); act({ t: 'decide', v: b.dataset.o }); tick(); }); return; }
  if (p.key === 'fleeOrder') { modal(`<h3>🏃 Fase de huida</h3><p style="font-size:14px">Varias unidades en huida deben recuperarse o moverse. Elige cuál resuelves ahora:</p><div class="btns">${i.opts.map(id => `<button class="btn" data-o="${id}">${esc(C(D, U(s, id)).name)}</button>`).join('')}</div>`); $$('[data-o]', $('#modal')).forEach(b => b.onclick = () => { closeModal(); act({ t: 'decide', v: b.dataset.o }); tick(); }); return; }
  if (p.key === 'chief') { modal(`<h3>⭐ Comandante en jefe</h3><p style="font-size:14px">Tus Generales empatan en liderazgo. Elige quién es el comandante en jefe:</p><div class="btns">${i.cands.map(id => `<button class="btn" data-g="${id}">${esc(C(D, U(s, id)).name)}</button>`).join('')}</div>`); $$('[data-g]', $('#modal')).forEach(b => b.onclick = () => { closeModal(); act({ t: 'decide', v: b.dataset.g }); tick(); }); return; }
  if (p.key === 'top') { const a = U(s, p.info.u), b = U(s, p.info.o); modal(`<h3>Unidades solapadas</h3><p style="font-size:14px">¿Cuál queda encima? La de abajo no puede disparar ni ser atacada mientras tanto.</p><div class="btns"><button class="btn gold" id="tp-a">${esc(C(D, a).name)}</button><button class="btn" id="tp-b">${esc(C(D, b).name)}</button></div>`); $('#tp-a').onclick = () => { closeModal(); act({ t: 'decide', v: a.id }); tick(); }; $('#tp-b').onclick = () => { closeModal(); act({ t: 'decide', v: b.id }); tick(); }; return; }
  if (p.key === 'esperad') { const u = U(s, i.u); modal(`<h3>✋ Esperad</h3><p style="font-size:14px">${esc(C(D, u).name)} puede evitar el combate contra ${esc(C(D, U(s, i.foe)).name)} sumando una herida. ¿Lo haces?</p><div class="btns"><button class="btn gold" id="es-y">Evitar combate (+1 herida)</button><button class="btn" id="es-n">Combatir</button></div>`); $('#es-y').onclick = () => { closeModal(); act({ t: 'decide', v: true }); tick(); }; $('#es-n').onclick = () => { closeModal(); act({ t: 'decide', v: false }); tick(); }; return; }
  if (p.key === 'fire-extra') { modal(`<h3>🔥 El fuego se propaga</h3><p style="font-size:14px">Sobran ${i.left} foco(s). Elige la estructura que lo recibe:</p><div class="btns">${i.pieces.map(id => { const q = F.pieceById(s, id); return `<button class="btn" data-f="${id}">${{ wall: 'Muralla', gate: 'Puerta', tower: 'Torre', villa: 'Villa' }[q.t] || q.t} (${q.dmg}/${q.res})</button>`; }).join('')}</div>`); $$('[data-f]', $('#modal')).forEach(b => b.onclick = () => { closeModal(); act({ t: 'decide', v: b.dataset.f }); tick(); }); return; }
  if (p.key === 'ele-stand') { const u = U(s, i.u), f = U(s, i.foe); modal(`<h3>🐘 ${esc(C(D, f).name)} en huida arrolla a tus tropas</h3><p style="font-size:14px">${esc(C(D, u).name)} puede plantarle cara y combatirlo: el elefante se detiene ante ella y combaten sin eventos. Si no, el elefante la arrolla.</p><div class="btns"><button class="btn gold" id="es-y">Plantar cara</button><button class="btn" id="es-n">Dejar pasar</button></div>`); $('#es-y').onclick = () => { closeModal(); act({ t: 'decide', v: true }); tick(); }; $('#es-n').onclick = () => { closeModal(); act({ t: 'decide', v: false }); tick(); }; return; }
  if (p.key === 'hero500') { modal(`<h3>🛡 Héroe (${esc(U(s, i.gen) ? C(D, U(s, i.gen)).name : 'General')})</h3><p style="font-size:14px">Tu General asigna un Héroe a la unidad que elijas (+1/+1 defensa y +1 moral). Quedan ${i.left}.</p><div class="btns">${i.cands.map(id => `<button class="btn" data-h="${id}">${esc(C(D, U(s, id)).name)} (${C(D, U(s, id)).cost} pts)</button>`).join('')}</div>`); $$('[data-h]', $('#modal')).forEach(b => b.onclick = () => { closeModal(); act({ t: 'decide', v: b.dataset.h }); tick(); }); return; }
  if (p.key === 'rally') { const u = U(s, i.u); modal(`<h3>🏳 ${esc(C(D, u).name)} está rota</h3><p style="font-size:14px">Puedes hacer ahora un chequeo de moral: si lo superas se reorganiza (solo movimiento reducido y sin cargar). Si no lo haces o lo fallas, sigue rota pero puede moverse con movimiento normal.</p><div class="btns"><button class="btn gold" id="ra-y">Chequear moral</button><button class="btn" id="ra-n">No chequear</button></div>`); $('#ra-y').onclick = () => { closeModal(); act({ t: 'decide', v: true }); tick(); }; $('#ra-n').onclick = () => { closeModal(); act({ t: 'decide', v: false }); tick(); }; return; }
  if (p.key === 'rr-die') { const dice = (i.rolls || []).map((r, k) => `<span class="die"${k === i.die ? ' style="outline:2px solid var(--gold2)"' : ''}>${r}</span>`).join(' '); modal(`<h3>🎲 Repetir un dado</h3><p style="font-size:14px">Tirada de ${i.stage === 'hit' ? 'impactar' : 'herir'}: <b>${i.hits}</b> de ${i.n} con valor ${i.A} contra ${i.D}.</p><p>${dice}</p><p style="font-size:13px">Tu General puede repetir 1 dado (una vez por turno): se repite el dado fallado marcado y te quedas con el segundo resultado.</p><div class="btns"><button class="btn gold" id="rr-y">Repetir el dado</button><button class="btn" id="rr-n">Mantener</button></div>`); $('#rr-y').onclick = () => { closeModal(); act({ t: 'decide', v: true }); tick(); }; $('#rr-n').onclick = () => { closeModal(); act({ t: 'decide', v: false }); tick(); }; return; }
  const what = p.key === 'rr-hit' ? 'impactar' : 'herir'; const dice = (i.rolls || []).map(r => `<span class="die">${r}</span>`).join(' ');
  modal(`<h3>🎲 Repetir tirada</h3><p style="font-size:14px">Tirada de ${what}: <b>${i.hits}</b> de ${i.n} con valor ${i.A} contra ${i.D}.</p><p>${dice}</p><p style="font-size:13px">Puedes repetir la tirada completa de ${what} y quedarte con el segundo resultado (solo una vez).</p><div class="btns"><button class="btn gold" id="rr-y">Repetir</button><button class="btn" id="rr-n">Mantener</button></div>`);
  $('#rr-y').onclick = () => { closeModal(); act({ t: 'decide', v: true }); tick(); }; $('#rr-n').onclick = () => { closeModal(); act({ t: 'decide', v: false }); tick(); };
}
function faceModal() {
  const s = A.s, D = A.D; const p = s.pending; const u = U(s, p.u); const dirs = [['↑', -Math.PI / 2], ['↗', -Math.PI / 4], ['→', 0], ['↘', Math.PI / 4], ['↓', Math.PI / 2], ['↙', 3 * Math.PI / 4], ['←', Math.PI], ['↖', -3 * Math.PI / 4]];
  const ok = (a) => { const pose = { x: u.x, y: u.y, a }; return M.inBoard(s, u, pose) && M.poseFree(s, u, pose); };
  modal(`<h3>🛡 ${esc(C(D, u).name)} se recupera</h3>` + (p.face ? `<p style="font-size:14px">Queda en el mismo lugar: elige la orientación que desees.</p><div class="btns">${dirs.map(([l, a], i) => `<button class="btn" data-d="${i}" ${ok(a) ? '' : 'disabled'}>${l}</button>`).join('')}<button class="btn gold" id="fc-k">Mantener</button></div>` : `<p style="font-size:14px">Sigue trabada: no cambia de orientación.</p><div class="btns"><button class="btn gold" id="fc-k">Aceptar</button></div>`)
    + (p.ele ? `<p style="font-size:13px">La tirada iguala exactamente la moral de los elefantes: los conductores pueden matarlos para evitar males mayores (la unidad se destruye).</p><div class="btns"><button class="btn red" id="fc-x">Que los conductores los maten</button></div>` : ''));
  $('#fc-k').onclick = () => { closeModal(); act({ t: 'face', u: p.u }); tick(); };
  $$('[data-d]', $('#modal')).forEach(b => b.onclick = () => { closeModal(); act({ t: 'face', u: p.u, a: dirs[Number(b.dataset.d)][1] }); tick(); });
  if (p.ele) $('#fc-x').onclick = () => { closeModal(); act({ t: 'face', u: p.u, kill: true }); tick(); };
}
function followModal() {
  const s = A.s, D = A.D; const p = s.pending; const u = U(s, p.u), e = U(s, p.e);
  modal(`<h3>↩ Repliegue</h3><p style="font-size:14px">${esc(C(D, u).name)} se repliega. ${esc(C(D, e).name)} (mueve ${p.emv} UD, el repliegue es de ${+p.d.toFixed(2)} UD): ¿mantienes la posición o sigues manteniendo el contacto?</p><div class="btns"><button class="btn" id="fw-n">Mantener posición</button><button class="btn gold" id="fw-y">Seguir (mantener contacto)</button></div>`);
  $('#fw-n').onclick = () => { closeModal(); act({ t: 'follow', follow: false }); tick(); };
  $('#fw-y').onclick = () => { closeModal(); act({ t: 'follow', follow: true }); tick(); };
}
function eventModal() {
  const s = A.s, D = A.D; const p = s.pending; if (!p) return; const f = p.fight; const who = p.who; const atk = U(s, f.atk), def = U(s, f.def);
  const mine = who === atk.owner ? 'att' : 'def';
  const rnd = f.rand ? D.events[f.rand] : null;
  const hand = s.players[who].hand.map((c, i) => ({ c, i, ev: D.events[K.cardEvent(D, c)] })).filter(x => K.eventPlayable(D, s, x.ev.id, f.type));
  modal(`<h3>${f.type === 'shoot' ? '🏹 Disparo' : '⚔ Combate'}: ${esc(C(D, atk).name)} → ${esc(C(D, def).name)}</h3>
    ${rnd ? `<div class="bigcard" style="margin-bottom:10px"><div class="e"><div class="ty">EVENTO ALEATORIO ${(rnd.icons || []).map(i => EVICO[i]).join(' ')}</div><h4>${esc(rnd.name)}</h4><p>${esc(rnd.text)}</p></div></div>` : ''}
    ${f.evs.length ? `<p style="font-size:13px">Ya jugados: ${f.evs.map(e => esc(D.events[e.id].name) + ' (' + esc(s.players[e.by].name) + ')').join(', ')}</p>` : ''}
    <p style="font-size:13.5px">${esc(s.players[who].name)}: puedes jugar <b>un</b> evento de tu mano (solo te beneficia a ti).</p>
    <div class="row" id="ev-h">${hand.map(x => `<div class="acard" data-i="${x.i}"><div class="o" style="background:#555;color:#ddd">${esc(D.orders[K.cardOrder(D, x.c)].name)}</div><div class="e"><span>${(x.ev.icons || []).map(i => EVICO[i]).join('')}</span>${esc(x.ev.name)}</div></div>`).join('')}</div>
    <div id="ev-d" style="font-size:13px;margin-top:8px;color:var(--mut)">Toca un evento para ver su texto.</div>
    <div class="btns">${f.rand2 != null && f.rand2Who === who ? `<div class="bigcard" style="margin:6px 0"><div class="e"><div class="ty">2º EVENTO (ÉLITE)</div><h4>${esc(D.events[f.rand2].name)}</h4><p>${esc(D.events[f.rand2].text)}</p></div></div><button class="btn gold" id="ev-p1">Aplicar el primero</button><button class="btn gold" id="ev-p2">Aplicar el segundo</button>` : ''}${(f.rand2 == null || f.rand2Who !== who) ? K.eliteOptions(D, s, f, who).map(o => o === 'extra' ? '<button class="btn" id="ev-ex">★★ Élite: 2º evento aleatorio</button>' : '<button class="btn" id="ev-two">★★ Élite: usar 2 eventos de mano</button>').join('') : ''}${K.freeJab(D, s, f, who) ? '<button class="btn gold" id="ev-fj">🏹 Adelmar: ¡Lanzad Jabalinas! gratis</button>' : ''}${K.canRedraw(D, s, f, who) ? '<button class="btn" id="ev-redraw">★ Veterano: repetir evento aleatorio</button>' : ''}<button class="btn" id="ev-no">No jugar evento</button><button class="btn gold" id="ev-yes" disabled>Jugar evento</button></div>`);
  let pick = null;
  $$('#ev-h .acard').forEach(el => el.onclick = () => { pick = Number(el.dataset.i); $$('#ev-h .acard').forEach(x => x.classList.toggle('sel', x === el)); const ev = hand.find(x => x.i === pick).ev; $('#ev-d').innerHTML = `<b>${esc(ev.name)}:</b> ${esc(ev.text)}`; $('#ev-yes').disabled = false; });
  for (const [id, a] of [['#ev-ex', { elite: 'extra' }], ['#ev-two', { elite: 'two' }], ['#ev-p1', { pick: 1 }], ['#ev-p2', { pick: 2 }]]) if ($(id)) $(id).onclick = () => { closeModal(); act({ t: 'event', ...a }); tick(); };
  if ($('#ev-fj')) $('#ev-fj').onclick = () => { closeModal(); act({ t: 'event', free: 'jab' }); tick(); };
  if ($('#ev-redraw')) $('#ev-redraw').onclick = () => { closeModal(); act({ t: 'event', redraw: true }); tick(); };
  $('#ev-no').onclick = () => { closeModal(); act({ t: 'event', card: null }); tick(); };
  $('#ev-yes').onclick = () => { closeModal(); act({ t: 'event', card: pick }); tick(); };
}
// bucle de espera por evento: lo dispara refresh
function endModal() {
  const s = A.s; const w = s.over.winner; const tmS = (o) => (s.team ? s.team[o] : o); const human = A.vsAI ? (w === tmS(A.seat)) : true;
  if (A.vsAI && !A.online) { oppCommit(); learn(w !== tmS(A.seat)); }
  SFX.play(A.vsAI && !human ? 'lose' : 'win');
  LS.del(A.saveKey);
  { const c2 = c2State(); if (c2 && s.cfg.camp2 === c2.id + ':' + c2.hist.length && A.vsAI && !A.online) { campAfterBattle(s); return; } }
  if (A.camp && A.vsAI && !A.online) { campRecord(human); A.camp = null; }
  modal(`<h3 style="text-align:center;font-size:26px;color:${R.COLORS[s.team ? s.team.indexOf(w) : w].light}">${A.vsAI ? (human ? '¡Victoria!' : 'Derrota') : 'Victoria del bando de ' + esc(s.players[(s.team ? s.team.indexOf(w) : w)].name)}</h3><p style="text-align:center">${esc(s.over.why)}</p><p style="text-align:center;color:var(--mut);font-size:13px">Turnos jugados: ${s.turn}</p><div class="btns" style="justify-content:center"><button class="btn" id="en-m">Menú</button>${campState() ? '<button class="btn gold" id="en-c">Campaña</button>' : ''}<button class="btn gold" id="en-r">Nueva batalla</button></div>`);
  if ($('#en-c')) $('#en-c').onclick = () => { closeModal(); showMenu(); campModal(); };
  $('#en-m').onclick = () => { closeModal(); showMenu(); }; $('#en-r').onclick = () => { closeModal(); openSetup(); };
}
// ---- Adaptación al estilo del jugador humano (modelo del rival) ----
// Perfil persistente (media móvil entre partidas) + observación en vivo de la partida actual.
const OPP0 = { n: 0, aggr: 0.3, shoot: 0.2, shooters: 0.2, mounted: 0.2 };
function oppProfile() { return { ...OPP0, ...LS.get('onus_opp', {}) }; }
function oppObserve(n0) { // cuenta las acciones del humano a partir del registro
  if (!A.vsAI || A.online || !A.s) return; const s = A.s; const c = A.oppLive = A.oppLive || { charge: 0, shoot: 0, move: 0 };
  for (let i = n0; i < s.log.length; i++) { const l = s.log[i]; const id = l.kind === 'melee' || l.kind === 'shoot' || l.kind === 'charge' ? (l.atk ?? l.u) : l.u; const u = id != null ? s.units.find(x => x.id === id) : null;
    if (!u || u.owner !== A.seat) continue; if (l.kind === 'charge' || l.kind === 'melee') c.charge++; else if (l.kind === 'shoot' || l.kind === 'jav' || l.kind === 'aim') c.shoot++; else if (l.kind === 'move') c.move++; }
}
function oppComposition() { // proporción de puntos del humano en tiradores y montados
  const s = A.s, D = A.D; if (!s) return null; let tot = 0, sh = 0, mt = 0;
  for (const u of s.units) { if (u.owner !== A.seat) continue; const cc = D.units[u.card]; if (!cc) continue; const v = cc.cost || 1; tot += v; if (cc.shooter) sh += v; if (cc.mounted) mt += v; }
  return tot ? { shooters: sh / tot, mounted: mt / tot } : null;
}
function oppNow() { // perfil combinado: histórico + partida en curso (la partida pesa más según avanza)
  const p = oppProfile(), c = A.oppLive, comp = oppComposition(); const q = { ...p };
  if (comp) { const w = 0.5; q.shooters = p.n ? p.shooters * (1 - w) + comp.shooters * w : comp.shooters; q.mounted = p.n ? p.mounted * (1 - w) + comp.mounted * w : comp.mounted; }
  if (c) { const tot = c.charge + c.shoot + c.move; if (tot >= 6) { const w = Math.min(0.7, tot / 60); q.aggr = p.aggr * (1 - w) + (c.charge / tot) * w; q.shoot = p.shoot * (1 - w) + (c.shoot / tot) * w; } }
  return q;
}
function oppCommit() { // al terminar la partida: actualizar el perfil persistente
  const c = A.oppLive; const comp = oppComposition(); const p = oppProfile(); if (!c) return; const tot = c.charge + c.shoot + c.move; if (tot < 6) return;
  const n = p.n + 1; const a = Math.max(0.25, 1 / n); const mix = (o, v) => o * (1 - a) + v * a;
  const np = { n, aggr: mix(p.aggr, c.charge / tot), shoot: mix(p.shoot, c.shoot / tot), shooters: comp ? mix(p.shooters, comp.shooters) : p.shooters, mounted: comp ? mix(p.mounted, comp.mounted) : p.mounted };
  LS.set('onus_opp', np); A.oppLive = null;
}
const clampW = (W, k, m) => { const d = AI.DEFAULT_W[k] ?? W[k]; W[k] = Math.min(d * 3, Math.max(d / 3, (W[k] ?? d) * m)); };
function adaptW(W, q, level) { // contrarresta el estilo observado; la fuerza crece con las partidas vistas
  if (level === 'easy') return W; const st = Math.min(1, 0.35 + (q.n || 0) * 0.15) * (level === 'hard' ? 1 : 0.6); const r = { ...W }; const m = (k, f) => clampW(r, k, 1 + (f - 1) * st);
  if (q.aggr < 0.22) { m('adv', 1.3); m('charge', 1.3); m('aggr', 1.3); m('safety', 0.8); } // rival pasivo: presionarle
  else if (q.aggr > 0.42) { m('safety', 1.3); m('support', 1.3); m('keep', 1.2); m('charge', 0.85); } // rival agresivo: aguantar y contraatacar
  if (q.shoot > 0.3 || q.shooters > 0.35) { m('adv', 1.25); m('charge', 1.2); m('flank', 1.3); m('safety', 0.8); } // mucho disparo: cerrar distancia
  if (q.mounted > 0.3) { m('form', 1.4); m('keep', 1.2); m('support', 1.2); } // mucha caballería: formación cerrada
  return r;
}
function effW() { const lv = A.level; if (!A.vsAI || A.online || lv === 'easy') return A.used.W; try { return adaptW(A.used.W, oppNow(), lv); } catch (e) { return A.used.W; } }
function oppSummary() { const p = oppProfile(); if (!p.n) return ''; const tags = []; tags.push(p.aggr > 0.42 ? 'agresivo' : p.aggr < 0.22 ? 'defensivo' : 'equilibrado'); if (p.shoot > 0.3 || p.shooters > 0.35) tags.push('mucho disparo'); if (p.mounted > 0.3) tags.push('mucha caballería'); return ` Tu estilo (${p.n} partidas): ${tags.join(', ')}; la IA se adapta a él.`; }
// autoaprendizaje en el navegador: (1+1)-ES sobre los pesos de la IA según resultados contra el humano
function learn(aiWon) { // autoaprendizaje en el navegador: (1+1)-ES con línea base móvil, por nivel
  const lv = A.level; const l = LS.get('onus_learn', { games: 0, aiWins: 0 }); l.games++; if (aiWon) l.aiWins++;
  const hist = LS.get('onus_hist', {}); const h = hist[lv] || { n: 0, wins: 0, base: 0.5, recent: [] };
  h.n++; if (aiWon) h.wins++; h.recent = [...(h.recent || []), aiWon ? 1 : 0].slice(-20); hist[lv] = h; LS.set('onus_hist', hist);
  LS.set('onus_learn', l); if (lv === 'easy') return;
  let margin = 0; try { const sc = AI.score(A.D, A.s); margin = A.seat != null && (A.s.team ? A.s.team[A.seat] : A.seat) === 0 ? -sc : sc; } catch { }
  const r = (aiWon ? 1 : 0) + 0.3 * margin; // resultado de la IA (victoria + margen)
  const saved = LS.get('onus_w', {}); const used = A.used.W; const cur = saved[lv] || weightsFor(lv); const nw = {};
  const better = r > h.base; // ¿mejor que su rendimiento medio reciente?
  for (const k of Object.keys(cur)) { const d = (used[k] ?? cur[k]) - cur[k]; const v = cur[k] + d * (better ? 0.5 : -0.2); const D0 = AI.DEFAULT_W[k] ?? cur[k]; nw[k] = Math.min(D0 * 3, Math.max(D0 / 3, v, 0.05)); }
  saved[lv] = nw; LS.set('onus_w', saved); h.base = 0.85 * h.base + 0.15 * r; hist[lv] = h; LS.set('onus_hist', hist);
}

// ---------------- Tablero: render e interacción ----------------
let raf = 0;
let camT = 0;
function redrawCam() { if (!A._stands || !A.view.mode3d) return redraw(); if (raf) return; raf = requestAnimationFrame(() => { raf = 0; const s = A.s; if (!s || $('#screen-game').hidden) return; R.compose3D(A.view, R.flatFor(A.view), s, A.D, A._stands, { fast: true }); clearTimeout(camT); camT = setTimeout(redraw, 140); }); }
function redraw() { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; draw(); }); }
function animPose(u) { const a = A.anim[u.id]; if (!a) return null; const t = (performance.now() - a.t0) / a.dur; if (t >= 1) { delete A.anim[u.id]; return null; } const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; return { x: a.from.x + (u.x - a.from.x) * e, y: a.from.y + (u.y - a.from.y) * e, a: a.from.a + G.norm(u.a - a.from.a) * e }; }
function draw() {
  const s = A.s; if (!s || $('#screen-game').hidden) return; const V = A.view, D = A.D, ui = A.ui; if (!V.w) V.resize();
  V.W = s.W; V.H = s.H; const m3 = V.mode3d, stands = []; const v = m3 ? R.flatFor(V) : V; ui.showZones = ui.zones || ['deploy'].includes(s.phase);
  R.drawBoard(v, s, ui);
  const seat = seatNow(); let animating = false;
  if (ui.trail && !['deploy', 'general', 'over'].includes(s.phase)) R.drawLastTurn(v, s, D, s.active, 0.9, (s.team ? s.players.map((_, i) => i).filter(i => s.team[i] === s.team[seat]) : [seat]));
  R.drawLinks(v, s, D);
  // zona de colocación
  if (s.pending?.kind === 'terr' && isHuman(s.pending.who)) { const m = s.pending; const a = v.toScreen({ x: m.reg.x0, y: m.reg.y0 }), b = v.toScreen({ x: m.reg.x1, y: m.reg.y1 }); v.ctx.fillStyle = 'rgba(200,160,60,0.14)'; v.ctx.fillRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y)); }
  if (s.pending?.kind === 'evplace' && isHuman(s.pending.who)) for (const m of s.pending.items) { const a = v.toScreen({ x: m.reg.x0, y: m.reg.y0 }), b = v.toScreen({ x: m.reg.x1, y: m.reg.y1 }); v.ctx.fillStyle = m.u === ui.evSel ? 'rgba(80,220,120,0.16)' : 'rgba(80,220,120,0.06)'; v.ctx.fillRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y)); }
  if (s.phase === 'deploy' && ui.deploySel && myTurnHuman()) for (let zk = 0; zk < (s.cfg.zoneSet?.[s.deployTurn]?.length || 1); zk++) { const z = T.zoneOf(s, s.deployTurn, zk); const a = v.toScreen({ x: z.x0, y: z.y0 }), b = v.toScreen({ x: z.x1, y: z.y1 }); v.ctx.fillStyle = 'rgba(80,220,120,0.14)'; v.ctx.fillRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y)); }
  const sel0 = selUnit();
  const list = s.units.filter(u => u.placed && u.st !== 'dead').slice().sort((a, b) => (a.st === 'flee' ? -1 : 0) - (b.st === 'flee' ? -1 : 0) || a.y - b.y);
  for (const u of list) {
    const hid = u.hidden && (A.vsAI ? u.owner !== A.seat : u.owner !== (s.phase === 'deploy' ? s.deployTurn : ((s.cfg.opts?.fog || u.fortHid) ? seatNow() : -1))); const ap = animPose(u); if (ap) animating = true;
    if (m3) stands.push({ u, pose: ap ? { x: ap.x, y: ap.y, a: ap.a } : { x: u.x, y: u.y, a: u.a }, hid, hl: !!sel0 && sel0.id === u.id, onload: redraw }); else R.drawUnit(v, s, D, u, { pose: ap || undefined, hidden: hid, onload: redraw });
  }
  if (ui.trail && s.players[s.active]?.ai && !['deploy', 'general', 'over'].includes(s.phase)) { if (R.drawLiveTurn(v, s, D, A.flash = A.flash || {}, performance.now())) animating = true; }
  // selección y opciones
  const sel = selUnit();
  if (ui.tool === 'order') { for (const id of ui.orderElig || []) { const u = U(s, id); R.drawSelection(v, u, ui.orderSel.includes(id) ? '#3dd16f' : '#f1d58a', 0.15); } }
  if (sel) R.drawSelection(v, sel, '#fff');
  if (s.phase === 'general' && myTurnHuman()) for (const u of alive(s, s.genTurn)) R.drawSelection(v, u, '#f1d58a', 0.1);
  if (sel && ui.tool === 'move' && !ui.preview) {
    const seen = new Set(); const ctx = v.ctx; for (const o of ui.opts) { if (o.kind !== 'move' && o.kind !== 'free') continue; const k = Math.round(o.pose.x * 2) + ',' + Math.round(o.pose.y * 2); if (seen.has(k)) continue; seen.add(k); const p = v.toScreen(o.pose); ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(3, v.k * 0.12), 0, 7); ctx.fillStyle = o.mode === 'forced' ? 'rgba(180,90,230,.55)' : o.mode === 'reduced' ? 'rgba(255,170,60,.6)' : 'rgba(80,170,255,.65)'; ctx.fill(); }
  }
  if (sel && ui.tool === 'charge') {
    for (const o of ui.opts) { if (o.kind !== 'charge') continue; const e = U(s, o.target); if (ui.chargeT !== o.target) { R.drawSelection(v, e, '#ff5a4a', 0.12); } }
    if (ui.chargeT) { const shown = ui.opts.filter(o => o.kind === 'charge' && o.target === ui.chargeT); shown.forEach(o => R.drawGhost(v, D, sel, o.pose, '#ff5a4a', ui.preview === o ? 0.5 : 0.18, String(o.dice) + (o.wrap ? '+' : ''))); }
  }
  if (sel && ui.tool === 'pursue') for (const o of ui.opts) { const e = U(s, o.target); R.drawSelection(v, e, '#ff5a4a', 0.12); }
  if (ui.preview && sel) R.drawGhost(v, D, sel, ui.preview.pose, ui.preview.kind === 'charge' ? '#ff5a4a' : '#5ab0ff', 0.4);
  if (sel && s.phase === 'shooting' && ui.shoot) { for (const t of ui.shoot) { const e = U(s, t.target); R.drawSelection(v, e, t.short ? '#ff9a2a' : '#ffd24a', 0.15); R.arrow(v, G.frontCenter(sel), G.nearestPointOnRect(G.frontCenter(sel), e), t.obstructed ? '#ffffff55' : '#ff9a2aaa', 2, [4, 4], 7); } }
  if (s.phase === 'combat') for (const f of T.fightList(D, s)) { const a = U(s, f.a), b = U(s, f.b); if (f.link.done !== s.turn) R.icon(v, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, '⚔', '#c0392b'); }
  if (m3) { A._stands = stands; R.compose3D(V, v, s, D, stands, {}); } else A._stands = null;
  if (animating) redraw();
}
function hitUnit(w, filter) { const s = A.s; let best = null; for (const u of s.units) { if (!u.placed || u.st === 'dead' || (filter && !filter(u))) continue; for (const r of G.footprint(u)) { if (G.pointInRect(w, r, 0.05)) { if (!best || u.y > best.y) best = u; } } } return best; }
function nearestUnit(w, filter, maxd = 1.1) { const s = A.s; let best = null, bd = maxd; for (const u of s.units) { if (!u.placed || u.st === 'dead' || (filter && !filter(u))) continue; const d = G.dist(w, u); if (d < bd) { bd = d; best = u; } } return best; }

function onTap(sx, sy) {
  const s = A.s, D = A.D, ui = A.ui, v = A.view; let w = v.toWorld(sx, sy);
  if (v.mode3d) { const h = R.standAt(v, sx, sy); if (h) w = { x: h.wx, y: h.wy }; }
  const hid = (u) => u.hidden && (A.vsAI ? u.owner !== A.seat : ((s.cfg.opts?.fog || u.fortHid) ? u.owner !== seatNow() : true));
  const anyU = hitUnit(w) || nearestUnit(w, null, 0.9);
  if (s.pending?.kind === 'evplace' && isHuman(s.pending.who) && !s.over) { evPlaceTap(w); return; }
  if (s.pending?.kind === 'terr' && isHuman(s.pending.who) && !s.over) { terrTap(w); return; }
  if (!myTurnHuman()) { if (anyU && !hid(anyU)) { ui.inspect = anyU.id; setTab('unit'); updatePanel(); if (window.innerWidth <= 900) $('#panel').classList.add('open'); } return; }
  const who = whoActs();
  // Despliegue
  if (s.phase === 'deploy') {
    if (ui.deploySel) { const u = U(s, ui.deploySel); const a = (s.side ? s.side[who] : s.team ? s.team[who] : who) ? Math.PI / 2 : -Math.PI / 2; const z = T.zoneOf(s, who); let x = Math.max(z.x0 + 1.05, Math.min(z.x1 - 1.05, w.x)), y = Math.max(z.y0 + 0.64, Math.min(z.y1 - 0.64, w.y)); x = Math.round(x * 4) / 4; y = Math.round(y * 4) / 4; if (T.deployValid(D, s, u.id, x, y, a)) { const pq = T.stackPartner(D, s, u); const stk = !!pq && confirm(`¿Desplegar ${C(D, u).name} apilada con ${C(D, pq).name}? (complementarias: la auxiliar debajo, la principal encima)`); if (act({ t: 'deploy', u: u.id, x, y, a, stack: stk })) { ui.deploySel = null; tick(); } } else toast('No cabe ahí'); return; }
    return;
  }
  if (s.phase === 'general') { const u = hitUnit(w, x => x.owner === s.genTurn) || nearestUnit(w, x => x.owner === s.genTurn, 1.4); if (u && act({ t: 'general', u: u.id })) tick(); return; }
  if (ui.tool === 'order') { const u = hitUnit(w, x => ui.orderElig.includes(x.id)) || nearestUnit(w, x => ui.orderElig.includes(x.id), 1.3); if (u) { const i = ui.orderSel.indexOf(u.id); if (i >= 0) ui.orderSel.splice(i, 1); else if (ui.orderSel.length < ui.orderLim) ui.orderSel.push(u.id); else { ui.orderSel.shift(); ui.orderSel.push(u.id); } refresh(); } return; }
  if (s.phase === 'movement' || s.phase === 'skirmish') {
    const sel = selUnit();
    if (sel && ui.tool === 'move') {
      const near = ui.opts.filter(o => (o.kind === 'move' || o.kind === 'free') && G.dist(o.pose, w) < 0.75).sort((a, b) => G.dist(a.pose, w) - G.dist(b.pose, w));
      if (near.length) { const d0 = G.dist(near[0].pose, w); const group = near.filter(o => G.dist(o.pose, near[0].pose) < 0.3); group.sort((a, b) => Math.abs(G.norm(a.pose.a - sel.a)) - Math.abs(G.norm(b.pose.a - sel.a))); if (ui.preview && group.includes(ui.preview)) { confirmPreview(); return; } ui.cands = group; ui.ci = 0; ui.preview = group[0]; refresh(); return; }
    }
    if (sel && (ui.tool === 'charge' || ui.tool === 'pursue')) {
      const e = hitUnit(w, x => x.owner !== sel.owner) || nearestUnit(w, x => x.owner !== sel.owner, 1.2);
      if (ui.chargeT) { const g = ui.opts.filter(o => o.kind === 'charge' && o.target === ui.chargeT); const best = g.sort((a, b) => G.dist(a.pose, w) - G.dist(b.pose, w))[0]; if (best && G.dist(best.pose, w) < 1.4) { if (ui.preview === best) { confirmPreview(); return; } ui.preview = best; ui.cands = [best]; refresh(); return; } }
      if (e && ui.opts.some(o => o.kind === 'charge' && o.target === e.id)) { ui.chargeT = e.id; ui.preview = null; const g = ui.opts.filter(o => o.kind === 'charge' && o.target === e.id); if (g.length === 1) ui.preview = g[0]; toast('Elige el lado y las secciones (número = dados)'); refresh(); return; }
    }
    // seleccionar unidad propia activa
    const u = hitUnit(w, x => x.owner === who) || nearestUnit(w, x => x.owner === who && x.act, 0.9);
    if (u) { if (u.act || true) { if (u.act && u.st !== 'dead') reselect(u.id); else { ui.sel = null; ui.inspect = u.id; } ui.inspect = u.id; setTab('unit'); refresh(); if (window.innerWidth <= 900 && !u.act) $('#panel').classList.add('open'); } return; }
    const en = hitUnit(w); if (en && !hid(en)) { ui.inspect = en.id; setTab('unit'); refresh(); if (window.innerWidth <= 900) $('#panel').classList.add('open'); return; }
    clearSel(); ui.inspect = null; refresh(); return;
  }
  if (s.phase === 'shooting') {
    const sel = selUnit();
    if (sel && ui.shoot) { const e = hitUnit(w, x => ui.shoot.some(t => t.target === x.id)) || nearestUnit(w, x => ui.shoot.some(t => t.target === x.id), 1.2); if (e) { const t = ui.shoot.find(t => t.target === e.id); modal(`<h3>Disparar a ${esc(C(D, e).name)}</h3><p>Distancia ${t.dist} UD · ${t.short ? '<b>corta</b> (4 dados)' : '<b>larga</b> (2 dados)'} · impacta por ${({ front: 'el frente', back: 'la retaguardia', left: 'el flanco', right: 'el flanco' })[t.side]}${t.obstructed ? ' · <b>línea de visión obstruida (−1/−1)</b>' : ''}</p><div class="btns"><button class="btn" id="sh-n">Cancelar</button><button class="btn red" id="sh-y">🏹 Disparar</button></div>`); $('#sh-n').onclick = closeModal; $('#sh-y').onclick = () => { closeModal(); const id = sel.id; clearSel(); if (act({ t: 'shoot', u: id, target: e.id })) tick(); }; return; } }
    const u = hitUnit(w, x => x.owner === who) || nearestUnit(w, x => x.owner === who, 0.9);
    if (u) { ui.sel = u.id; ui.inspect = u.id; ui.shoot = T.shootTargets(D, s, u); if (!ui.shoot.length) { ui.shoot = null; toast(u.shot ? 'Ya ha disparado' : 'Sin blancos o no puede disparar'); } setTab('unit'); refresh(); return; }
    const en = hitUnit(w); if (en && !hid(en)) { ui.inspect = en.id; refresh(); } return;
  }
  const u = anyU; if (u && !hid(u)) { ui.inspect = u.id; setTab('unit'); refresh(); if (window.innerWidth <= 900) $('#panel').classList.add('open'); }
}

// ---------------- Eventos de entrada ----------------
function bindGame() {
  const cv = $('#board'); const ptrs = new Map(); let drag = null, pinch = null, moved = 0, t0 = 0;
  cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.offsetX, y: e.offsetY }); moved = 0; t0 = performance.now(); if (ptrs.size === 1) drag = { x: e.offsetX, y: e.offsetY }; else if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x) }; } });
  cv.addEventListener('pointermove', (e) => {
    if (!ptrs.has(e.pointerId)) return; const p = ptrs.get(e.pointerId); const dx = e.offsetX - p.x, dy = e.offsetY - p.y; p.x = e.offsetX; p.y = e.offsetY;
    if (ptrs.size === 2 && pinch) { const [a, b] = [...ptrs.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); A.view.zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, d / pinch.d); pinch.d = d; moved += 10; redrawCam(); }
    else if (ptrs.size === 1) { moved += Math.abs(dx) + Math.abs(dy); if (moved > 8) { if (A.camMode === 'pan') { A.view.px += dx; A.view.py += dy; A.view.clampPan(); redrawCam(); } else if (A.camMode === 'tilt') { A.view.yawUser = true; A.view.setYaw(A.view.yaw - dx * 0.4); A.view.pitch = Math.max(28, Math.min(80, A.view.pitch + dy * 0.25)); redrawCam(); } } }
  });
  const up = (e) => { if (!ptrs.has(e.pointerId)) return; const wasOne = ptrs.size === 1; ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null; if (wasOne && moved < 9 && performance.now() - t0 < 600) onTap(e.offsetX, e.offsetY); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', (e) => { ptrs.delete(e.pointerId); pinch = null; });
  cv.addEventListener('wheel', (e) => { e.preventDefault(); A.view.zoomAt(e.offsetX, e.offsetY, e.deltaY < 0 ? 1.15 : 1 / 1.15); redrawCam(); }, { passive: false });
  $('#b-faq').onclick = () => { if (!A.s) return; faqModal(faqContext(null), null); };
  $('#b-more').onclick = (e) => { e.stopPropagation(); const m = $('#b-more-menu'); if (!m.hidden) { m.hidden = true; return; } m.innerHTML = ['b-faq', 'b-trail', 'b-zones', 'b-slow'].map(id => { const b = $('#' + id); return `<button data-t="${id}">${b.innerHTML.includes('<svg') ? '' : esc(b.textContent) + ' '}${esc(b.title || id)}</button>`; }).join(''); m.hidden = false; $$('[data-t]', m).forEach(x => x.onclick = (ev) => { ev.stopPropagation(); m.hidden = true; $('#' + x.dataset.t).click(); }); };
  document.addEventListener('click', (e) => { const m = $('#b-more-menu'); if (m && !m.hidden && !m.contains(e.target)) m.hidden = true; });
  $('#b-replay').onclick = () => replayLast(); $('#b-undo').onclick = () => undoModal(); $('#b-slow').onclick = () => { A.settings.slow = !A.settings.slow; LS.set('onus_settings', A.settings); $('#b-slow').textContent = A.settings.slow ? '×½' : '×1'; toast(A.settings.slow ? 'Seguimiento a media velocidad' : 'Seguimiento a velocidad normal'); }; $('#b-slow').textContent = A.settings.slow ? '×½' : '×1';
  $('#b-fit').onclick = () => { A.view.roll = 0; A.view.fit(); redraw(); };
  const camBtn = (id, mode) => { $(id).onclick = () => { A.camMode = A.camMode === mode ? null : mode; for (const [i, m] of [['#b-pan', 'pan'], ['#b-tilt', 'tilt']]) $(i).classList.toggle('on', A.camMode === m); toast(A.camMode === 'pan' ? 'Arrastra para mover el mapa' : A.camMode === 'tilt' ? 'Arrastra: arriba/abajo inclina, izquierda/derecha gira' : 'Modo de cámara desactivado'); }; };
  camBtn('#b-pan', 'pan'); camBtn('#b-tilt', 'tilt');
  $('#b-trail').onclick = () => { A.ui.trail = !A.ui.trail; refresh(); };
  $('#b-zones').onclick = () => { A.ui.zones = !A.ui.zones; refresh(); };
  $('#g-panel').onclick = () => { $('#panel').classList.toggle('open'); };
  $$('.tabs button').forEach(b => b.onclick = () => setTab(b.dataset.tab));
  $('#g-menu').onclick = () => {
    modal(`<h3>Partida</h3><div class="btns" style="flex-direction:column;justify-content:stretch"><button class="btn big" id="gm-code">📋 Copiar código de partida</button><button class="btn big" id="gm-surr">🏳 Rendirse…</button><button class="btn big" id="gm-undo">↩ Deshacer acciones de mi turno</button><button class="btn big" id="gm-rules">📖 Guía rápida</button><button class="btn big" id="gm-docs">📄 Documentos PDF</button><button class="btn big" id="gm-set">⚙ Ajustes</button><button class="btn big red" id="gm-quit">Salir al menú</button><button class="btn big" id="gm-c">Volver</button></div>`);
    $('#gm-c').onclick = closeModal; $('#gm-surr').onclick = () => { closeModal(); const s = A.s; if (s.turn > 0 && s.phase !== 'deploy' && s.phase !== 'general') onAction('surrender'); else toast('Aún no se puede rendir'); }; $('#gm-undo').onclick = () => { closeModal(); undoModal(); }; $('#gm-rules').onclick = () => rulesModal(); $('#gm-docs').onclick = () => docsModal(); $('#gm-set').onclick = settingsModal;
    $('#gm-code').onclick = async () => { const c = await encodeState(); try { await navigator.clipboard.writeText(c); toast('Código copiado'); } catch { modal(`<h3>Código</h3><textarea rows="6" style="width:100%">${c}</textarea><div class="btns"><button class="btn gold" id="cc-ok">Cerrar</button></div>`); $('#cc-ok').onclick = closeModal; return; } closeModal(); };
    $('#gm-quit').onclick = () => { closeModal(); clearTimeout(A.timer); showMenu(); };
  };
  new ResizeObserver(() => { if (!$('#screen-game').hidden) { A.view.resize(); redraw(); } }).observe($('#board-wrap'));
  // el modal de eventos se abre cuando hay respuesta humana pendiente
  setInterval(() => { const s = A.s; if (!s || $('#screen-game').hidden || s.over) return; if (s.pending && isHuman(s.pending.who) && $('#modal').hidden && !$('#cover').hidden === false) pendUI(); }, 250);
}
function demoStart() {
  const D = A.D; const tmp = { rng: 5 }; const mk = (f, g) => ({ faction: f, gen: g, units: E.autoArmy(D, tmp, f, 1000, g) });
  const s = E.newGame(D, { points: 1000, seed: 5, terrain: true, river: true, fort: true, players: [{ ...mk('Romanos', 'traianus'), name: 'Jugador 1' }, { ...mk('Dacios', 'decebalus'), name: 'Rival', ai: 'medium' }] });
  A.vsAI = true; A.level = 'medium'; startFromState(s, { vsAI: true, level: 'medium', seat: 0 });
  window.__A = A; window.__E = E;
}
Object.assign(A, { refresh, act, tick, onTap, draw, startFromState });
window.__ONUS = A; A.opp = { now: () => oppNow(), eff: () => effW(), commit: () => oppCommit(), profile: oppProfile }; A.draw = draw; A.endModal = () => { A.over = true; endModal(); }; A.reconnectModal = reconnectModal;
boot();
