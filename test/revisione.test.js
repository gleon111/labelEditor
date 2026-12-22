/* Prove sull'app vera (index.html) in Chromium. Il simulatore riceve solo lo script, mai il documento dell'editor.
   - test normali: comportamento che deve restare vero;
   - test con { todo }: difetti APERTI descritti in REVISIONE.md. Falliscono senza far fallire la suite;
     quando un difetto viene corretto, togliere "todo".
   Avvio: cd test && npm install && npm test   (serve Playwright con Chromium) */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path'), { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const APP = pathToFileURL(path.join(__dirname, '..', 'index.html')).href;
const BWIP = path.join(__dirname, 'node_modules/bwip-js/dist/bwip-js-min.js');
let browser, page, offline;

async function open(withBwip) {
  const p = await browser.newPage();
  await p.route(/^https?:/, r => withBwip && /bwip-js/.test(r.request().url()) ? r.fulfill({ path: BWIP, contentType: 'text/javascript' }) : r.abort());
  await p.goto(APP);
  await p.evaluate(async () => {
    await Promise.all(['SimMono', 'SimBold', 'SimSans'].map(f => document.fonts.load('20px ' + f)));
    const DPI = { zpl203: 203.2, zpl300: 300, dpl: 203.2, dpl203: 203.2 };
    window.T = {
      doc(target, w, h, objs, opts) { const d = Core.newDoc(); d.target = target; d.label = { w, h }; Object.assign(d.opts, opts || {}); d.objs = objs.map((o, i) => Object.assign({ id: 'x' + i, rot: 0 }, o)); return d; },
      gen(...a) { return Core.generate(T.doc(...a), a[0], null); },
      sim: (s, target, size) => Sim.run(s, { dpi: DPI[target], size }),
      parse: (s, target) => target.startsWith('dpl') ? Core.parseDPL(s, 203) : Core.parseZPL(s, target),
      diff(a, b) { if (!a.ok || !b.ok) throw new Error(a.error || b.error); let n = 0, ink = 0; for (let i = 0; i < a.data.length; i++) { if (a.data[i] !== b.data[i]) n++; ink += a.data[i]; } if (!ink) throw new Error('bitmap vuota: confronto senza valore'); return n; },
      async app(src, fmt) { const r = await __app.importCode(src, fmt); __app.setDoc(r.doc); await new Promise(z => setTimeout(z, 200)); return { code: __app.gen().code, warnings: r.warnings }; },
      pad: s => s.split('\n').map(l => l.padEnd(69)).join('\r\n'),
      body: s => Core.parseZPL('^XA' + s + '^XZ', 'zpl203')
    };
  });
  return p;
}
before(async () => { browser = await chromium.launch(); page = await open(true); offline = await open(false); });
after(() => browser.close());
const TODO = id => ({ todo: 'difetto aperto ' + id + ' in REVISIONE.md' });

/* ---------- giro completo sugli esempi ---------- */
for (const [k, fmt, size] of [['dpl', 'dpl203', { w: 84, h: 210 }], ['zpl300', 'zpl300', { w: 60, h: 25 }], ['zpl200', 'zpl203', { w: 84, h: 210 }]])
  test(`esempio ${k}: import → export → import → export stabile, ≤ 69 caratteri`, async () => {
    const r = await page.evaluate(async ([k, fmt, size]) => {
      const a = await T.app(SAMPLES[k], fmt), b = await T.app(a.code, fmt);
      return { same: a.code === b.code, max: Math.max(...a.code.split('\n').map(l => l.length)), diff: T.diff(await T.sim(a.code, fmt, size), await T.sim(b.code, fmt, size)) };
    }, [k, fmt, size]);
    assert.equal(r.same, true); assert.ok(r.max <= 69, 'riga da ' + r.max); assert.equal(r.diff, 0);
  });
