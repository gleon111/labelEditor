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
test('DPL QR: la posizione non dipende dalla correzione scelta (la stampante usa sempre M)', async () => {
  const [m, h] = await page.evaluate(() => ['M', 'H'].map(ec => T.gen('dpl', 60, 25, [{ type: 'qr', data: 'https://esempio.it/12345', ec, mod: 0.5, x: 2, y: 2 }]).code.match(/^1W1d.*$/m)[0]));
  assert.equal(h, m);
});
test('DPL QR senza rete: posizione uguale a quella con la libreria, oppure avviso', async () => {
  const f = () => { const r = T.gen('dpl', 60, 25, [{ type: 'qr', data: 'https://esempio.it/12345', ec: 'M', mod: 0.5, x: 2, y: 2 }]); return { rec: r.code.match(/^1W1d.*$/m)[0], w: r.warnings.length }; };
  const a = await page.evaluate(f), b = await offline.evaluate(f);
  assert.ok(a.rec === b.rec || b.w > 0, a.rec + ' / ' + b.rec);
});
test('DPL: larghezza carattere diversa da 100% applicata o segnalata', async () => {
  const r = await page.evaluate(() => [100, 200].map(wf => T.gen('dpl', 60, 25, [{ type: 'text', text: 'Largo', wf, h: 4, x: 2, y: 2 }])));
  assert.ok(r[0].code !== r[1].code || r[1].warnings.length > 0);
});
for (const [dpi, unit] of [[203, 'in'], [300, 'in'], [203, 'mm'], [300, 'mm']])
  test(`DPL ${dpi} dpi ${unit}: immagine larga a fasce senza righe bianche`, async () => {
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
test('DPL: le fasce ricompongono la stessa immagine di un invio in un pezzo solo', async () => {
  const r = await page.evaluate(async () => {
    const out = [];
    await Promise.all([[203, 'in'], [300, 'in'], [203, 'mm'], [300, 'mm']].map(async ([dplDpi, dplUnit]) => {
      const dpi = dplDpi === 300 ? 300 : 203.2;
      for (const w of [33, 55, 71.3]) for (const x of [0, 1.3, 2.7]) {
        const o = [{ type: 'ellipse', w, h: 20, t: 1, x, y: 2 }], g = m => T.gen('dpl', 84, 25, o, { dplDpi, dplUnit, maxCol: m }).code, s = c => Sim.run(c, { dpi, size: { w: 84, h: 25 } });
        const a = g(69); out.push(a.split('\n').every(l => l.length <= 69) && T.diff(await s(a), await s(g(0))) === 0);
      }
    }));
    return out;
  });
  assert.deepEqual(r, Array(36).fill(true));
});
test('DPL: larghezza 200/50/150% e altezza oltre 72 pt applicate, le altre segnalate, e tornano dall\'import', async () => {
  const r = await page.evaluate(() => [[200, 4], [50, 4], [150, 4], [130, 4], [100, 40], [100, 4]].map(([wf, h]) => {
    const g = T.gen('dpl', 210, 84, [{ type: 'text', text: 'X', wf, h, x: 2, y: 2 }]), d = Core.parseDPL(g.code, 203).doc, o = d.objs[0];
    return [g.code.match(/^19...../m)[0].slice(0, 7), g.warnings.length, o.wf, Math.abs(o.h - h) < 0.4, Core.generate(d, 'dpl', null).code.match(/^19...../m)[0].slice(0, 7)];
  }));
  assert.deepEqual(r, [['1921A11', 0, 200, true, '1921A11'], ['1912A06', 0, 50, true, '1912A06'], ['1932A06', 0, 150, true, '1932A06'], ['1911A11', 1, 100, true, '1911A11'], ['1922A57', 0, 100, true, '1922A57'], ['1911A11', 0, 100, true, '1911A11']]);
});
test('codici 2D: la libreria incorporata dà le stesse matrici di bwip-js completa', async () => {
  const full = require('./node_modules/bwip-js/dist/bwip-js.js'), data = ['1', 'https://esempio.it/12345', 'P123-11|Q150|S150', 'Quantità 5 °C €', '0123456789'.repeat(12), 'Ab|'.repeat(80)];
  const mine = await offline.evaluate(d => d.map(t => ['L', 'M', 'Q', 'H', ''].map(ec => { const m = Core.matrix2D(ec ? { type: 'qr', data: t, ec } : { type: 'dm', data: t }); return [m.n, Array.from(m.pix).join('')]; })), data);
  data.forEach((t, i) => ['L', 'M', 'Q', 'H', ''].forEach((ec, k) => { const m = ec ? full.raw('qrcode', t, { eclevel: ec })[0] : full.raw('datamatrix', t, {})[0]; assert.deepEqual(mine[i][k], [m.pixx, Array.from(m.pixs).join('')]); }));
});
test('esempio dpl: ogni record esportato resta nella stessa riga e colonna dell\'originale', async () => {
  const r = await page.evaluate(async () => {
    const pos = c => c.split(/\r?\n/).filter(l => /^[1-4][0-9A-Za-z]{14}/.test(l) && l.slice(15).trim()).map(l => l.slice(7, 15)), num = p => [+p.slice(0, 4), +p.slice(4)];
    const a = pos(SAMPLES.dpl).map(num), b = pos((await T.app(SAMPLES.dpl, 'dpl203')).code).map(num);
    return [a.length, b.length, a.filter((p, i) => Math.abs(p[0] - b[i][0]) > 1 || Math.abs(p[1] - b[i][1]) > 1).length];
  });
  assert.ok(r[0] > 30); assert.equal(r[1], r[0]); assert.equal(r[2], 0);
});
test('codice 2D troppo lungo: avviso', async () => {
  assert.deepEqual(await page.evaluate(() => ['zpl203', 'dpl'].map(t => T.gen(t, 60, 25, [{ type: 'qr', data: 'x'.repeat(5000), mod: 0.25, x: 1, y: 1 }]).warnings.some(w => /codificabil/.test(w)))), [true, true]);
});
test('ZPL: ^BY resta entro 10 punti oppure c\'è un avviso', TODO('A8'), async () => {
  const r = await page.evaluate(() => T.gen('zpl300', 210, 84, [{ type: 'barcode', sym: 'code128', data: '1', h: 8, mod: 1.2, x: 2, y: 2 }]));
  assert.ok(+r.code.match(/\^BY(\d+)/)[1] <= 10 || r.warnings.length);
});

/* ---------- import ---------- */
const kept = {
  '^GB bianco': '^FO10,10^GB200,100,100^FS^FO20,20^GB50,50,50,W^FS', '^GB bianco arrotondato': '^FO10,10^GB200,100,100^FS^FO20,20^GB60,50,5,W,4^FS',
  '^GC e ^GE bianchi': '^FO10,10^GB300,100,100^FS^FO20,20^GC50,5,W^FS^FO100,20^GE90,50,6,W^FS',
  '^FR (negativo)': '^FO10,10^GB200,100,100^FS^FO20,20^FR^A0N,30,30^FDNEG^FS', '^LRY': '^LRY^FO10,10^GB200,100,100^FS^FO20,20^A0N,30,30^FDNEG^FS^FO20,60^BY2^BCN,30,N^FD12^FS',
  '^FB su più righe': '^FO10,10^A0N,30,30^FB200,3,4,L,10^FDuno due tre quattro cinque sei^FS', '^FB a destra': '^FO10,10^A0N,30,30^FB400,1,0,R^FD12^FS',
  '^FB centrato con ^LH': '^LH16,12^FO10,10^ADN,36,20^FB400,2,0,C^FDuno due tre quattro cinque^FS', '^FB con ^FT': '^FT10,120^A0N,32,32^FB200,2,0,R^FDuno due tre quattro^FS',
  '^FB ruotato': '^FO200,10^A0R,30,30^FB150,1,0,R^FD12^FS^FO100,10^A0B,30,30^FB150,1,0,R^FD12^FS', '^BC testo sopra': '^FO10,50^BY2^BCN,50,Y,Y^FD123^FS',
  '^B3 e ^B2 testo sopra': '^FO10,50^BY2^B3N,N,50,Y,Y^FD123^FS^FO10,140^B2N,40,Y,Y^FD1234^FS', '^FV': '^FO10,10^A0N,30,30^FVciao^FS^FO10,90^A0N,30,30^FDx^FS', '^CF bitmap': '^CFD,36,20^FO10,10^FDciao^FS'
};
for (const k in kept) test('import: conserva, stessa bitmap dopo export, ' + k, async () => {
  const r = await page.evaluate(async s => {
    const src = '^XA' + s + '^XZ', p = await T.parse(src, 'zpl203'), c = Core.generate(p.doc, 'zpl203', null).code, z = { w: 60, h: 25 };
    return { diff: T.diff(await T.sim(src.replace(/\^FV/g, '^FD'), 'zpl203', z), await T.sim(c, 'zpl203', z)), w: p.warnings, again: Core.generate((await T.parse(c, 'zpl203')).doc, 'zpl203', null).code === c };
  }, kept[k]);
  assert.deepEqual(r, { diff: 0, w: [], again: true });
});
test('import: nessun avviso falso sull\'esempio Zebra 300 (il blocco finale cancella solo il logo)', async () => {
  assert.deepEqual(await page.evaluate(async () => (await T.app(SAMPLES.zpl300, 'zpl300')).warnings), []);
});
test('import: ^A@ conserva il font TrueType', async () => {
  assert.match(await page.evaluate(async () => Core.generate((await T.body('^FO16,16^A@N,32,24,E:ARIAL.TTF^FDCiao^FS')).doc, 'zpl203', null).code), /\^FO16,16\^A@N,32,24,E:ARIAL\.TTF\^FDCiao\^FS/);
});
test('import: ^FB a destra resta un blocco, quindi segue un testo di lunghezza diversa', async () => {
  assert.equal((await page.evaluate(async () => (await T.app(SAMPLES.zpl300, 'zpl300')).code)).match(/\^FB460,1,0,R,0\^FD/g).length, 6);
});
const LOSS = { '^BE (EAN-13)': '^FO10,10^BY2^BEN,50,Y^FD123456789012^FS', '^SN': '^FO10,10^A0N,30,30^SN001,1,Y^FS', '^GS': '^FO10,10^GSN,30,30^FDA^FS', '^PMY': '^PMY', '^LS': '^LS40', '^B3 con cifra di controllo': '^FO10,10^B3N,Y,40,N^FDAB^FS',
  '^BC UCC': '^FO10,10^BCN,40,N,N,N,U^FD123^FS', 'font della stampante': '^FO10,10^AVN,80,71^FDX^FS', '^FN': '^FO10,10^A0N,30,30^FN1^FS', 'due etichette': '^FO1,1^A0N,30,30^FDuno^FS^XZ^XA^FO1,1^GB9,9,1^FS', 'due ^CI': '^CI0^FO1,1^A0N,30,30^FDuno^FS^CI28' };
for (const k in LOSS) test('import: avvisa di ciò che non conserva, ' + k, async () => {
  const r = await page.evaluate(async s => { const r = await T.body(s + '^FO100,100^A0N,30,30^FDx^FS'); return { w: r.warnings, t: r.doc.objs.map(o => o.text) }; }, LOSS[k]);
  assert.ok(r.w.some(w => /^Non conservato/.test(w)), JSON.stringify(r)); assert.ok(!r.t.includes('123456789012'));
});
test('import: gli avvisi restano visibili nella pagina finché non si chiudono', async () => {
  const r = await page.evaluate(async () => {
    document.getElementById('btnImport').click(); document.getElementById('impText').value = '^XA^FO1,1^A0N,30,30^SN001,1,Y^FS^XZ'; document.getElementById('impGo').click();
    await new Promise(z => setTimeout(z, 400)); __app.add('text'); await new Promise(z => setTimeout(z, 200)); const a = document.getElementById('impWarns')?.textContent || '';
    document.getElementById('impClose').click(); await new Promise(z => setTimeout(z, 200)); return [a.includes('^SN'), !document.getElementById('impWarns')];
  });
  assert.deepEqual(r, [true, true]);
});
test('^CI0: _F8 è "°" (tabella 850) e torna esadecimale; il carattere scritto in chiaro resta tale con avviso', async () => {
  const r = await page.evaluate(async () => {
    const f = async (s, ci) => { const d = (await T.body(ci + '^FO16,16^A0N,32,32' + s + '^FS')).doc, g = Core.generate(d, 'zpl203', null); return [d.objs[0].text, g.code.match(/\^F[HD].*\^FS/)[0], g.warnings.length]; };
    return [await f('^FH^FDN_F8', '^CI0'), await f('^FH^FDN_B0', '^CI27'), await f('^FH^FDN_C2_B0', '^CI28'), await f('^FDN°', '^CI0'), await f('^FH\\^FDN\\F8 A_B', '^CI0')];
  });
  assert.deepEqual(r, [['N°', '^FH^FDN_F8^FS', 0], ['N°', '^FH^FDN_B0^FS', 0], ['N°', '^FH^FDN_C2_B0^FS', 0], ['N°', '^FDN°^FS', 1], ['N° A_B', '^FH^FDN_F8 A_5FB^FS', 0]]);
});
test('DPL: bianco, negativo, testo sopra e blocchi sono segnalati; il blocco a destra resta allineato', async () => {
  const r = await page.evaluate(async () => {
    const g = o => T.gen('dpl', 60, 25, [o]), t = { type: 'text', text: 'ABC', h: 3, x: 5, y: 5 };
    const blk = [0, 90, 180, 270].map(rot => { const d = T.doc('dpl', 60, 60, [{ ...t, rot, fbj: 'L', fbw: 20, fbl: 1 }, { ...t, rot }]); d.objs[1].x = 5; const c = Core.generate(d, 'dpl', null).code.split('\n').filter(l => /^\d911/.test(l)); return c.length; });
    return [g({ type: 'box', w: 5, h: 5, t: 1, white: true, x: 1, y: 1 }), g({ ...t, rev: true }), g({ type: 'barcode', sym: 'code128', data: '1', h: 5, mod: 0.25, hr: true, hrAbove: true, x: 1, y: 5 }), g({ ...t, fbj: 'R', fbw: 40, fbl: 1 })].map(x => x.warnings.length > 0).concat(blk.every(n => n === 2));
  });
  assert.deepEqual(r, [true, true, true, true, true]);
});
test('import: ^FH con sequenze UTF-8', async () => {
  assert.equal(await page.evaluate(async () => (await T.body('^CI28^FO10,10^A0N,30,30^FH^FDQuantit_C3_A0^FS')).doc.objs[0].text), 'Quantità');
});
test('import: conserva ^CI0', async () => {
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
