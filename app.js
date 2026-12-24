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
    avvisa(`Non salvato: ${e.message}`);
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
  if (modificaGiorno(f)) avvisa(testo, () => salva(s => {
    if (prima) s.giorni[d] = prima; else delete s.giorni[d];
  }));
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
function avvisa(testo, annulla) {
  clearTimeout(timer);
  const chiudi = () => $('avviso').replaceChildren();
  $('avviso').replaceChildren(h('span', {}, testo),
    annulla ? h('button', { class: 'nudo', onclick: () => { chiudi(); annulla(); } }, 'Annulla') : '');
  timer = setTimeout(chiudi, annulla ? 8000 : 5000);
}

function apri(titolo, ...contenuto) {
  const f = $('finestra');
  f.replaceChildren(
    h('div', { class: 'riga' },
      h('h2', { id: 'titolo-finestra', class: 'cresce' }, titolo),
      h('button', { type: 'button', class: 'icona nudo', 'aria-label': 'Chiudi', onclick: () => f.close() }, '×')),
    ...contenuto);
  if (!f.open) f.showModal();
}

const numeri = m => `${m.carbo} C · ${m.grassi} G · ${m.pro} P`;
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
    avvisa(`Niente importato. ${e.message}`);
  }
}

// ---------- Finestre ----------
// `indice` nullo = nuovo pasto.
function modificaPasto(pasto, partenza, indice = null) {
  let voci = partenza?.voci?.every(v => stato.alimenti[v.a]) ? partenza.voci.map(({ a, g }) => ({ a, g })) : null;
  if (!partenza) voci = [];
  const libera = {
    descrizione: partenza?.descrizione ?? '',
    ...Object.fromEntries(c.MACRO.map(k => [k, partenza?.[k] ?? ''])),
  };

  const conferma = o => {
    const f = g => {
      if (indice === null) g.pasti.push(voceDiario(pasto, o)); else g.pasti[indice] = voceDiario(pasto, o);
      delete g.proposte;
    };
    conAnnulla(indice === null ? `Registrato: ${pasto}` : 'Pasto modificato', f);
    $('finestra').close();
  };

  function aGrammi() {
    const totale = h('p', { class: 'totale', 'aria-live': 'polite' });
    const aggiorna = () => { totale.textContent = numeri(c.macroVoci(voci, stato.alimenti)); };
    aggiorna();
    const nuovo = h('input', { list: 'alimenti', autocomplete: 'off', placeholder: 'Cerca un alimento' });
    const aggiungi = () => {
      const a = nuovo.value.trim().toLowerCase();
      if (!a) return true;
      if (!stato.alimenti[a]) {
        nuovo.setCustomValidity('Non è nella lista. Scegli un alimento proposto o inserisci i macro a mano.');
        nuovo.reportValidity();
        return false;
      }
      voci.push({ a, g: 100 });
      aGrammi();
      [...$('finestra').querySelectorAll('.grammi')].at(-1).focus();
      return true;
    };
    nuovo.addEventListener('input', () => {
      nuovo.setCustomValidity('');
      // Scelta dal menu: si aggiunge senza un altro tocco.
      if (stato.alimenti[nuovo.value] && !Object.keys(stato.alimenti).some(a => a !== nuovo.value && a.startsWith(nuovo.value))) aggiungi();
    });
    apri(maiuscola(pasto), h('form', {
      onsubmit: e => {
        e.preventDefault();
        if (nuovo.value.trim()) return void aggiungi();
        if (!voci.length) return void nuovo.focus();
        conferma({ voci, descrizione: c.descrivi(voci), ...c.macroVoci(voci, stato.alimenti) });
      },
    },
    voci.map((v, i) => h('div', { class: 'riga' },
      h('span', { class: 'cresce' }, v.a),
      h('input', {
        class: 'grammi', type: 'number', inputmode: 'decimal', min: 0, max: 5000, step: 'any', required: true, value: v.g, 'aria-label': `Grammi di ${v.a}`,
        onfocus: e => e.target.select(),
        oninput: e => { v.g = Math.max(0, e.target.valueAsNumber || 0); aggiorna(); },
      }),
      h('button', { type: 'button', class: 'icona nudo', 'aria-label': `Togli ${v.a}`, onclick: () => { voci.splice(i, 1); aGrammi(); } }, '×'))),
    h('div', { class: 'riga' },
      h('label', { class: 'cresce' }, 'Aggiungi un alimento', nuovo)),
    h('datalist', { id: 'alimenti' }, Object.keys(stato.alimenti).sort().map(a => h('option', { value: a }))),
    totale,
    h('button', { class: 'primario' }, indice === null ? 'Registra' : 'Salva'),
    h('button', { type: 'button', class: 'nudo', onclick: aMano }, 'Non so i grammi: inserisco i macro')));
  }

  function aMano() {
    const campo = (k, attr) => h('input', { ...attr, required: true, value: libera[k], oninput: e => { libera[k] = e.target.value; } });
    apri(maiuscola(pasto), h('form', {
      onsubmit: e => {
        e.preventDefault();
        conferma({ voci: null, descrizione: libera.descrizione.trim(), ...Object.fromEntries(c.MACRO.map(k => [k, Math.round(Number(libera[k]))])) });
      },
    },
    h('label', {}, 'Cosa hai mangiato', campo('descrizione', { maxlength: 300, pattern: '.*\\S.*' })),
    h('div', { class: 'riga' }, c.MACRO.map(k => h('label', { class: 'cresce' }, `${maiuscola(NOMI[k])} (g)`,
      campo(k, { type: 'number', inputmode: 'decimal', min: 0, max: 2000, step: 'any' })))),
    h('button', { class: 'primario' }, indice === null ? 'Registra' : 'Salva'),
    h('button', { type: 'button', class: 'nudo', onclick: () => { voci ??= []; aGrammi(); } }, 'Uso gli alimenti con i grammi')));
  }

  if (voci) aGrammi(); else aMano();
}

