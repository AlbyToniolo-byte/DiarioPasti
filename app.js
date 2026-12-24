import * as c from './calcoli.js';

const CHIAVE = 'diario-pasti';
const VUOTO = { alimenti: {}, piano: null, giorni: {} };
const NOMI = { carbo: 'carboidrati', grassi: 'grassi', pro: 'proteine' };
const $ = id => document.getElementById(id);

let stato = VUOTO;
let bloccato = null;
let oggi = c.dataLocale();
let data = oggi;

// ---------- Memoria ----------
function carica() {
  try {
    stato = JSON.parse(localStorage.getItem(CHIAVE)) ?? VUOTO;
    bloccato = null;
  } catch (e) {
    // Con dati illeggibili non si scrive niente: salvare li cancellerebbe.
    bloccato = `I dati salvati non si leggono (${e.message}). Non ho modificato niente.`;
  }
}

// `modifica` lavora su una copia: se il salvataggio fallisce lo schermo non mente.
function salva(modifica) {
  if (bloccato) return false;
  const nuovo = structuredClone(stato);
  modifica(nuovo);
  try {
    localStorage.setItem(CHIAVE, JSON.stringify(nuovo));
  } catch (e) {
    avvisa(`Non salvato: ${e.message}`, null, true);
    return false;
  }
  stato = nuovo;
  disegna();
  return true;
}

const giornoVuoto = { pasti: [] };
const giorno = (d = data) => stato.giorni[d] ?? giornoVuoto;
const modificaGiorno = (f, d = data) => salva(s => f(s.giorni[d] ??= { pasti: [] }));

// Ripristina il giorno com'era, così "Annulla" vale per qualunque modifica.
function conAnnulla(testo, f) {
  const d = data;
  const prima = stato.giorni[d];
  if (modificaGiorno(f)) avvisa(testo, () => {
    aperta = undefined;
    salva(s => { if (prima) s.giorni[d] = prima; else delete s.giorni[d]; });
  });
}

// ---------- DOM ----------
// I testi importati passano sempre da textContent, mai da innerHTML.
function h(tag, attr = {}, ...figli) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attr)) {
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'stile') for (const [p, x] of Object.entries(v)) el.style.setProperty(p, x);
    else if (v === true) el.setAttribute(k, '');
    else if (v !== false && v != null) el.setAttribute(k, v);
  }
  el.append(...figli.flat().filter(x => x != null && x !== false));
  return el;
}

let timer;
function avvisa(testo, annulla, errore) {
  clearTimeout(timer);
  const chiudi = () => $('avviso').replaceChildren();
  $('avviso').replaceChildren(h('span', {}, testo),
    annulla ? h('button', { onclick: () => { chiudi(); annulla(); } }, 'Annulla')
      : errore ? h('button', { onclick: chiudi }, 'Chiudi') : '');
  // Un errore resta finché non lo chiudi.
  if (!errore) timer = setTimeout(chiudi, annulla ? 8000 : 5000);
}

function apri(titolo, ...contenuto) {
  const f = $('finestra');
  f.dataset.p = pastoAperto ?? '';
  f.replaceChildren(
    h('div', { class: 'riga' },
      h('h2', { id: 'titolo-finestra', class: 'cresce', tabindex: '-1' }, titolo),
      h('button', { type: 'button', class: 'testuale', onclick: () => f.close() }, 'Chiudi')),
    ...contenuto);
  if (!f.open) f.showModal();
  $('titolo-finestra').focus();
}

const maiuscola = t => t[0].toUpperCase() + t.slice(1);
const nomeData = d => {
  const [a, m, g] = d.split('-').map(Number);
  const t = new Date(a, m - 1, g).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
  if (d === oggi) return `Oggi, ${t}`;
  return d === c.spostaGiorno(oggi, -1) ? `Ieri, ${t}` : maiuscola(t);
};

