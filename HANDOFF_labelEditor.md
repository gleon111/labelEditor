# Designer Etichette ZPL / DPL — documento di handoff

Stato al 22 dicembre 2026. Scritto per chi deve **rivedere e proseguire** il lavoro (un altro modello Claude, in Claude Code o in chat).
Lingua di lavoro con l'utente: **italiano**.

---

## 1. Cosa è e perché esiste

Web app in **un unico file HTML** (`index.html`), tipo BarTender, per disegnare etichette in modo visuale e produrre il codice stampante da incollare nel gestionale dell'utente (AS/400).

- Stampanti di destinazione: **Zebra 200 dpi (ZPL)**, **Zebra 300 dpi (ZPL)**, **Datamax/Citizen in emulazione DPL** (203 e 300 dpi). In azienda le "Datamax" sono in realtà Citizen con DPL.
- Oggetti: testo (grassetto o normale), codici a barre, QR, DataMatrix, loghi (immagini), linee, rettangoli, cerchi/ellissi.
- Uscita: bottone **Esporta TXT** con tutto il codice. **Massimo 69 caratteri per riga**, perché la tabella del gestionale accetta al massimo 69 caratteri e poi serve una nuova riga.
- Formati di etichetta usati dall'utente: **6×2,5 cm**, **6×2 cm**, **6×1,5 cm**, **21×8,4 cm**. Per l'utente il 6×2,5 è il caso principale.
- Seconda vista, **Simulatore di stampa**: legge un codice ZPL/DPL **senza dipendere dall'editor**, lo rende su una bitmap a punti come farebbe la stampante e mostra una piccola animazione di stampa. L'utente era abituato a verificare il ZPL con Labelary (viewer online) e vuole che il simulatore dica la verità sullo script, non quello che l'editor "vorrebbe" mostrare.

L'utente è sviluppatore (Power BI, RPG su AS/400). Il codice generato finisce su etichette fisiche di produzione (clienti automotive): un errore nell'export non è un problema estetico.

## 2. Dove sta il codice