function chiudiGiornata() {
  const mancanti = daFare();
  const scelte = Object.fromEntries(mancanti.map(p => [p, 0]));
  const lista = Object.fromEntries(mancanti.map(p => [p, opzioniDi(p).filter(o => o.voci)]));
  const risultato = h('div', { 'aria-live': 'polite' });
  let pasti = [];

  const calcola = () => {
    const ob = stato.piano.obiettivo;
    const fatto = c.somma(giorno().pasti);
    pasti = c.chiudiGiornata(
      mancanti.filter(p => scelte[p] >= 0 && lista[p][scelte[p]]).map(p => ({ pasto: p, voci: segnaFissi(p, lista[p][scelte[p]].voci) })),
      Object.fromEntries(c.MACRO.map(k => [k, ob[k] - fatto[k]])), stato.alimenti);
    const tot = c.somma([fatto, ...pasti.map(p => c.macroVoci(p.voci, stato.alimenti))]);
    const v = c.verdetto(tot, ob);
    risultato.replaceChildren(
      ...pasti.map(p => h('p', {}, h('strong', {}, `${maiuscola(p.pasto)}: `), c.descrivi(p.voci))),
      h('p', { class: 'totale' }, `Fine giornata: ${numeri(tot)}`),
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
  h('p', { class: 'tenue' }, 'Stessi ingredienti, cambiano solo i grammi.'),
  mancanti.map(p => h('label', {}, maiuscola(p),
    h('select', { onchange: e => { scelte[p] = Number(e.target.value); calcola(); } },
      lista[p].map((o, i) => h('option', { value: i }, `${o.nome}: ${o.descrizione}`)),
      h('option', { value: -1 }, 'Lo salto')))),
  risultato,
  h('button', { class: 'primario' }, 'Usa queste dosi')));
}

// Ciò che si conta a pezzi (piadine, uova, vasetti) resta intero, anche in un pasto abituale.
function segnaFissi(pasto, voci) {
  const fissi = new Set(stato.piano.alternative.flatMap(x => x.voci).filter(v => v.fisso).map(v => v.a));
  return voci.map(v => ({ ...v, fisso: fissi.has(v.a) || !!stato.alimenti[v.a].pezzo }));
}

