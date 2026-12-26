// Calcoli puri, senza DOM né memoria: così si provano con node --test.
export const PASTI = ['colazione', 'intra', 'pranzo', 'snack', 'cena', 'snack sera', 'extra'];
export const MACRO = ['carbo', 'grassi', 'pro'];
const KCAL = { carbo: 4, grassi: 9, pro: 4 };

export const kcal = m => MACRO.reduce((s, k) => s + m[k] * KCAL[k], 0);

export const somma = lista =>
  Object.fromEntries(MACRO.map(k => [k, lista.reduce((s, x) => s + x[k], 0)]));

function macroEsatti(voci, alimenti) {
  return somma(voci.map(v => {
    const a = alimenti[v.a];
    if (!a) throw new Error(`Alimento sconosciuto: ${v.a}`);
    return Object.fromEntries(MACRO.map(k => [k, a[k] * v.g / 100]));
  }));
}

export function macroVoci(voci, alimenti) {
  const m = macroEsatti(voci, alimenti);
  return Object.fromEntries(MACRO.map(k => [k, Math.round(m[k])]));
}

// Grammi 0 = quanto basta (le verdure).
export const descrivi = voci => voci.map(v => v.g ? `${v.a} ${v.g} g` : v.a).join(', ');

// Data locale: toISOString() darebbe il giorno prima tra mezzanotte e l'una.
export const dataLocale = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function spostaGiorno(data, n) {
  const [a, m, g] = data.split('-').map(Number);
  return dataLocale(new Date(a, m - 1, g + n));
}

// ---------- CSV ----------
export function leggiCsv(testo) {
  const righe = [];
  let riga = [], campo = '', virgolette = false;
  const t = testo.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (virgolette) {
      if (c === '"' && t[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') virgolette = false;
      else campo += c;
    } else if (c === '"') virgolette = true;
    else if (c === ',') { riga.push(campo); campo = ''; }
    else if (c === '\n') { righe.push([...riga, campo]); riga = []; campo = ''; }
    else campo += c;
  }
  if (virgolette) throw new Error('CSV incompleto: virgolette non chiuse');
  if (campo || riga.length) righe.push([...riga, campo]);
  const [testata = [], ...resto] = righe.filter(r => r.some(x => x.trim()));
  return {
    testata: testata.map(x => x.trim()),
    righe: resto.map(r => Object.fromEntries(testata.map((k, i) => [k.trim(), (r[i] ?? '').trim()]))),
  };
}

const campoCsv = v => /[",\n]/.test(v) ? `"${String(v).replaceAll('"', '""')}"` : String(v);

export function scriviPasti(giorni) {
  const righe = Object.keys(giorni).sort().flatMap(data => giorni[data].pasti.map(p =>
    [data, p.pasto, p.descrizione, p.carbo, p.grassi, p.pro, giorni[data].allenamento == null ? '' : Number(giorni[data].allenamento)].map(campoCsv).join(',')));
  return ['data,pasto,descrizione,carbo,grassi,pro,allenamento', ...righe].join('\n') + '\n';
}

function numero(v, dove) {
  const n = Number(v);
  if (v === '' || !Number.isFinite(n) || n < 0) throw new Error(`Numero non valido in ${dove}: "${v}"`);
  return n;
}

export function tipoCsv(testata) {
  const ha = (...k) => k.every(x => testata.includes(x));
  if (ha('data', 'pasto', 'descrizione', ...MACRO)) return 'pasti';
  if (ha('pasto', 'alternativa', 'alimento', 'grammi')) return 'piano';
  if (ha('alimento', ...MACRO)) return 'alimenti';
  return null;
}

export const importaAlimenti = righe => Object.fromEntries(righe.map(r =>
  [r.alimento, {
    ...Object.fromEntries(MACRO.map(k => [k, numero(r[k], r.alimento)])),
    ...(r.pezzo && { pezzo: numero(r.pezzo, r.alimento) }),
    ...(r.alias && { alias: r.alias.split('|') }),
  }]));

export function importaPiano(righe, alimenti) {
  const piano = { obiettivo: {}, alternative: [] };
  for (const r of righe) {
    const g = numero(r.grammi, `${r.pasto} ${r.alternativa}`);
    if (r.pasto === 'obiettivo') { piano.obiettivo[r.alimento] = g; continue; }
    if (!PASTI.includes(r.pasto)) throw new Error(`Pasto sconosciuto nel piano: ${r.pasto}`);
    if (!alimenti[r.alimento]) throw new Error(`Nel piano c'è "${r.alimento}", che manca in alimenti.csv`);
    let alt = piano.alternative.find(x => x.pasto === r.pasto && x.nome === r.alternativa);
    if (!alt) piano.alternative.push(alt = { pasto: r.pasto, nome: r.alternativa, voci: [] });
    alt.voci.push({
      a: r.alimento, g,
      riposo: r.grammi_riposo ? numero(r.grammi_riposo, r.alimento) : g,
      fisso: r.fisso === '1',
    });
  }
  if (!MACRO.every(k => piano.obiettivo[k] > 0)) throw new Error('Nel piano manca l\'obiettivo di carbo, grassi o pro');
  return piano;
}

// Un giorno già registrato sul telefono non viene mai sovrascritto dal file.
export function importaPasti(righe, giorni, alimenti) {
  const nuovi = {};
  const saltati = new Set();
  for (const r of righe) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(r.data) || spostaGiorno(r.data, 0) !== r.data) throw new Error(`Data non valida: "${r.data}"`);
    if (giorni[r.data]?.pasti.length) { saltati.add(r.data); continue; }
    const g = nuovi[r.data] ??= { ...giorni[r.data], pasti: [] };
    g.pasti.push({
      pasto: r.pasto, descrizione: r.descrizione, voci: leggiDescrizione(r.descrizione, alimenti),
      ...Object.fromEntries(MACRO.map(k => [k, numero(r[k], r.data)])),
    });
    if (r.allenamento) {
      if (!['0', '1'].includes(r.allenamento)) throw new Error(`Allenamento non valido: ${r.data}`);
      g.allenamento = r.allenamento === '1';
    } else if (r.pasto === 'intra') g.allenamento = true;
  }
  return { giorni: { ...giorni, ...nuovi }, aggiunti: Object.keys(nuovi).length, saltati: saltati.size };
}