test('esempio zpl200: export identico punto per punto allo script originale', async () => {
  assert.equal(await page.evaluate(async () => { const s = { w: 84, h: 210 }, a = await T.app(SAMPLES.zpl200, 'zpl203'); return T.diff(await T.sim(SAMPLES.zpl200, 'zpl203', s), await T.sim(a.code, 'zpl203', s)); }), 0);
});

/* ---------- giro completo sui formati dell'utente ---------- */
for (const target of ['zpl203', 'zpl300', 'dpl']) for (const [w, h] of [[60, 25], [60, 20], [60, 15], [210, 84]])
  test(`${target} ${w}×${h} mm: giro completo a 4 rotazioni`, async () => {
    const res = await page.evaluate(async ([t, w, h]) => {
      const out = [];
      for (const rot of [0, 90, 180, 270]) {
        const objs = [{ type: 'text', text: 'Testo Ag', h: 3, wf: 100, x: 20, y: 1, rot }, { type: 'text', text: 'D123', h: 2.25, bold: false, zfont: 'D', wf: 56, x: 30, y: 1, rot },
          { type: 'barcode', sym: 'code128', data: '123', h: 3, mod: 0.125, x: 40, y: 1, rot }, { type: 'barcode', sym: 'code39', data: 'A1', h: 3, mod: 0.125, ratio: 3, x: 45, y: 1, rot },
          { type: 'qr', data: 'PROVA', ec: 'M', mod: 0.25, x: 5, y: 2 }, { type: 'dm', data: 'PROVA', mod: 0.25, x: 5, y: 8 }, { type: 'box', w: 58, h: h - 2, t: 0.4, fill: false, x: 1, y: 1 }];
        const c1 = T.gen(t, w, h, objs).code, c2 = Core.generate((await T.parse(c1, t)).doc, t, null).code;
        out.push([c1 === c2, T.diff(await T.sim(c1, t, { w, h }), await T.sim(c2, t, { w, h }))]);
      }
      return out;
    }, [target, w, h]);
    for (const r of res) assert.deepEqual(r, [true, 0]);
  });

/* ---------- a capo a 69 ---------- */
test('a capo: nessuna riga ZPL oltre 69 e, riunendo le righe, il codice è identico', async () => {
  const bad = await page.evaluate(() => {
    const bad = [];
    for (let n = 1; n < 200; n++) for (const data of ['A'.repeat(n), '^' + 'b'.repeat(n)]) {
      const o = [{ type: 'text', text: data, h: 4, x: 2, y: 2 }, { type: 'barcode', sym: 'code128', data, h: 8, mod: 0.125, x: 2, y: 8 }];
      const a = T.gen('zpl203', 60, 25, o).code, b = T.gen('zpl203', 60, 25, o, { maxCol: 0 }).code;
      if (a.split('\n').some(l => l.length > 69) || a.replace(/\n/g, '') !== b.replace(/\n/g, '')) bad.push(n);
    }
    return bad;
  });
  assert.deepEqual(bad, []);
});
test('grafica ~DG spezzata: righe riempite di spazi a 69 danno la stessa bitmap', async () => {
  assert.equal(await page.evaluate(async () => { const s = { w: 60, h: 25 }, c = (await T.app(SAMPLES.zpl300, 'zpl300')).code; return T.diff(await T.sim(c, 'zpl300', s), await T.sim(T.pad(c), 'zpl300', s)); }), 0);
});
test('barcode: ^FS non finisce mai su una riga diversa dai dati', async () => {
  const bad = await page.evaluate(() => { const b = []; for (let n = 1; n < 45; n++) if (/\^FD[^^\n]*\n\^FS/.test(T.gen('zpl203', 60, 25, [{ type: 'barcode', sym: 'code128', data: 'A'.repeat(n), h: 8, mod: 0.125, x: 2, y: 2 }]).code)) b.push(n); return b; });
  assert.deepEqual(bad, []);
});
test('^FH non resta mai in fondo alla riga', async () => {
  const bad = await page.evaluate(() => { const b = []; for (let n = 1; n < 60; n++) if (/\^FH\n/.test(T.gen('zpl203', 60, 25, [{ type: 'text', text: '^' + 'A'.repeat(n), h: 4, x: 2, y: 2 }]).code)) b.push(n); return b; });
  assert.deepEqual(bad, []);
});

