import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import * as c from '../calcoli.js';

const m = (carbo, grassi, pro) => ({ carbo, grassi, pro });
const alimenti = {
  riso: m(80, 1, 7), pollo: m(0, 1.5, 23), olio: m(0, 100, 0), verdure: m(0, 0, 0),
  whey: m(6, 5, 78), latte: m(5, 1.6, 3.4), 'pane in cassetta': m(49, 3, 8), uova: m(1, 10, 12),
  piadina: { ...m(47, 14, 7), pezzo: 110, alias: ['piadine'] }, kiwi: { ...m(12, 0.5, 1), pezzo: 75 }, miele: m(80, 0, 0), noci: m(6, 61, 14),
};
const piano = c.importaPiano(c.leggiCsv(`pasto,alternativa,alimento,grammi,grammi_riposo,fisso
obiettivo,,carbo,200,,
obiettivo,,grassi,50,,
obiettivo,,pro,100,,
pranzo,1,riso,100,120,
pranzo,1,pollo,100,,
pranzo,1,verdure,0,,1
pranzo,2,riso,90,,
pranzo,2,uova,110,,1`).righe, alimenti);
const pasto = (descrizione, x = m(1, 1, 1)) =>
  ({ pasto: 'pranzo', descrizione, voci: c.leggiDescrizione(descrizione, alimenti), ...x });

test('macro e descrizione', () => {
  const v = [{ a: 'riso', g: 150 }, { a: 'olio', g: 20 }, { a: 'verdure', g: 0 }];
  assert.deepEqual(c.macroVoci(v, alimenti), m(120, 22, 11));
  assert.equal(c.descrivi(v), 'riso 150 g, olio 20 g, verdure');
  assert.throws(() => c.macroVoci([{ a: 'boh', g: 1 }], alimenti), /sconosciuto/);
});

test('CSV: virgolette, a capo Windows e andata e ritorno', () => {
  const giorni = { '2026-01-02': { pasti: [pasto('cena "fuori", stima', m(10, 2, 3))] } };
  const { testata, righe } = c.leggiCsv('\uFEFF' + c.scriviPasti(giorni).replaceAll('\n', '\r\n'));
  assert.equal(c.tipoCsv(testata), 'pasti');
  assert.deepEqual(c.importaPasti(righe, {}, alimenti).giorni, giorni);
  assert.throws(() => c.leggiCsv('a,b\n"x'), /incompleto/);
});

test('il CSV conserva la scelta di allenamento indipendentemente dal pasto intra', () => {
  const giorni = {
    '2026-01-02': { allenamento: true, pasti: [pasto('riso 50 g')] },
    '2026-01-03': { allenamento: false, pasti: [{ ...pasto('riso 50 g'), pasto: 'intra' }] },
  };
  const { righe } = c.leggiCsv(c.scriviPasti(giorni));
  assert.deepEqual(c.importaPasti(righe, {}, alimenti).giorni, giorni);
  righe[0].allenamento = '2';
  assert.throws(() => c.importaPasti(righe, {}, alimenti), /Allenamento/);
});

test('importare non sovrascrive un giorno del telefono', () => {
  const miei = { '2026-01-02': { pasti: [pasto('riso 50 g')] } };
  const { righe } = c.leggiCsv('data,pasto,descrizione,carbo,grassi,pro\n2026-01-02,cena,x,1,1,1\n2026-01-03,intra,y,1,1,1');
  const e = c.importaPasti(righe, miei, alimenti);
  assert.deepEqual([e.aggiunti, e.saltati], [1, 1]);
  assert.deepEqual(e.giorni['2026-01-02'], miei['2026-01-02']);
  assert.equal(e.giorni['2026-01-03'].allenamento, true);
});

test('file sbagliati: errore, non dati inventati', () => {
  const p = r => c.importaPasti([{ data: '2026-01-02', pasto: 'cena', descrizione: '', ...m('1', '1', '1'), ...r }], {}, alimenti);
  assert.throws(() => p({ data: '2026-02-31' }), /Data/);
  assert.throws(() => p({ pro: '' }), /Numero/);
  assert.throws(() => p({ pro: '-1' }), /Numero/);
  assert.throws(() => c.importaPiano([{ pasto: 'pranzo', alternativa: '1', alimento: 'boh', grammi: '1' }], alimenti), /manca in/);
});