// ---------- Abitudini ----------
// Le note tra parentesi valgono per quel giorno, i grammi tra parentesi no: "2 piadine (220 g)".
const pulisci = d => d.toLowerCase()
  .replace(/\((?!~?\d+ g\))[^)]*\)/g, '')
  .replace(/^(alternativa \d|solita)[^:]*:/, '')
  .replace(/\s+/g, ' ').trim();

// Restituisce le voci solo se riconosce tutto: meglio un pasto non modificabile che uno sbagliato.
export function leggiDescrizione(descrizione, alimenti) {
  const trova = nome => {
    const n = nome.replaceAll('/', ' ').trim();
    return alimenti[n] ? n : Object.keys(alimenti).find(a => alimenti[a].alias?.includes(n));
  };
  const leggi = pezzo => {
    const p = pezzo.trim();
    // "riso 150 g", "latte ps 250 ml", "2 piadine (220 g)"
    const peso = p.match(/^(?:\d+ )?(.+?) \(?~?(\d+(?:[.,]\d+)?) (?:g|ml)\)?$/);
    if (peso && trova(peso[1])) return { a: trova(peso[1]), g: Number(peso[2].replace(',', '.')) };
    // "3 kiwi", "banana": serve il peso di un pezzo.
    const [, n = '1', nome] = p.match(/^(?:(\d+) )?(.+)$/) ?? [];
    const a = nome && trova(nome);
    if (a && alimenti[a].pezzo) return { a, g: Number(n) * alimenti[a].pezzo };
    return a && kcal(alimenti[a]) === 0 ? { a, g: 0 } : null;
  };
  const t = pulisci(descrizione);
  // Prima solo le virgole, perché " in " e " con " possono stare nel nome ("pane in cassetta").
  for (const sep of [/,\s+/, /,\s+|\s\+\s|\scon\s|\sin\s|\se\s/]) {
    const voci = t.split(sep).map(leggi);
    if (voci.every(Boolean)) return voci;
  }
  return null;
}

export const vociAlternativa = (alt, allenamento) =>
  alt.voci.map(v => ({ a: v.a, g: allenamento ? v.g : v.riposo, ...(v.fisso && { fisso: true }) }));

const giorniTra = (a, b) => (Date.parse(b) - Date.parse(a)) / 86400000;

const stesseDosi = (a, b) => {
  const k = voci => voci.filter(v => v.g).map(v => `${v.a}:${v.g}`).sort().join('|');
  return k(a) === k(b);
};

// Quota di ingredienti in comune: kiwi al posto delle nocciole è la stessa colazione,
// tonno al posto del pollo è un altro pranzo.
function simili(a, b) {
  const x = new Set(a.filter(v => v.g).map(v => v.a)), y = new Set(b.filter(v => v.g).map(v => v.a));
  return x.intersection(y).size / x.union(y).size;
}