test('righe riempite di spazi: ^FS mai spezzato e campi identici, per ogni lunghezza', async () => {
  const bad = await page.evaluate(() => {
    const bad = [], ops = s => JSON.stringify(Sim._p.parseZPL(s, 203).blocks.filter(b => b.ops.length)[0].ops);
    for (const x of [2, 20, 150]) for (let n = 1; n < 220; n++) for (const [i, data] of ['A'.repeat(n), '^' + 'b'.repeat(n), '<QTA>' + '_'.repeat(n)].entries()) {
      const o = [{ type: 'barcode', sym: 'code128', data, h: 8, mod: 0.125, x, y: 8 }, { type: 'text', text: data, h: 4, x, y: 2 }, { type: 'qr', data, mod: 0.25, x, y: 9 }];
      const c = T.gen('zpl203', 210, 84, o).code, one = T.gen('zpl203', 210, 84, o, { maxCol: 0 }).code, L = c.split('\n');
      /* la stampante ignora gli a capo ma non gli spazi: si uniscono le righe riempite */
      const joined = c => c.split('\n').map(l => l.padEnd(69)).join('').replace(/(\^FS|\^XZ|\^XA) +/g, '$1');
      if (L.some(l => l.length > 69 || /\^F?$/.test(l) || /\^FH$/.test(l)) || ops(joined(c)) !== ops(one)) bad.push([x, n, i]);
    }
    return bad;
  });
  assert.deepEqual(bad, []);
});