function apriDati() {
  apri('Dati', h('form', { onsubmit: e => e.preventDefault() },
    h('p', {}, `${Object.values(stato.giorni).filter(g => g.pasti.length).length} giorni registrati, salvati solo su questo dispositivo.`),
    h('p', { class: 'tenue' }, 'Esporta ogni tanto: se cancelli i dati del browser il diario sparisce.'),
    h('button', { type: 'button', class: 'primario', onclick: esporta }, 'Esporta pasti.csv'),
    h('button', { type: 'button', onclick: () => $('file').click() }, 'Importa file CSV'),
    h('p', { class: 'tenue' }, 'Puoi importare alimenti.csv, piano.csv e pasti.csv. I giorni già registrati qui non cambiano.')));
}

// ---------- Schermata ----------
function cruscotto(pasti) {
  const ob = stato.piano.obiettivo;
  const tot = c.somma(pasti);
  return h('section', { class: 'cruscotto', 'aria-label': 'Quanto manca' }, h('div', { class: 'macro' }, c.MACRO.map(k => {
    const manca = ob[k] - tot[k];
    const scala = Math.max(ob[k], tot[k]);
    return h('div', { stile: { '--c': `var(--${k})` } },
      h('span', { class: 'tenue' }, maiuscola(NOMI[k])),
      h('strong', {}, `${Math.abs(manca)} g`),
      h('div', { class: 'barra', 'aria-hidden': 'true' }, pasti.filter(p => p[k]).map(p => h('i', { stile: { width: `calc(${p[k] / scala * 100}% - 2px)` } }))),
      h('span', { class: 'tenue' }, manca >= 0 ? `mancano su ${ob[k]}` : `oltre i ${ob[k]}`));
  })));
}

function schedaPasto(pasto) {
  const g = giorno();
  const registrati = g.pasti.map((p, i) => ({ p, i })).filter(x => x.p.pasto === pasto);
  const testa = h('header', {}, h('h2', {}, maiuscola(pasto)),
    (registrati.length || pasto === 'extra') && h('button', { class: 'aggiungi', onclick: () => modificaPasto(pasto) }, 'Aggiungi altro'));

  if (registrati.length || pasto === 'extra') {
    return h('section', { class: 'pasto' + (registrati.length ? ' fatto' : '') }, testa, registrati.map(({ p, i }) => h('div', { class: 'opzione' },
      h('button', { class: 'voce', 'aria-label': `Modifica ${pasto}: ${p.descrizione}`, onclick: () => modificaPasto(pasto, p, i) },
        p.descrizione, h('span', { class: 'numeri' }, numeri(p))),
      h('button', { class: 'icona nudo', 'aria-label': `Elimina ${pasto}: ${p.descrizione}`, onclick: () => conAnnulla('Pasto eliminato', x => { x.pasti.splice(i, 1); delete x.proposte; }) }, '×'))));
  }

  const lista = opzioniDi(pasto);
  const proposta = g.proposte?.[pasto];
  if (proposta?.every(v => stato.alimenti[v.a])) lista.unshift({
    nome: 'Per chiudere la giornata', proposta: true, voci: proposta, descrizione: c.descrivi(proposta), ...c.macroVoci(proposta, stato.alimenti),
  });
  const bottone = (o, primo) => h('div', { class: 'opzione' },
    h('button', { class: 'voce' + (primo ? ' primario' : ''), onclick: () => registra(pasto, o) },
      o.descrizione, h('span', { class: 'numeri' }, `${numeri(o)} · ${o.nome}`)),
    h('button', { class: 'icona nudo', 'aria-label': `Cambia le dosi: ${o.descrizione}`, onclick: () => modificaPasto(pasto, o) }, '✎'));
  const [prima, ...altre] = lista;
  return h('section', { class: 'pasto' }, testa, prima && bottone(prima, true),
    h('details', { 'data-pasto': pasto }, h('summary', {}, altre.length ? `Altro (${altre.length})` : 'Altro'),
      altre.map(o => bottone(o)),
      h('button', { class: 'voce', onclick: () => modificaPasto(pasto) }, 'Qualcos\'altro…')));
}

