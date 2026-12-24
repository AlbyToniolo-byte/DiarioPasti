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
    [data, p.pasto, p.descrizione, p.carbo, p.grassi, p.pro].map(campoCsv).join(',')));
  return ['data,pasto,descrizione,carbo,grassi,pro', ...righe].join('\n') + '\n';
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
  [r.alimento, Object.fromEntries(MACRO.map(k => [k, numero(r[k], r.alimento)]))]));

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
    if (r.pasto === 'intra') g.allenamento = true;
  }
  return { giorni: { ...giorni, ...nuovi }, aggiunti: Object.keys(nuovi).length, saltati: saltati.size };
}

// ---------- Abitudini ----------
const pulisci = d => d.toLowerCase()
  .replace(/\([^)]*\)/g, '')
  .replace(/^(alternativa \d|solita)[^:]*:/, '')
  .replace(/\s+/g, ' ').trim();

// Restituisce le voci solo se riconosce tutto: meglio un pasto non modificabile che uno sbagliato.
export function leggiDescrizione(descrizione, alimenti) {
  const t = pulisci(descrizione);
  // Prima solo le virgole, perché " in " e " con " possono stare nel nome ("pane in cassetta").
  for (const sep of [/,\s+/, /,\s+|\s\+\s|\scon\s|\sin\s/]) {
    const voci = t.split(sep).map(pezzo => {
      const p = pezzo.trim();
      if (alimenti[p] && kcal(alimenti[p]) === 0) return { a: p, g: 0 };
      const m = p.match(/^(.+?) ~?(\d+(?:[.,]\d+)?) (?:g|ml)$/);
      const a = m?.[1].replaceAll('/', ' ');
      return a && alimenti[a] ? { a, g: Number(m[2].replace(',', '.')) } : null;
    });
    if (voci.every(Boolean)) return voci;
  }
  return null;
}

const chiave = (voci, descrizione) => voci
  ? voci.filter(v => v.g).map(v => `${v.a}:${v.g}`).sort().join('|')
  : pulisci(descrizione);

export const vociAlternativa = (alt, allenamento) =>
  alt.voci.map(v => ({ a: v.a, g: allenamento ? v.g : v.riposo, ...(v.fisso && { fisso: true }) }));

// Alternative del piano più i pasti abituali, dal più frequente.
export function opzioni(pasto, { giorni, alimenti, piano, allenamento }) {
  const mappa = new Map();
  for (const alt of piano.alternative.filter(x => x.pasto === pasto)) {
    const voci = vociAlternativa(alt, allenamento);
    const opzione = { nome: `Piano ${alt.nome}`, voci, descrizione: descrivi(voci), ...macroVoci(voci, alimenti), volte: 0, ultima: '' };
    // Entrambe le dosi contano per la stessa alternativa.
    for (const a of [true, false]) mappa.set(chiave(vociAlternativa(alt, a)), opzione);
  }
  for (const data of Object.keys(giorni).sort()) {
    for (const p of giorni[data].pasti.filter(x => x.pasto === pasto)) {
      const voci = p.voci?.every(v => alimenti[v.a]) ? p.voci : null;
      const k = chiave(voci, p.descrizione);
      if (!mappa.has(k)) mappa.set(k, {
        nome: 'Abituale', voci, // Le note tra parentesi ("colazione saltata") valgono per quel giorno, le quantità no.
        descrizione: voci ? descrivi(voci) : p.descrizione.replace(/\s*\([^)\d]*\)/g, ''),
        ...(voci ? macroVoci(voci, alimenti) : Object.fromEntries(MACRO.map(m => [m, p[m]]))), volte: 0,
      });
      const o = mappa.get(k);
      o.volte++;
      o.ultima = data;
    }
  }
  const tutte = [...new Set(mappa.values())];
  const ordine = (a, b) => b.volte - a.volte || b.ultima.localeCompare(a.ultima);
  // Un pasto senza grammi fatto una volta sola è di solito un ristorante: non è un'abitudine.
  const abituali = tutte.filter(o => o.nome === 'Abituale' && (o.voci || o.volte > 1)).sort(ordine).slice(0, 3);
  return [...tutte.filter(o => o.nome !== 'Abituale'), ...abituali].sort(ordine);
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