/* ---------- generatori ---------- */
test('ZPL Code 128: ">" sopravvive a export e import; i codici di subset importati restano intatti', async () => {
  const r = await page.evaluate(async () => {
    const o = d => ({ type: 'barcode', sym: 'code128', data: d, h: 8, mod: 0.25, x: 2, y: 2 }), back = async s => (await T.parse(s, 'zpl203')).doc;
    const a = await back(T.gen('zpl203', 60, 25, [{ ...o('A>5B>'), raw128: false }]).code), raw = [];
    for (const d of ['>;123456', '>;>8001234>6AB', '>:AB>5123456', '>9AB>6cd']) { const doc = await back('^XA^FO16,16^BY2^BCN,64,N,N,N^FD' + d + '^FS^XZ'), g = Core.generate(doc, 'zpl203', null).code; raw.push([g.includes('^FD' + d + '^FS'), Core.bars(doc.objs[0], 8).total === Sim._p.code128Widths(d, 'N', 2).reduce((x, y) => x + y)]); }
    return { data: a.objs[0].data, raw, legacy: T.gen('zpl203', 60, 25, [o('>;1234')]).code.includes('^FD>;1234^FS') };
  });
  assert.deepEqual(r, { data: 'A>5B>', raw: Array(4).fill([true, true]), legacy: true });
});
test('DPL Code 128: dati identici dopo export e import, posizione giusta anche ruotato', async () => {
  const r = await page.evaluate(async () => {
    const out = [];
    for (const data of ['ABC123', 'BX1', 'C12', 'P9', '123456', 'A>5']) for (const auto of [false, true]) for (const rot of [0, 90, 180, 270]) {
      const objs = [{ type: 'barcode', sym: 'code128', data, auto, raw128: false, h: 5, mod: 0.125, x: 15, y: 1, rot }], c = T.gen('dpl', 60, 25, objs).code, d = Core.parseDPL(c, 203).doc;
      const s = await T.sim(c, 'dpl', { w: 60, h: 25 }); let x0 = 1e9; s.data.forEach((v, i) => { if (v) x0 = Math.min(x0, i % s.w); });
      if (d.objs[0].data !== data || Core.generate(d, 'dpl', null).code !== c || Math.abs(x0 - 120) > 2) out.push([data, auto, rot, d.objs[0].data, x0]);
    }
    return out;
  });
  assert.deepEqual(r, []);
});
test('ZPL Code 128: ">" nei dati va scritto ">0"', async () => {
  assert.match(await page.evaluate(() => T.gen('zpl203', 60, 25, [{ type: 'barcode', sym: 'code128', data: 'A>5B', h: 8, mod: 0.25, x: 2, y: 2 }]).code), /\^FDA>05B\^FS/);
});
test('DPL Code 128: i dati iniziano con il selettore di subset B', async () => {
  assert.match(await page.evaluate(() => T.gen('dpl', 60, 25, [{ type: 'barcode', sym: 'code128', data: 'ABC123', h: 8, mod: 0.25, x: 2, y: 2 }]).code), /^1e\d{13}BABC123$/m);
});
test('DPL QR: la posizione non dipende dalla correzione scelta (la stampante usa sempre M)', TODO('A5'), async () => {
  const [m, h] = await page.evaluate(() => ['M', 'H'].map(ec => T.gen('dpl', 60, 25, [{ type: 'qr', data: 'https://esempio.it/12345', ec, mod: 0.5, x: 2, y: 2 }]).code.match(/^1W1d.*$/m)[0]));
  assert.equal(h, m);
});
test('DPL QR senza rete: posizione uguale a quella con la libreria, oppure avviso', TODO('A5'), async () => {
  const f = () => { const r = T.gen('dpl', 60, 25, [{ type: 'qr', data: 'https://esempio.it/12345', ec: 'M', mod: 0.5, x: 2, y: 2 }]); return { rec: r.code.match(/^1W1d.*$/m)[0], w: r.warnings.length }; };
  const a = await page.evaluate(f), b = await offline.evaluate(f);
  assert.ok(a.rec === b.rec || b.w > 0, a.rec + ' / ' + b.rec);
});
test('DPL: larghezza carattere diversa da 100% applicata o segnalata', TODO('A6'), async () => {
  const r = await page.evaluate(() => [100, 200].map(wf => T.gen('dpl', 60, 25, [{ type: 'text', text: 'Largo', wf, h: 4, x: 2, y: 2 }])));
  assert.ok(r[0].code !== r[1].code || r[1].warnings.length > 0);
});
for (const [dpi, unit, id] of [[203, 'in', 'A7'], [300, 'in', null], [203, 'mm', null], [300, 'mm', 'A7']])
  test(`DPL ${dpi} dpi ${unit}: immagine larga a fasce senza righe bianche`, id ? TODO(id) : {}, async () => {
    const n = await page.evaluate(async ([dplDpi, dplUnit]) => {
      let worst = 0;
      for (let i = 0; i < 20; i++) {
        const c = T.gen('dpl', 210, 84, [{ type: 'ellipse', w: 200, h: 20, t: 0.4, fill: true, x: i / 10, y: 2 }], { dplDpi, dplUnit }).code, dpi = dplDpi === 300 ? 300 : 203.2;
        const r = await Sim.run(c, { dpi, size: { w: 210, h: 84 } }), y = Math.round(12 / 25.4 * dpi), ln = r.data.slice(y * r.w, (y + 1) * r.w); let k = 0;
        for (let x = ln.indexOf(1); x <= ln.lastIndexOf(1); x++) if (!ln[x]) k++; worst = Math.max(worst, k);
      }
      return worst;
    }, [dpi, unit]);
    assert.equal(n, 0);
  });
test('ZPL: ^BY resta entro 10 punti oppure c\'è un avviso', TODO('A8'), async () => {
  const r = await page.evaluate(() => T.gen('zpl300', 210, 84, [{ type: 'barcode', sym: 'code128', data: '1', h: 8, mod: 1.2, x: 2, y: 2 }]));
  assert.ok(+r.code.match(/\^BY(\d+)/)[1] <= 10 || r.warnings.length);
});