// ---------- Azioni ----------
const voceDiario = (pasto, o) => ({
  pasto, voci: o.voci?.map(({ a, g }) => ({ a, g })) ?? null, descrizione: o.descrizione,
  carbo: o.carbo, grassi: o.grassi, pro: o.pro,
});

const registra = (pasto, o) => conAnnulla(`Registrato: ${pasto}`, g => {
  prossimoPasto();
  g.pasti.push(voceDiario(pasto, o));
  if (pasto === 'intra') g.allenamento = true;
  // Le altre dosi proposte valgono solo se il pasto registrato è quello previsto.
  if (o.proposta) delete g.proposte[pasto]; else delete g.proposte;
});

const opzioniDi = pasto => c.opzioni(pasto, { ...stato, allenamento: !!giorno().allenamento });

const daFare = () => c.PASTI.filter(p => p !== 'extra' && (p !== 'intra' || giorno().allenamento)
  && !giorno().pasti.some(x => x.pasto === p));

function vai(d) {
  data = d;
  aperta = undefined;
  disegna();
  scrollTo(0, 0);
}

async function esporta() {
  const file = new File([c.scriviPasti(stato.giorni)], 'pasti.csv', { type: 'text/csv' });
  if (navigator.canShare?.({ files: [file] })) {
    try { return await navigator.share({ files: [file] }); } catch (e) { if (e.name === 'AbortError') return; }
  }
  const url = URL.createObjectURL(file);
  h('a', { href: url, download: file.name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

async function importa(files) {
  try {
    const letti = {};
    for (const f of files) {
      const { testata, righe } = c.leggiCsv(await f.text());
      const tipo = c.tipoCsv(testata);
      if (!tipo) throw new Error(`${f.name} non è tra i file previsti`);
      letti[tipo] = righe;
    }
    let esito = '';
    // Alimenti prima di tutto: piano e pasti ne hanno bisogno.
    const s = structuredClone(stato);
    if (letti.alimenti) s.alimenti = c.importaAlimenti(letti.alimenti);
    if (letti.piano) s.piano = c.importaPiano(letti.piano, s.alimenti);
    const orfano = s.piano?.alternative.flatMap(x => x.voci).find(v => !s.alimenti[v.a]);
    if (orfano) throw new Error(`Il piano usa "${orfano.a}", che manca nel nuovo alimenti.csv`);
    if (letti.pasti) {
      const e = c.importaPasti(letti.pasti, s.giorni, s.alimenti);
      s.giorni = e.giorni;
      esito = `: ${e.aggiunti} giorni aggiunti` + (e.saltati ? `, ${e.saltati} già presenti e lasciati com'erano` : '');
    }
    if (salva(x => Object.assign(x, s))) {
      $('finestra').close();
      avvisa(`Importato${esito}`);
      navigator.storage?.persist?.();
    }
  } catch (e) {
    $('finestra').close();
    avvisa(`Niente importato. ${e.message}`, null, true);
  }
}

// ---------- Pezzi di interfaccia ----------
const numeri = m => c.MACRO.map(k => `${m[k]} ${NOMI[k]}`).join(', ');

// Un ingrediente per riga, come lo pesi.
const dosi = voci => h('ul', { class: voci.length > 4 ? 'dosi tante' : 'dosi', role: 'list' }, voci.map(v =>
  h('li', {}, h('b', {}, v.g || 'q.b.', v.g > 0 && h('small', {}, ' g')), h('span', {}, v.a))));

const campo = (id, testo, controllo) => h('div', { class: 'campo' }, h('label', { for: id }, testo), controllo);

// Errori scritti sotto il campo: i messaggi del browser spariscono da soli.
function controlla(form) {
  for (const x of form.querySelectorAll('.errore-campo')) x.remove();
  let primo;
  for (const i of form.querySelectorAll('input')) {
    const valido = i.checkValidity();
    i.toggleAttribute('aria-invalid', false);
    i.removeAttribute('aria-describedby');
    if (valido) continue;
    i.setAttribute('aria-invalid', 'true');
    i.setAttribute('aria-describedby', `${i.id}-errore`);
    i.closest('.riga, .campo').after(h('p', { id: `${i.id}-errore`, class: 'errore errore-campo' }, i.dataset.errore));
    primo ??= i;
  }
  primo?.focus();
  return !primo;
}

// ---------- Finestre ----------
let pastoAperto = null;

// `indice` nullo = nuovo pasto.
function modificaPasto(pasto, partenza, indice = null) {
  pastoAperto = pasto;
  let voci = partenza?.voci?.every(v => stato.alimenti[v.a]) ? partenza.voci.map(({ a, g }) => ({ a, g })) : null;
  if (!partenza) voci = [];
  const libera = {
    descrizione: partenza?.descrizione ?? '',
    ...Object.fromEntries(c.MACRO.map(k => [k, partenza?.[k] ?? ''])),
  };
  const azione = indice === null ? 'Registra' : 'Salva';

  const conferma = o => {
    const f = g => {
      if (indice === null) prossimoPasto();
      if (indice === null) g.pasti.push(voceDiario(pasto, o)); else g.pasti[indice] = voceDiario(pasto, o);
      delete g.proposte;
    };
    conAnnulla(indice === null ? `Registrato: ${pasto}` : 'Pasto modificato', f);
    $('finestra').close();
  };

  function aGrammi() {
    const totale = h('p', { class: 'totale', 'aria-live': 'polite', 'aria-atomic': 'true' });
    const aggiorna = () => totale.replaceChildren(numeri(c.macroVoci(voci, stato.alimenti)));
    aggiorna();
    const nuovo = h('input', { id: 'nuovo-alimento', list: 'alimenti', autocomplete: 'off', 'data-errore': 'Alimento non in lista. Scegline uno proposto oppure inserisci i macro a mano.' });
    const aggiungi = () => {
      const a = nuovo.value.trim().toLowerCase();
      if (!stato.alimenti[a]) {
        nuovo.setCustomValidity('non in lista');
        return void controlla(nuovo.form);
      }
      voci.push({ a, g: stato.alimenti[a].pezzo ?? 100 });
      aGrammi();
      [...$('finestra').querySelectorAll('.grammi')].at(-1).focus();
    };
    nuovo.addEventListener('input', () => {
      nuovo.setCustomValidity('');
      // Scelta dal menu: si aggiunge senza un altro tocco.
      if (stato.alimenti[nuovo.value] && !Object.keys(stato.alimenti).some(a => a !== nuovo.value && a.startsWith(nuovo.value))) aggiungi();
    });
    apri(maiuscola(pasto), h('form', {
      novalidate: true,
      onsubmit: e => {
        e.preventDefault();
        if (nuovo.value.trim()) return void aggiungi();
        nuovo.setCustomValidity(voci.length ? '' : 'vuoto');
        if (controlla(e.target)) conferma({ voci, descrizione: c.descrivi(voci), ...c.macroVoci(voci, stato.alimenti) });
      },
    },
    voci.map((v, i) => h('div', { class: 'riga' },
      h('label', { class: 'cresce', for: `grammi-${i}` }, v.a, h('span', { class: 'nascosto' }, ', grammi')),
      h('input', {
        id: `grammi-${i}`, class: 'grammi', type: 'number', inputmode: 'decimal', min: 0, max: 5000, step: 'any', required: true, value: v.g,
        'data-errore': `Scrivi i grammi di ${v.a}, da 0 a 5000.`,
        onfocus: e => e.target.select(),
        oninput: e => { v.g = Math.max(0, e.target.valueAsNumber || 0); aggiorna(); },
      }),
      h('span', { 'aria-hidden': 'true' }, 'g'),
      h('button', { type: 'button', class: 'testuale', 'aria-label': `Togli ${v.a}`, onclick: () => { voci.splice(i, 1); aGrammi(); } }, 'Togli'))),
    campo('nuovo-alimento', 'Aggiungi un alimento', nuovo),
    h('datalist', { id: 'alimenti' }, Object.keys(stato.alimenti).sort().map(a => h('option', { value: a }))),
    totale,
    h('button', { class: 'tasto' }, azione),
    h('button', { type: 'button', class: 'testuale', onclick: aMano }, 'Non so i grammi, scrivo i macro')));
  }

  function aMano() {
    const scrivi = (k, attr) => h('input', { id: `mano-${k}`, ...attr, required: true, value: libera[k], oninput: e => { libera[k] = e.target.value; } });
    apri(maiuscola(pasto), h('form', {
      novalidate: true,
      onsubmit: e => {
        e.preventDefault();
        if (controlla(e.target)) conferma({ voci: null, descrizione: libera.descrizione.trim(), ...Object.fromEntries(c.MACRO.map(k => [k, Math.round(Number(libera[k]))])) });
      },
    },
    campo('mano-descrizione', 'Cosa hai mangiato', scrivi('descrizione', { maxlength: 300, pattern: '.*\\S.*', 'data-errore': 'Scrivi cosa hai mangiato.' })),
    c.MACRO.map(k => campo(`mano-${k}`, `${maiuscola(NOMI[k])}, in grammi`,
      scrivi(k, { type: 'number', inputmode: 'decimal', min: 0, max: 2000, step: 'any', 'data-errore': `Scrivi i grammi di ${NOMI[k]}, da 0 a 2000.` }))),
    h('button', { class: 'tasto' }, azione),
    h('button', { type: 'button', class: 'testuale', onclick: () => { voci ??= []; aGrammi(); } }, 'Uso gli alimenti con i grammi')));
  }

  if (voci) aGrammi(); else aMano();
}

function chiudiGiornata() {
  pastoAperto = null;
  const mancanti = daFare();
  const scelte = Object.fromEntries(mancanti.map(p => [p, 0]));
  const lista = Object.fromEntries(mancanti.map(p => [p, opzioniDi(p).filter(o => o.voci)]));
  const risultati = Object.fromEntries(mancanti.map(p => [p, h('div')]));
  const fine = h('div', { 'aria-live': 'polite', 'aria-atomic': 'true' });
  let pasti = [];

  const calcola = () => {
    const ob = stato.piano.obiettivo;
    const fatto = c.somma(giorno().pasti);
    pasti = c.chiudiGiornata(
      mancanti.filter(p => scelte[p] >= 0 && lista[p][scelte[p]]).map(p => ({ pasto: p, voci: segnaFissi(lista[p][scelte[p]].voci) })),
      Object.fromEntries(c.MACRO.map(k => [k, ob[k] - fatto[k]])), stato.alimenti);
    const tot = c.somma([fatto, ...pasti.map(p => c.macroVoci(p.voci, stato.alimenti))]);
    const v = c.verdetto(tot, ob);
    for (const p of mancanti) {
      const nuovo = pasti.find(x => x.pasto === p);
      risultati[p].replaceChildren(nuovo ? dosi(nuovo.voci) : '');
    }
    fine.replaceChildren(
      h('p', { class: 'totale' }, `A fine giornata: ${numeri(tot)}`),
      v === 'SI' ? '' : h('p', { class: 'errore' }, v === 'OVER'
        ? 'Anche riducendo le dosi resti sopra l\'obiettivo.'
        : 'Con questi pasti resti sotto l\'obiettivo, anche aumentando le dosi.'));
  };
  calcola();

  apri('Chiudi la giornata', h('form', {
    onsubmit: e => {
      e.preventDefault();
      conAnnulla('Dosi pronte nei pasti che restano', g => {
        g.proposte = Object.fromEntries(pasti.map(p => [p.pasto, p.voci.map(({ a, g: q }) => ({ a, g: q }))]));
      });
      $('finestra').close();
    },
  },
  h('p', {}, 'Scegli cosa mangerai: gli ingredienti restano quelli, cambiano i grammi.'),
  mancanti.map((p, i) => h('div', { class: 'scelta' },
    campo(`scelta-${i}`, maiuscola(p),
      h('select', { id: `scelta-${i}`, onchange: e => { scelte[p] = Number(e.target.value); calcola(); } },
        lista[p].map((o, n) => h('option', { value: n }, o.voci.map(v => v.a).join(', '))),
        h('option', { value: -1 }, 'Lo salto'))),
    risultati[p])),
  fine,
  h('button', { class: 'tasto' }, 'Usa queste dosi')));
}

// Ciò che si conta a pezzi (piadine, uova, vasetti) resta intero, anche in un pasto abituale.
function segnaFissi(voci) {
  const fissi = new Set(stato.piano.alternative.flatMap(x => x.voci).filter(v => v.fisso).map(v => v.a));
  return voci.map(v => ({ ...v, fisso: fissi.has(v.a) || !!stato.alimenti[v.a].pezzo }));
}

function apriDati() {
  pastoAperto = null;
  apri('Dati', h('form', { onsubmit: e => e.preventDefault() },
    h('p', {}, `${Object.values(stato.giorni).filter(g => g.pasti.length).length} giorni registrati, salvati solo su questo dispositivo. Esporta ogni tanto: se cancelli i dati del browser il diario sparisce.`),
    h('button', { type: 'button', class: 'tasto', onclick: esporta }, 'Esporta pasti.csv'),
    h('p', {}, 'Puoi importare alimenti.csv, piano.csv e pasti.csv. I giorni già registrati qui non cambiano.'),
    h('button', { type: 'button', class: 'tasto secondario', onclick: () => $('file').click() }, 'Importa file CSV')));
}

// ---------- Schermata ----------
// Pasto aperto: undefined = il prossimo da registrare, null = nessuno.
let aperta;
const schedaAperta = () => aperta === undefined ? daFare()[0] ?? null : aperta;

// Dopo ogni pasto si torna in cima: lì salgono le onde e si apre la scheda successiva.
function prossimoPasto() {
  aperta = undefined;
  inCima = true;
}

const fermo = matchMedia('(prefers-reduced-motion: reduce)');
let livelli = {};

const livello = (tot, k) => Math.min(1, tot[k] / stato.piano.obiettivo[k]);

// Tre onde che salgono mangiando. I numeri dicono le stesse cose a chi non le vede.
function onde(pasti) {
  const ob = stato.piano.obiettivo;
  const tot = c.somma(pasti);
  return h('section', { class: 'onde', 'aria-label': 'Quanto manca' }, c.MACRO.map(k => {
    const manca = ob[k] - tot[k];
    return h('div', { class: 'onda', 'data-macro': k },
      h('i', { 'aria-hidden': 'true', stile: { '--livello': livello(tot, k), '--colmo': Math.floor(livello(tot, k)) } }),
      h('h2', {}, NOMI[k]),
      h('p', {}, h('strong', {}, String(Math.abs(manca))), manca >= 0 ? ' g mancano' : ' g in più'));
  }));
}

function contenutoScheda(pasto, registrati) {
  if (registrati.length || pasto === 'extra') {
    const aggiungi = testo => h('button', { class: 'testuale', 'aria-label': `${testo}, ${pasto}`, onclick: () => modificaPasto(pasto) }, testo);
    return [
      registrati.map(({ p, i }, n) => h('div', { class: 'fatto' },
        h('p', {}, p.descrizione),
        h('p', { class: 'nota' }, numeri(p)),
        h('div', { class: 'azioni' },
          h('button', { class: 'testuale', 'aria-label': `Modifica ${pasto}: ${p.descrizione}`, onclick: () => modificaPasto(pasto, p, i) }, 'Modifica'),
          h('button', { class: 'testuale', 'aria-label': `Elimina ${pasto}: ${p.descrizione}`, onclick: () => conAnnulla('Pasto eliminato', x => { x.pasti.splice(i, 1); delete x.proposte; }) }, 'Elimina'),
          n === registrati.length - 1 && aggiungi('Aggiungi altro')))),
      !registrati.length && h('p', {}, 'Qualcosa fuori dai pasti? Scrivilo qui.'),
      !registrati.length && aggiungi('Aggiungi'),
    ].flat();
  }

  const lista = proposteDi(pasto);
  const voce = (o, prima) => h('div', { class: prima ? 'proposta' : 'proposta breve' },
    prima && o.voci ? dosi(o.voci) : h('p', {}, o.descrizione),
    h('p', { class: 'nota' }, `${o.nome}: ${numeri(o)}`),
    h('div', { class: 'azioni' },
      h('button', { class: prima ? 'tasto' : 'tasto secondario', 'aria-label': `Registra ${pasto}: ${o.descrizione}`, onclick: () => registra(pasto, o) }, 'Registra'),
      h('button', { class: 'testuale', 'aria-label': `Cambia dosi, ${pasto}: ${o.descrizione}`, onclick: () => modificaPasto(pasto, o) }, 'Cambia dosi')));
  const [prima, ...altre] = lista;
  const scrivi = h('button', { class: 'testuale', 'aria-label': `Scrivi un altro pasto per ${pasto}`, onclick: () => modificaPasto(pasto) }, 'Scrivi un altro pasto');
  return [prima && voce(prima, true),
    altre.length ? h('details', { 'data-pasto': pasto },
      h('summary', {}, altre.length === 1 ? 'Un\'altra proposta' : `Altre ${altre.length} proposte`),
      altre.map(o => voce(o)), scrivi) : scrivi];
}

function proposteDi(pasto) {
  const lista = opzioniDi(pasto);
  const voci = giorno().proposte?.[pasto];
  if (voci?.every(v => stato.alimenti[v.a])) lista.unshift({
    nome: 'Per chiudere la giornata', proposta: true, voci, descrizione: c.descrivi(voci), ...c.macroVoci(voci, stato.alimenti),
  });
  return lista;
}

function schedaPasto(pasto) {
  const registrati = giorno().pasti.map((p, i) => ({ p, i })).filter(x => x.p.pasto === pasto);
  const si = schedaAperta() === pasto;
  const id = `scheda-${pasto.replaceAll(' ', '-')}`;
  const prossimo = !registrati.length && pasto !== 'extra' && proposteDi(pasto)[0];
  const accanto = registrati.length ? (['colazione', 'cena'].includes(pasto) ? 'registrata' : 'registrato')
    : prossimo && !si ? prossimo.voci?.map(v => v.a).join(', ') ?? prossimo.descrizione : '';
  return h('section', { class: 'scheda', 'data-p': pasto },
    h('h2', {}, h('button', {
      class: 'linguetta', 'data-titolo': pasto, 'aria-expanded': String(si), 'aria-controls': si && id,
      onclick: () => { aperta = si ? null : pasto; disegna(); },
    }, h('span', {}, maiuscola(pasto)), accanto && h('span', { class: 'accanto' }, h('span', { class: 'nascosto' }, ', '), accanto))),
    si && h('div', { id, class: 'dentro' }, contenutoScheda(pasto, registrati)));
}

// Dove stava ogni pezzo prima di ridisegnare: serve ad animare lo spostamento.
const fotografa = () => new Map([...document.querySelectorAll('.scheda')].map(s =>
  [s.dataset.p, { y: s.getBoundingClientRect().top, aperta: !!s.querySelector('.dentro') }]));

function anima(prima, livelliPrima) {
  const tempo = { duration: 420, easing: 'cubic-bezier(.2, .8, .2, 1)' };
  for (const s of document.querySelectorAll('.scheda')) {
    const era = prima.get(s.dataset.p);
    const salto = era && era.y - s.getBoundingClientRect().top;
    if (salto) s.animate([{ transform: `translateY(${salto}px)` }, { transform: 'none' }], tempo);
    if (era && !era.aperta) s.querySelector('.dentro')?.animate([{ opacity: 0 }, { opacity: 1 }], tempo);
  }
  for (const i of document.querySelectorAll('.onda i')) {
    const k = i.parentElement.dataset.macro;
    if (livelliPrima[k] === livelli[k]) continue;
    const passo = (l, deriva) => ({ '--livello': l, '--colmo': Math.floor(l), '--deriva': deriva });
    i.animate([passo(livelliPrima[k], '-100%'), passo(livelli[k], '0%')],
      { duration: 1100, easing: 'cubic-bezier(.3, .1, .2, 1)' });
  }
}

let disegnata = null;
let inCima = false;

function disegna() {
  if (bloccato || !stato.piano) {
    $('app').replaceChildren(h('main', { class: 'benvenuto' },
      h('h1', {}, bloccato ? 'Il diario non si apre' : 'Porta qui il tuo piano'),
      h('p', { class: bloccato ? 'errore' : null }, bloccato ?? 'Scegli insieme alimenti.csv, piano.csv e, se vuoi lo storico, pasti.csv. Restano su questo dispositivo.'),
      !bloccato && h('button', { class: 'tasto', onclick: () => $('file').click() }, 'Scegli i file')),
    h('div', { class: 'mazzo', 'aria-hidden': 'true' }, ['colazione', 'pranzo', 'snack', 'cena', 'snack sera'].map(p => h('div', { 'data-p': p }))));
    return;
  }
  const g = giorno();
  const prima = fotografa();
  const aperti = [...document.querySelectorAll('details[open]')].map(d => d.dataset.pasto);
  // La schermata si ricrea: chi usa la tastiera deve ritrovarsi nello stesso punto.
  const attivo = $('app').contains(document.activeElement) ? document.activeElement : null;
  const scheda = attivo?.closest('.scheda')?.dataset.p;
  const punto = attivo?.id ? `#${attivo.id}` : scheda && `[data-titolo="${CSS.escape(scheda)}"]`;
  const ieri = c.spostaGiorno(oggi, -1);
  const tot = c.somma(g.pasti);
  const v = c.verdetto(tot, stato.piano.obiettivo);
  const logbook = v === 'SI' ? 'SI' : `NO (${v.toLowerCase()})`;
  const restano = daFare();
  const altri = [...new Set(g.pasti.map(p => p.pasto))].filter(p => !c.PASTI.includes(p));
  const elenco = [...c.PASTI, ...altri].filter(p => p !== 'intra' || g.allenamento || g.pasti.some(x => x.pasto === p));
  const [quando, ...resto] = nomeData(data).split(', ');

  $('app').replaceChildren(
    h('header', { class: 'testata' },
      h('div', { class: 'giorno' },
        h('button', { id: 'prima', class: 'freccia', 'aria-label': 'Giorno prima', onclick: () => vai(c.spostaGiorno(data, -1)) }, '‹'),
        h('h1', { id: 'data', tabindex: '-1' }, quando, resto.length > 0 && h('span', {}, h('span', { class: 'virgola' }, ', '), resto.join(', '))),
        h('button', { id: 'dopo', class: 'freccia', 'aria-label': 'Giorno dopo', disabled: data >= oggi, onclick: () => vai(c.spostaGiorno(data, 1)) }, '›')),
      onde(g.pasti)),
    h('main', {},
      h('div', { class: 'strumenti' },
        data === oggi && !giorno(ieri).pasti.length && h('div', { class: 'richiamo' },
          h('p', {}, 'Ieri non hai registrato niente.'), h('button', { class: 'testuale', onclick: () => vai(ieri) }, 'Recupera')),
        h('div', { class: 'azioni' },
          h('label', { class: 'interruttore', for: 'allenamento' },
            h('input', { id: 'allenamento', type: 'checkbox', role: 'switch', checked: !!g.allenamento, onchange: () => modificaGiorno(x => { x.allenamento = !x.allenamento; delete x.proposte; }) }),
            'Allenamento'),
          g.pasti.length > 0 && restano.length > 0 && h('button', { id: 'chiudi-giornata', class: 'tasto secondario', onclick: chiudiGiornata }, 'Chiudi la giornata'),
          data < oggi && restano.length > 0 && h('button', {
            id: 'compila', class: 'tasto secondario',
            onclick: () => conAnnulla('Giorno compilato: correggi ciò che era diverso', x => {
              for (const p of restano) { const o = opzioniDi(p)[0]; if (o) x.pasti.push(voceDiario(p, o)); }
            }),
          }, 'Compila con i soliti'))),
      elenco.map(schedaPasto),
      h('footer', {},
        g.pasti.length > 0 && h('div', { class: 'richiamo' },
          h('p', {}, 'Macro per il Logbook: ', h('strong', {}, logbook),
            restano.length > 0 && h('span', { class: 'nota' }, restano.length === 1 ? 'Manca ancora un pasto' : `Mancano ancora ${restano.length} pasti`)),
          h('button', {
            id: 'copia', class: 'tasto secondario',
            onclick: () => navigator.clipboard.writeText(logbook).then(() => avvisa('Copiato'), () => avvisa('Copia non riuscita')),
          }, 'Copia')),
        h('button', { id: 'dati', class: 'testuale', onclick: apriDati }, 'Esporta o importa i dati'))));
  for (const p of aperti) document.querySelector(`details[data-pasto="${CSS.escape(p)}"]`)?.setAttribute('open', '');
  if (punto) (document.querySelector(`${punto}:not(:disabled)`) ?? $('data')).focus({ preventScroll: true });

  const cima = document.querySelector('.dentro')?.parentElement.getBoundingClientRect().top;
  if (inCima) scrollTo(0, 0);
  else if (cima < 0 && prima.get(schedaAperta())?.aperta === false) scrollBy(0, cima);
  inCima = false;

  const livelliPrima = livelli;
  livelli = Object.fromEntries(c.MACRO.map(k => [k, livello(tot, k)]));
  if (disegnata === data && !fermo.matches) anima(prima, livelliPrima);
  disegnata = data;
}

// ---------- Avvio ----------
$('file').addEventListener('change', e => {
  const files = [...e.target.files];
  e.target.value = '';
  if (files.length) importa(files);
});
// Un'altra scheda ha salvato: senza rileggere, il prossimo tocco qui cancellerebbe le sue modifiche.
addEventListener('storage', e => { if (e.key === CHIAVE || e.key === null) { carica(); disegna(); } });
// L'app può restare aperta oltre la mezzanotte.
document.addEventListener('visibilitychange', () => {
  const adesso = c.dataLocale();
  if (document.hidden || adesso === oggi) return;
  if (data === oggi) data = adesso;
  oggi = adesso;
  if (!$('finestra').open) disegna();
});
// Il pulsante che ha aperto la finestra può non esserci più: il focus torna al suo pasto.
$('finestra').addEventListener('close', () => {
  // Subito dopo la chiusura il browser può indicare ancora un elemento della finestra nascosta.
  if (document.activeElement !== document.body && !$('finestra').contains(document.activeElement)) return;
  (document.querySelector(`[data-titolo="${CSS.escape(pastoAperto ?? '')}"]`) ?? $('data'))?.focus({ preventScroll: true });
});
carica();
disegna();
navigator.serviceWorker?.register('sw.js').catch(e => console.warn('Uso offline non disponibile', e));