test('descrizioni lette solo se riconosciute per intero', () => {
  const l = d => c.leggiDescrizione(d, alimenti);
  assert.deepEqual(l('alternativa 1, dose piena: riso 110 g, olio ~30 g (circa)'), [{ a: 'riso', g: 110 }, { a: 'olio', g: 30 }]);
  assert.deepEqual(l('whey 20 g in latte 250 ml'), [{ a: 'whey', g: 20 }, { a: 'latte', g: 250 }]);
  assert.deepEqual(l('pane in cassetta 50 g'), [{ a: 'pane in cassetta', g: 50 }]);
  assert.deepEqual(l('2 piadine (220 g), 3 kiwi'), [{ a: 'piadina', g: 220 }, { a: 'kiwi', g: 225 }]);
  assert.equal(l('riso 100 g, mezza pizza'), null);
  assert.equal(l('riso, pollo 100 g'), null, 'senza grammi né peso a pezzo non si indovina');
});

test('opzioni: varianti insieme, recenti prima, dose del piano secondo il giorno', () => {
  const op = (giorni, allenamento = false) => c.opzioni('pranzo', { giorni, alimenti, piano, allenamento });
  const g = (...d) => Object.fromEntries(d.map(([data, ...p]) => [data, { pasti: p.map(x => pasto(x)) }]));

  const varianti = op(g(['2026-01-01', 'riso 100 g, pollo 100 g'], ['2026-01-02', 'riso 120 g, pollo 100 g'],
    ['2026-01-03', 'whey 20 g, latte 250 ml, miele 20 g, noci 15 g'], ['2026-01-04', 'whey 20 g, latte 250 ml, miele 20 g, kiwi'],
    ['2026-01-05', 'whey 25 g, latte 250 ml, miele 20 g', 'ristorante']));
  assert.deepEqual(varianti.map(x => x.nome), ['Abituale', 'Piano 1', 'Piano 2']);
  assert.equal(varianti[0].descrizione, 'whey 25 g, latte 250 g, miele 20 g');
  assert.equal(varianti[1].voci[0].g, 120);

  const vecchie = op(g(['2026-01-01', 'riso 70 g, olio 5 g'], ['2026-01-02', 'riso 70 g, olio 5 g'], ['2026-03-01', '2 piadine (220 g)']));
  assert.deepEqual(vecchie.slice(0, 2).map(x => x.descrizione), ['piadina 220 g', 'riso 70 g, olio 5 g']);

  const fuori = op(g(['2026-01-01', '2 toast (220 g) (cena saltata)', '2 toast (220 g) (cena saltata)']));
  assert.equal(fuori[0].descrizione, '2 toast (220 g)');
});

test('verdetto ai limiti', () => {
  const ob = m(300, 60, 120);
  assert.equal(c.verdetto(ob, ob), 'SI');
  assert.equal(c.verdetto(m(312, 60, 109), ob), 'UNDER');
  assert.equal(c.verdetto(m(350, 60, 120), ob), 'OVER');
  assert.equal(c.verdetto(m(250, 60, 120), ob), 'UNDER');
});

test('chiusura: centra il bersaglio, rispetta dosi fisse e limiti', () => {
  const p = [{ pasto: 'pranzo', voci: [{ a: 'riso', g: 100 }, { a: 'pollo', g: 100 }, { a: 'olio', g: 15 }, { a: 'uova', g: 110, fisso: true }] }];
  const tot = q => c.macroVoci(q.flatMap(x => x.voci), alimenti);
  const mancano = m(105, 32, 50);
  const e = c.chiudiGiornata(p, mancano, alimenti);
  for (const k of c.MACRO) assert.ok(Math.abs(tot(e)[k] - mancano[k]) <= 3, `${k}: ${tot(e)[k]}`);
  assert.equal(e[0].voci[3].g, 110);
  assert.equal(p[0].voci[0].g, 100, 'non modifica l\'originale');
  assert.deepEqual(c.chiudiGiornata(p, m(0, 0, 0), alimenti)[0].voci.map(v => v.g), [50, 50, 8, 110]);
  assert.deepEqual(c.chiudiGiornata(p, m(900, 200, 300), alimenti)[0].voci.map(v => v.g), [150, 150, 23, 110]);
});

test('date locali, anche a cavallo dell\'ora legale', () => {
  assert.equal(c.dataLocale(new Date(2026, 0, 1, 0, 30)), '2026-01-01');
  assert.equal(c.spostaGiorno('2026-03-29', 1), '2026-03-30');
  assert.equal(c.spostaGiorno('2026-01-01', -1), '2025-12-31');
});

test('i file salvati per l\'uso offline esistono tutti', { skip: !existsSync(new URL('../sw.js', import.meta.url)) }, () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  const file = [...sw.matchAll(/'\.\/([^']+)'/g)].map(x => x[1]);
  assert.ok(file.length > 4);
  for (const f of file) assert.ok(existsSync(new URL(`../${f}`, import.meta.url)), f);
});