/* ---------- import ---------- */
const lossy = {
  '^GB bianco': '^FO10,10^GB200,100,100^FS^FO20,20^GB50,50,50,W^FS', '^FR (negativo)': '^FO10,10^GB200,100,100^FS^FO20,20^FR^A0N,30,30^FDNEG^FS',
  '^A@ (TrueType)': '^FO10,10^A@N,30,30,E:ARIAL.TTF^FDCiao^FS', '^FB su più righe': '^FO10,10^A0N,30,30^FB200,3,0,L^FDuno due tre quattro cinque sei^FS',
  '^FB a destra': '^FO10,10^A0N,30,30^FB400,1,0,R^FD12^FS', '^BC testo sopra': '^FO10,50^BY2^BCN,50,Y,Y^FD123^FS', '^BE (EAN-13)': '^FO10,10^BY2^BEN,50,Y^FD123456789012^FS', '^SN': '^FO10,10^A0N,30,30^SN001,1,Y^FS^FO1,1^GB9,9,1^FS'
};
for (const k in lossy) test('import: segnala ciò che non sa conservare, ' + k, TODO('B1'), async () => {
  assert.ok((await page.evaluate(async s => (await T.body(s)).warnings, lossy[k])).length > 0);
});
test('import: ^FH con sequenze UTF-8', TODO('B2'), async () => {
  assert.equal(await page.evaluate(async () => (await T.body('^CI28^FO10,10^A0N,30,30^FH^FDQuantit_C3_A0^FS')).doc.objs[0].text), 'Quantità');
});
test('import: conserva ^CI0', TODO('B2'), async () => {
  assert.equal(String(await page.evaluate(async () => (await T.body('^CI0^FO10,10^A0N,30,30^FDx^FS')).doc.opts.ci)), '0');
});

/* ---------- simulatore ---------- */
test('simulatore: ^FH vale solo per il suo campo', TODO('C1'), async () => {
  assert.deepEqual(await page.evaluate(() => Sim._p.parseZPL('^XA^FO5,5^A0N,20,20^FH^FDa_5E^FS^FO5,40^A0N,20,20^FDX_41^FS^XZ', 203).blocks[0].ops.map(o => o.str)), ['a^', 'X_41']);
});
for (const [k, s] of Object.entries({ '^SN': '^FO10,10^A0N,30,30^SN001,1,Y^FS', '^FV': '^FO10,10^A0N,30,30^FVciao^FS', '^GS': '^FO10,10^GSN,30,30^FDA^FS', '^PMY': '^PMY', '^LS': '^LS40', '^B3 con cifra di controllo': '^FO10,90^B3N,Y,40,N^FDAB^FS' }))
  test('simulatore: dichiara ciò che non simula, ' + k, TODO('C2'), async () => {
    assert.ok(await page.evaluate(async s => { const r = await T.sim('^XA' + s + '^FO100,60^A0N,30,30^FDx^FS^XZ', 'zpl203', { w: 60, h: 25 }); return r.warnings.length + r.unsupported.length; }, s) > 0);
  });
test('simulatore: il QR scende dell\'altezza impostata in ^BY', TODO('C3'), async () => {
  const [a, b] = await page.evaluate(async () => { const o = []; for (const by of ['', '^BY2,3,80']) { const r = await T.sim('^XA' + by + '^FO50,50^BQN,2,4^FDMA,HELLO^FS^XZ', 'zpl203', { w: 60, h: 25 }); o.push(Math.floor(r.data.indexOf(1) / r.w)); } return o; });
  assert.deepEqual([a, b], [60, 130]);
});
test('simulatore DPL: il primo carattere A/B/C del Code 128 è il subset, non un dato', async () => {
  const n = await page.evaluate(async () => { const o = []; for (const d of ['123456', 'B123456']) { const r = await T.sim('~n\n~L\nD11\n1e4203100200020' + d + '\nQ0001\nE\n', 'dpl', { w: 60, h: 25 }); o.push(r.data.reduce((a, v) => a + v, 0)); } return o; });
  assert.equal(n[1], n[0]);
});
