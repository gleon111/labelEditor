/* Sorgente della libreria 2D incorporata in index.html: bwip-js con i soli QR e DataMatrix (circa 113 KB invece di 1,1 MB).
   Per rigenerarla, dalla cartella test:
     npm install && npx esbuild@0.28.2 bwip-ridotto.mjs --bundle --minify --charset=utf8 --target=es2020 --format=iife --legal-comments=none
   e sostituire il primo <script> di index.html, conservando la nota di licenza. */
import { bwipp_encode, bwipp_qrcode, bwipp_datamatrix } from './node_modules/bwip-js/dist/bwipp.mjs';
const pod = v => Array.isArray(v) ? v.b.slice(v.o, v.o + v.length) : v;
const S = { qrcode: bwipp_qrcode, datamatrix: bwipp_datamatrix };
globalThis.bwipjs = { raw(id, text, opts) { return bwipp_encode({}, S[id], text, opts || {}, true).filter(e => e instanceof Map).map(m => ({ pixs: pod(m.get('pixs')), pixx: m.get('pixx'), pixy: m.get('pixy') })); } };