// Alternative del piano più i pasti abituali. Le varianti dello stesso pasto formano un gruppo,
// mostrato con le ultime dosi usate; un pasto vale la metà ogni 14 giorni che passano.
export function opzioni(pasto, { giorni, alimenti, piano, allenamento }) {
  const gruppi = [];
  const date = Object.keys(giorni).filter(d => giorni[d].pasti.length).sort();
  for (const data of date) {
    const peso = 0.5 ** (giorniTra(data, date.at(-1)) / 14);
    for (const p of giorni[data].pasti.filter(x => x.pasto === pasto)) {
      const voci = p.voci?.every(v => alimenti[v.a]) && p.voci.some(v => v.g) ? p.voci : null;
      const testo = pulisci(p.descrizione);
      let g = voci
        ? gruppi.filter(x => x.voci && simili(x.voci, voci) >= 0.6).sort((a, b) => simili(b.voci, voci) - simili(a.voci, voci))[0]
        : gruppi.find(x => x.testo === testo);
      if (!g) gruppi.push(g = { punti: 0, volte: 0, storia: [] });
      Object.assign(g, { voci, testo, pasto: p, punti: g.punti + peso, volte: g.volte + 1 });
      if (voci) g.storia.push({ voci, peso });
    }
  }

  const delPiano = piano.alternative.filter(x => x.pasto === pasto).map(alt => {
    const voci = vociAlternativa(alt, allenamento);
    const dosi = [true, false].map(a => vociAlternativa(alt, a));
    const g = gruppi.find(x => x.voci && simili(x.voci, voci) === 1);
    const uguali = (g?.storia ?? []).filter(x => dosi.some(d => stesseDosi(d, x.voci)));
    return {
      nome: `Piano ${alt.nome}`, voci, descrizione: descrivi(voci), ...macroVoci(voci, alimenti),
      gruppo: g?.punti ?? 0, punti: uguali.reduce((s, x) => s + x.peso, 0),
      // Le ultime dosi sono già quelle del piano: niente doppione.
      copre: g && dosi.some(d => stesseDosi(d, g.voci)) ? g : null,
    };
  });
  const ordine = (a, b) => b.gruppo - a.gruppo || b.punti - a.punti;
  const abituali = gruppi
    // Un pasto non riconosciuto e fatto una volta sola è di solito un ristorante.
    .filter(g => (g.voci || g.volte > 1) && !delPiano.some(o => o.copre === g))
    .map(g => ({
      nome: 'Abituale', voci: g.voci,
      descrizione: g.voci ? descrivi(g.voci) : g.pasto.descrizione.replace(/\s*\([^)\d]*\)/g, ''),
      ...(g.voci ? macroVoci(g.voci, alimenti) : Object.fromEntries(MACRO.map(m => [m, g.pasto[m]]))),
      gruppo: g.punti,
      punti: g.voci ? g.storia.filter(x => stesseDosi(x.voci, g.voci)).reduce((s, x) => s + x.peso, 0) : g.punti,
    }))
    .sort(ordine).slice(0, 4);
  return [...delPiano, ...abituali].sort(ordine);
}

// ---------- Giornata ----------
// Regola del vault: SI se le kcal sono entro il 5% e le proteine al massimo 10 g sotto.
export function verdetto(tot, obiettivo) {
  const rapporto = kcal(tot) / kcal(obiettivo);
  if (rapporto > 1.05) return 'OVER';
  return rapporto < 0.95 || tot.pro < obiettivo.pro - 10 ? 'UNDER' : 'SI';
}

// Ritocca i grammi dei pasti rimasti, stessi ingredienti, tra metà e una volta e mezza la dose.
// Minimi quadrati sulle kcal di ogni macro, risolti una variabile alla volta: il problema è
// convesso, quindi converge. Il termine `freno` evita dosi stravolte per guadagni minimi.
export function chiudiGiornata(pasti, mancano, alimenti) {
  const esito = pasti.map(p => ({ ...p, voci: p.voci.map(v => ({ ...v })) }));
  const voci = esito.flatMap(p => p.voci);
  const coef = v => MACRO.map(k => alimenti[v.a][k] / 100 * KCAL[k]);
  const residuo = MACRO.map(k => mancano[k] * KCAL[k]);
  for (const v of voci) coef(v).forEach((c, i) => { residuo[i] -= c * v.g; });
  const variabili = voci.filter(v => !v.fisso && v.g > 0 && kcal(alimenti[v.a]) > 0)
    .map(v => ({ v, base: v.g, c: coef(v), freno: 400 / v.g ** 2 }));
  for (let giro = 0; giro < 500; giro++) {
    for (const { v, base, c, freno } of variabili) {
      const num = c.reduce((s, x, i) => s + x * (residuo[i] + x * v.g), 0) + freno * base;
      const den = c.reduce((s, x) => s + x * x, 0) + freno;
      const g = Math.min(base * 1.5, Math.max(base * 0.5, num / den));
      c.forEach((x, i) => { residuo[i] -= x * (g - v.g); });
      v.g = g;
    }
  }
  // Pesare al grammo ha senso solo per olio, whey e simili.
  for (const { v, base } of variabili) v.g = base <= 30 ? Math.round(v.g) : Math.round(v.g / 5) * 5;
  return esito;
}