function disegna() {
  if (bloccato || !stato.piano) {
    $('app').replaceChildren(h('main', { class: 'benvenuto' },
      h('h1', {}, bloccato ? 'Il diario non si apre' : 'Porta qui il tuo piano'),
      h('p', { class: bloccato ? 'errore' : null }, bloccato ?? 'Scegli insieme alimenti.csv, piano.csv e, se vuoi lo storico, pasti.csv. Restano su questo dispositivo.'),
      !bloccato && h('button', { class: 'primario', onclick: () => $('file').click() }, 'Scegli i file')));
    return;
  }
  const g = giorno();
  const aperti = [...document.querySelectorAll('details[open]')].map(d => d.dataset.pasto);
  const ieri = c.spostaGiorno(oggi, -1);
  const v = c.verdetto(c.somma(g.pasti), stato.piano.obiettivo);
  const restano = daFare();
  const altri = [...new Set(g.pasti.map(p => p.pasto))].filter(p => !c.PASTI.includes(p));
  const elenco = [...c.PASTI, ...altri].filter(p => p !== 'intra' || g.allenamento || g.pasti.some(x => x.pasto === p));

  $('app').replaceChildren(
    h('header', { class: 'giorno riga' },
      h('button', { class: 'icona nudo', 'aria-label': 'Giorno prima', onclick: () => vai(c.spostaGiorno(data, -1)) }, '‹'),
      h('h1', { class: 'cresce' }, nomeData(data)),
      h('button', { class: 'icona nudo', 'aria-label': 'Giorno dopo', disabled: data >= oggi, onclick: () => vai(c.spostaGiorno(data, 1)) }, '›')),
    cruscotto(g.pasti),
    h('main', {},
      data === oggi && !giorno(ieri).pasti.length && h('div', { class: 'richiamo' },
        h('p', {}, 'Ieri non hai registrato niente.'), h('button', { onclick: () => vai(ieri) }, 'Recupera')),
      h('div', { class: 'strumenti' },
        h('button', { 'aria-pressed': String(!!g.allenamento), onclick: () => modificaGiorno(x => { x.allenamento = !x.allenamento; delete x.proposte; }) },
          g.allenamento ? 'Giorno di allenamento' : 'Giorno di riposo'),
        g.pasti.length > 0 && restano.length > 0 && h('button', { onclick: chiudiGiornata }, 'Chiudi la giornata'),
        data < oggi && restano.length > 0 && h('button', {
          onclick: () => conAnnulla('Giorno compilato: correggi ciò che era diverso', x => {
            for (const p of restano) { const o = opzioniDi(p)[0]; if (o) x.pasti.push(voceDiario(p, o)); }
          }),
        }, 'Compila con i soliti'),
        h('button', { onclick: apriDati }, 'Dati')),
      h('div', { class: 'pasti' }, elenco.map(schedaPasto)),
      g.pasti.length > 0 && h('div', { class: 'richiamo' },
        h('p', {}, `Macro per il Logbook: ${v === 'SI' ? 'SI' : `NO (${v.toLowerCase()})`}`,
          restano.length > 0 && h('span', { class: 'tenue' }, ` · mancano ${restano.length} pasti`)),
        h('button', {
          onclick: () => navigator.clipboard.writeText(v === 'SI' ? 'SI' : `NO (${v.toLowerCase()})`)
            .then(() => avvisa('Copiato'), () => avvisa('Copia non riuscita')),
        }, 'Copia'))));
  for (const p of aperti) document.querySelector(`details[data-pasto="${CSS.escape(p)}"]`)?.setAttribute('open', '');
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
carica();
disegna();
navigator.serviceWorker?.register('sw.js').catch(e => console.warn('Uso offline non disponibile', e));