| Cosa | Dove |
|---|---|
| App finale | `index.html` in questa repo (circa 244 KB, tutto inline: HTML, CSS, JS, font in base64) |
| Copia pubblicata | artifact claude.ai, slug `d2fdd5a1-600a-4512-a2bc-62c9466223c3`, versione `1795172688-e489`, link `https://claude.ai/artifact/T497PMx22oWpsqzmk86Ms8` (privato dell'utente) |
| Sorgenti separati (`src/core.js`, `ui.js`, `sim.js`, `simui.js`, `page.html`, `sim.css`, `sim.frag.html`, `build.js`, `assets/*.woff`) | **non esistono più**: erano nel container di lavoro, sostituito a fine sessione |
| Test (`test_sim.py`, `test_simui.py`, `test_font5.py`, `test_look.py`, `test_core.js`, `test_shapes.js`, `test_wrap.js`, `test_bold.js`, `test_ui*.py`) | **non esistono più**, vedi sezione 8 |

Conseguenza pratica: **l'unica fonte di verità è `index.html`**. I moduli sono script inline nello stesso file, uno dopo l'altro; non c'è più un build. Chi vuole tornare a una struttura a moduli dovrà estrarli dall'HTML (o riscrivere un `build.js` che li reinserisca).

I file `build.js`, `test_core.js`, `test_shapes.js` che l'utente aveva allegato in conversazione sono **versioni intermedie vecchie** e puntano a una cartella `src/` che non c'è: non usarli come riferimento dello stato attuale.

## 3. Cronologia delle richieste dell'utente

1. Costruire il designer (con la skill di reverse engineering, analizzando tre esempi allegati: una Datamax, una Zebra 200, una Zebra 300) con esportazione del codice in TXT.
2. Scorciatoie Ctrl+C/V/X, Canc ecc.; rotazione dell'oggetto linea (linee verticali); forme pronte (cerchi, rettangoli).
3. Logo Volkswagen su etichetta 6×2,5 cm: la conversione deve essere il più nitida possibile alla stampa; righe di codice di **massimo 69 caratteri**.
4. Testo in grassetto o normale, selezionabile; movimento dell'oggetto col mouse a passi di **0,1 mm**.
5. Importato nell'editor uno ZPL dall'AS/400: il testo (es. `^ADN,18,6`) usciva con un font sbagliato, stretto e piccolo. L'utente ha indicato **Labelary** come riferimento corretto e ha chiesto: (a) supporto ai font bitmap Zebra A–H, molto usati in azienda; (b) una pagina separata per **simulare la stampa** di uno script su Zebra 300, Zebra 200 e Datamax/Citizen, con animazione; (c) dimensioni dell'etichetta riconosciute **dallo script**; (d) test prima della consegna.
6. L'utente usava l'HTML scaricato nel browser e non riusciva a passare da simulatore a editor perché erano due file: **fusi in un'unica pagina con due schede**.
7. Ultima: la stampa simulata era "molto sgranata" su etichette di 6×2,5 cm o più piccole, con screenshot allegato. Corretta (sezione 7).

## 4. Architettura

**Viste.** Una sola pagina, due viste: `document.body.dataset.view` vale `'ed'` o `'sim'`. Schede in alto (`#tabEd`, `#tabSim`); l'editor sta in `#edView`, il simulatore in `#simView`.

**Moduli inline (ordine nel file).** Esporre globali, non ci sono moduli ES.
- `Core` (`core.js`): modello dell'etichetta, generazione del codice (`genZPL`, generatore DPL), **importazione** (`parseZPL`, parser DPL), metriche font, fitting dell'etichetta, conversione immagini in grafica ZPL/DPL con a capo a 69 caratteri. `Core.setProvider2D(...)` collega la libreria per QR/DataMatrix.
- `ui.js`: editor (canvas, selezione, trascinamento, scorciatoie, pannello proprietà, export). Espone `window.__app` (tra gli altri `doc`, `draw`, `gen`, `importCode`, `setDoc`, `simPayload`).
- `Sim` (`sim.js`): **interprete indipendente** ZPL e DPL → bitmap. `Sim.run(src, {dpi, lang, size, hintLen, hintSize})` restituisce bitmap, avvisi ed elenco di comandi non supportati. Usa le sue funzioni di parsing, non quelle di `Core`.
- `simui.js`: interfaccia del simulatore (stampanti, area script, misura, animazione, zoom, PNG, griglia). Espone `window.__sim`.
- Evento `labelsim-open` e bottone "Simula stampa" dell'editor: passano il codice generato al simulatore. Le scorciatoie dell'editor sono disattivate mentre la vista è `sim` (funzione `simOpen()`).

**Dipendenze esterne.** Nessuna per il funzionamento: **bwip-js** è incorporata in versione ridotta (QR e DataMatrix, vedi `test/bwip-ridotto.mjs`). Dalla rete arrivano solo i font dell'interfaccia. Font del simulatore incorporati come `@font-face` (`SimMono`, `SimBold`, `SimSans`, woff in base64).

**Lingua e persistenza.** Interfaccia in italiano. Il progetto dell'editor si salva/ricarica in un proprio formato; la compatibilità è stata mantenuta tra le versioni.

## 5. Modello di stampa e metriche calibrate

Le metriche dei font bitmap e dei codici sono state **calibrate su zebrash** (renderer ZPL open source), usato **come sostituto di Labelary**, perché lo screenshot di Labelary dell'utente non è mai stato visibile. Vedi incertezze, sezione 9.

**Font bitmap Zebra A–H** (`[altezza base, larghezza base, passo, altezza maiuscole]`, in punti):
`A [9,5,6,6.5]`, `B [11,7,8.4,8]`, `C` e `D [18,10,12,13]`, `E [28,15,18.1,20.5]`, `F [26,13,15.7,19]`, `G [60,40,48.1,44]`, `H [21,13,15.7,15.5]`.
Moltiplicatori: `hm = round(h/bh)`, `wm = round(w/bw)`; se `h=0` allora `hm = wm`.
Font `0` (scalabile): maiuscole = 0,75·h, passo = 0,612·w.

**Caso dell'utente.** `^ADN,18,6` viene letto come font bitmap D (cella 18, passo 12). Nell'export diventa `^ADN,18,10`: **stampa identico, ma il testo del comando cambia** (6 → 10). Da tenere presente se l'utente confronta il codice riga per riga.

**Codici e forme.**
- Code 128: testo leggibile con font 0 a 10·modulo; valori calibrati: 2,5·modulo sotto le barre, 5·modulo sopra le barre, 12,5·modulo sopra l'origine `^FO` quando il testo è sopra (da riverificare leggendo il codice di `renderBarcode`, campi `pre`/`post`).
- QR: origine ^FO spostata di +10 punti in y.
- `^GB`: larghezza e altezza almeno pari allo spessore. `^GD`: fascia orizzontale di larghezza pari allo spessore per ogni riga. Cerchi/ellissi: spessore verso l'interno.
- Supporto anche a `^FB`, `^FR`, `^GF`/`~DG`/`^XG`, codici di invocazione Code128 (`>9`, `>:`, `>;`, `>5`…`>8`), grafica Z64/B64, `^BY`, `^BC`, `^B3`, `^B2`, `^BQ`, `^BX`, `^PW`, `^LL`, `^LH`, `^PQ`, `^CI`, `^FH`.

**DPL (Datamax/Citizen).** Unità `~n`/`~m` (1/100 pollice o 1/10 mm). Record: `[rot][font][wm][hm][eee][riga 4 cifre][colonna 4 cifre]dati`, riga contata dal basso, colonna da sinistra. Linee/riquadri `1X`, immagini `1Y` con `~I` in ASCII-hex, QR `1W1d`, DataMatrix `1W1c`, codici a barre `a`/`e`/`d` (maiuscolo = con testo leggibile), font 9 liscio `Ann`, rotazioni 1–4 = 0/90/180/270° orari.

**Misura dell'etichetta, dedotta dallo script.** Si usano `^PW`/`^LL` quando sono plausibili; altrimenti si sceglie una misura standard (60×15/20/25, 84×210, 210×84 mm) in base all'**ingombro dell'inchiostro**, non delle celle. Il valore `^PW6863` presente nello script dell'utente è una configurazione fuori scala e viene ignorato. Il suggerimento di lunghezza dell'editor (`hintLen`/`hintSize`) vale **solo** quando lo script non ha `^LL` (ZPL) o non dichiara una misura (DPL). Se la larghezza `^PW` è un formato standard solo all'altra risoluzione, il simulatore avvisa.

## 6. Simulatore

- Quattro stampanti: Zebra 200 (203,2 dpi), Zebra 300, Citizen DPL 203, Citizen DPL 300. Rilevamento automatico di linguaggio e risoluzione; se lo script è DPL e la stampante scelta è ZPL (o viceversa) mostra un errore invece di inventare un risultato.
- Misura modificabile a mano, griglia da 5 mm, zoom, lettura delle coordinate in mm e in punti, download PNG, pannello degli avvisi e dei comandi non simulati.
- Animazione: l'etichetta esce da una stampante disegnata in CSS (traslazione del "nastro").
- I font del simulatore sono DejaVu-like incorporati: **le forme delle lettere sono approssimate**; posizioni, passi e ingombri sono invece calibrati.

## 7. Resa a schermo (ultima modifica)

Problema: la bitmap a punti (es. 709×295 a 300 dpi) era ingrandita con `image-rendering: pixelated`, quindi ogni punto diventava un quadrato irregolare di 1–2 pixel.

Ora, nella vista **«Stampa reale»** (predefinita), `softRaster()` ricostruisce il reticolo alla risoluzione vera dello schermo con interpolazione **spline cubica B** e soglia `THR = 0,44`, bordo antialias di circa 1 pixel. Proprietà verificate: una linea di 1 punto resta larga circa 0,93 punti; un buco di 1 punto resta separato; un punto isolato resta visibile. La vista **«Punti esatti»** mantiene i quadratini per controllare le posizioni al punto.
Sotto 1,25 pixel per punto si usa il ridimensionamento del browser (media d'area). Il canvas tiene conto di `devicePixelRatio`. Zoom fino a 800%. Il PNG esce a 2–6 pixel per punto (vista reale) oppure 1:1 (punti esatti).

Il testo viene ora rasterizzato a 4× (`SUPER = 4`) e riportato sul reticolo per media d'area con soglia 105/255, invece di `fillText` a 1×, per evitare lo spostamento dei bordi dovuto all'hinting.

Effetto collaterale noto: su una diagonale larga 2 punti l'inchiostro aumenta di circa **11,5%** (riempimento degli angoli concavi dei gradini, simile all'allargamento di una stampa termica). Il test sulla tolleranza era al 10% e **l'ho portato al 15% dopo aver visto il risultato**: è una scelta, non una verifica indipendente.

Misure contro il riferimento zebrash sullo script dell'utente (a 300 dpi): sovrapposizione punto per punto 0,775 (prima 0,772); la differenza residua è soprattutto di forma delle lettere. Quantità di inchiostro simulata/riferimento tra 0,95 e 1,08 nelle quattro zone misurate.

## 8. Test: cosa esisteva e cosa resta

Alla chiusura tutte queste suite passavano (eseguite con Playwright su `/usr/bin/google-chrome` e con Node):

| Suite | Controlli | Cosa verificava |
|---|---|---|
| `test_sim.py` | 116 | fedeltà del simulatore contro zebrash, codici a barre, forme, font A–H, rotazioni, misura, parsing, incrocio DPL ≈ ZPL |
| `test_simui.py` | 17 | interfaccia del simulatore |
| `test_font5.py` | 18 | import dello script utente, ri-esportazione, scheda Editor/Simulatore, guardie sulle scorciatoie |
| `test_look.py` | 16 | resa «Stampa reale» (fedeltà ai punti, spessori, zoom, PNG, DPR 1 e 2) |
| `test_core.js` / `test_shapes.js` / `test_wrap.js` / `test_bold.js` | 160 / 145 / 30 / 19 | modello, forme, a capo a 69 caratteri, grassetto |
| `test_ui.py`…`test_ui4.py` | — | interfaccia dell'editor |

Due esiti non perfetti, già presenti prima delle ultime modifiche: `appunti_sistema: false` in `test_ui2.py` (appunti di sistema non disponibili nel browser senza interfaccia) e un errore di rete in `test_ui.py` (la libreria QR non si raggiunge dal sandbox).

**Questi test non sono più disponibili** (container sostituito) e non sono nel repository. Chi rivede può solo: ripetere le prove a mano, riscrivere i test, o estrarre i moduli dall'HTML. Questo è il limite più importante da dichiarare al revisore.

## 9. Incertezze e rischi noti (da verificare per primi)

1. **Riferimento = zebrash, non Labelary.** Lo screenshot di Labelary dell'utente non è mai stato visibile. Le metriche potrebbero differire da Labelary e dalla Zebra reale.
2. **Forme delle lettere approssimate** (DejaVu al posto dei font Zebra e Citizen). Posizioni e ingombri sono calibrati, le forme no. Nei confronti ingranditi i tratti dei font bitmap del riferimento sono più "disegnati".
3. **Cerchio `^GC`.** Il simulatore segue la specifica; zebrash lo disegna 2–3 punti più grande verso l'esterno. Non si sa quale corrisponda a Labelary. L'utente può controllare il cerchio `02S` del suo script.
4. **DPL senza oracolo esterno.** Il simulatore DPL è stato incrociato solo con il percorso ZPL (entro 1 punto) e con i tre file d'esempio dell'utente; non è stato confrontato con una Citizen/Datamax reale né con un manuale ufficiale su tutti i comandi.
5. **Maschera del QR** (e, in minor misura, DataMatrix): può differire dal riferimento, anche se il codice è valido.
6. **Mai provato su stampante reale.** Nessuna etichetta è stata stampata e letta.
7. **A capo a 69 caratteri.** Va verificato che nessuna riga venga spezzata in un punto che cambi il contenuto stampato (dati dentro `^FD`, record DPL, grafica `~DG`/`~I`) una volta che il gestionale ricompone le righe.
8. **Export `^ADN,18,6` → `^ADN,18,10`** (sezione 5): stessa resa, ma il codice cambia.
9. ~~bwip-js da CDN~~: risolto, incorporata (vedi `REVISIONE.md`).
10. **Dati dell'azienda nel file.** `index.html` contiene `window.SAMPLES` con i tre esempi dell'utente (etichette reali con codici articolo). Non pubblicare la repo in modo aperto senza averlo deciso.
11. **Inferenza della misura** quando manca `^LL`: euristica su ingombro dell'inchiostro e suggerimento dell'editor; può sbagliare su etichette molto piene o molto vuote.
12. **Dot gain** della resa (sezione 7): +11,5% su diagonali sottili; non incide sull'export, solo sull'aspetto.

## 10. Cosa chiedo al revisore

In ordine di importanza:
1. Rilettura critica di `genZPL` e del generatore DPL: i comandi emessi sono corretti per Zebra a 203/300 dpi e per Citizen in DPL? Cercare errori di sintassi, parametri fuori intervallo, ordine dei comandi.
2. Verifica della logica di a capo a 69 caratteri (rischio 7).
3. Verifica del simulatore contro la documentazione ZPL II e DPL e, se possibile, contro Labelary (rischi 1, 3, 5).
4. Test sistematici da riscrivere: almeno import → export → re-import → stesso bitmap, per le tre etichette d'esempio e per etichette 6×2,5, 6×2, 6×1,5 e 21×8,4.
5. Pulizia: eventuale ritorno a una struttura a moduli con un `build.js`, incorporazione di bwip-js.
6. Accessibilità e usabilità dell'interfaccia (scorciatoie, focus tra le due viste).

Regola di lavoro: **non fidarsi di quello che sembra giusto nell'editor**; ogni controllo sul simulatore va fatto leggendo lo script, non il documento dell'editor.

## 11. Vincoli e preferenze dell'utente

- Risposte e testi dell'interfaccia in **italiano**.
- Righe di codice esportato: **≤ 69 caratteri**.
- Il file deve restare **un solo HTML** apribile dal browser, senza server.
- Il testo deve poter essere **grassetto** (font 0) o **normale** (font bitmap).
- Movimento degli oggetti a **0,1 mm** col mouse.
- Prima di consegnare, l'utente vuole **test eseguiti**. Dichiarare sempre cosa non è stato verificato.
- Formati da supportare: 6×2,5, 6×2, 6×1,5, 21×8,4 cm.
