# Revisione di `index.html` (sezione 10 dell'handoff)

22 dicembre 2026.

**Aggiornamento: A1, A2, A3, A5, A6, A7, B1, B2, B3 e C4 sono corretti in `index.html`.** Le tabelle descrivono lo stato prima della correzione; tutto il resto è ancora aperto.

- **A1/C4:** ogni Code 128 DPL ora inizia con `B` (o `C` se «Compatta le cifre» è attivo e i dati sono un numero pari di sole cifre). Import e simulatore applicano la stessa regola. Avviso se i dati contengono `&`. **La regola viene da estratti del manuale: prima della produzione va letto con uno scanner un codice stampato sulla Citizen.**
- **A2:** `>` viene scritto `>0`. I codici di subset (`>;`, `>5`…) importati da script esistenti restano intatti; nell'editor c'è una casella per scriverli a mano. Con «Compatta le cifre» il `>` resta com'è, con un avviso.
- **A3:** `^FH^FD…^FS` resta unito. Un dato più lungo di una riga viene ancora spezzato (con avviso), ma su righe piene e mai dentro `^FS`.
- Dopo A1–A3 l'export dei tre esempi è identico, carattere per carattere, a prima.
- **B1, ora conservati:** `^FB` (blocco, righe, allineamento), bianco `W`, `^FR`/`^LRY`, `^A@`, testo sopra le barre, `^FV`, font di `^CF`. Sono anche proprietà modificabili nell'editor. In DPL non esistono o non sono verificati: l'app avvisa.
- **B1, segnalati con avviso «Non conservato»:** `^SN`, EAN-13 e altri codici non gestiti (saltati, non più trasformati in testo), cifre di controllo automatiche, modo UCC/EAN, `^GS`, `^FN`, `^PM`, `^PO`, `^LS`/`^LT`, font non gestiti e altri. L'elenco resta visibile sopra il codice finché non lo si chiude.
- **B2:** `^CI` viene letto dallo script (assente = `^CI0`) e riesportato. `^FH` è decodificato secondo `^CI` (0–13 = tabella 850) e riscritto in esadecimale; il simulatore usa la stessa regola. Con codifiche diverse da UTF-8 l'export avvisa se ci sono accenti scritti in chiaro.
- **B3:** più etichette nello stesso file vengono ancora unite, ma con avviso.
- **Effetto sugli esempi:** Zebra 300 esporta `^FB460,1,0,R,0` e `^CI0` (prima posizioni fisse e `^CI28`); Zebra 200 cambia solo in `^CI0`; Datamax è identico. Punti diversi dall'originale secondo zebrash: Zebra 300 da 2.441 a 710, Zebra 200 da 2.146 a 0.
- **A5:** in DPL misura e posizione del QR usano sempre la correzione M, quella della stampante. bwip-js è incorporata in versione ridotta (solo QR e DataMatrix, 113 KB, stesse matrici della libreria completa): i codici 2D funzionano senza rete. Avviso se un dato non è codificabile. Il file pesa 0,38 MB.
- **A6:** la larghezza % usa i moltiplicatori del record DPL (100%, 200%, 300%…, 50%, 150%); gli altri valori vanno al più vicino, con avviso. Oltre 72 pt si usa anche il moltiplicatore di altezza. **Che i moltiplicatori valgano per il font 9 viene da estratti del manuale: da confermare in stampa.**
- **A7:** le fasce usano un passo intero sia in punti sia in unità DPL (per esempio 254 punti = 1,25 pollici a 203 dpi): nel simulatore l'immagine a fasce è identica a quella inviata intera.
- Dopo A5–A7 l'export dei tre esempi è identico a prima; sul Datamax compare un avviso per tre testi in origine più stretti (80%).
- **Limiti:** `^FT` può spostare di 1 punto per arrotondamento (esisteva già); un `^FB` su più righe ruotato viene segnalato come da controllare.
I codici (A1, B1…) sono gli stessi usati in `test/revisione.test.js`.

**Come leggere le fonti**
- **Eseguito**: riprodotto con l'app in Chromium.
- **zebrash**: confrontato con zebrash 1.38.0 (renderer ZPL indipendente).
- **Manuale (estratto)**: letto solo in estratti di ricerca dei manuali; i PDF non erano raggiungibili dal container. Va confermato sul manuale Citizen o con una stampa.

## A. Codice generato

| # | Gravità | Difetto | Base |
|---|---|---|---|
| A1 | **Alta** | **DPL, Code 128 che inizia con A, B o C.** In DPL quel primo carattere sceglie il subset e non viene codificato: `ABC123` si leggerebbe `BC123`. `genDPL` scrive i dati nudi. Il manuale consiglia di anteporre sempre `B`. Anche `&` seguito da una lettera è un codice funzione. | Eseguito + manuale (estratto) |
| A2 | **Alta** | **ZPL, Code 128 con `>` nei dati.** `>` introduce un codice di invocazione: `A>5B` diventa un cambio di subset e il codice è sbagliato. Va scritto `>0`. Va corretto insieme all'import, che oggi conserva i codici `>;`, `>:`… come testo. Con «Compatta le cifre» (modo A) la regola è diversa. | Eseguito + zebrash |
| A3 | **Alta** se il gestionale riempie le righe di spazi | **A capo a 69.** `^FS` può finire sulla riga dopo i dati (Code 128 non ruotato vicino all'origine: 39–41 caratteri; la soglia cambia con coordinate e opzioni). Gli spazi di riempimento entrano allora **nel codice a barre**. Allo stesso modo `^FH` può restare a fine riga: lo spazio diventa il carattere di escape e si stampa `_5E`. Serve tenere uniti `^FH^FD…^FS`. | Eseguito |
| A4 | **Alta, da confermare** | **DPL, dimensione del QR (`W1d`).** Il manuale Datamax descrive i moltiplicatori in 1/100 di pollice (o 1/10 mm), mentre l'app scrive **punti**. A 203 dpi in pollici un modulo «4» sarebbe 1,02 mm invece di 0,5: QR grande il doppio. Per il DataMatrix (`W1c`) non ho trovato l'unità. | Manuale (estratto) |
| A5 | Media | **DPL, posizione di QR/DataMatrix.** Il record è ancorato in basso, quindi serve l'altezza vera. Se la libreria bwip-js non si carica (senza rete) si usa una stima; se si sceglie correzione L/Q/H si usa quella misura, ma la stampante usa M. Nell'esempio provato: 2 mm di spostamento. Senza rete non c'è nessun avviso. | Eseguito |
| A6 | Media | **DPL, larghezza carattere (%) ignorata.** L'editor mostra il testo allargato, il record resta `911A…`; nessun avviso. Anche l'altezza oltre 72 pt viene tagliata senza avviso. | Eseguito |
| A7 | Media | **DPL, loghi larghi a fasce.** Le fasce da 240 punti cadono su multipli esatti solo a 300 dpi/pollici e 203 dpi/mm. Con **203 dpi/pollici (predefinito)** e 300 dpi/mm restano righe bianche verticali: fino a 2 punti vuoti in totale per riga, in 21 posizioni su 30 e 27 su 30. | Eseguito |
| A8 | Bassa | `^BY` può superare 10 punti (massimo ZPL) senza avviso. QR con Y < 10 punti: l'origine è bloccata a 0 e il codice scende. Oggetti fuori etichetta: nessun avviso in export. | Eseguito |
| A9 | Da confermare | **DPL, corpi del font 9.** Per `Ann` il manuale elenca 4, 5, 6, 8, 10, 12, 14, 18, 24, 30, 36, 48, 72 pt; l'app scrive qualsiasi intero (`A11`, `A13`, `A15`…). L'import dell'esempio Datamax genera proprio `A13` e `A15`. | Manuale (estratto) |

**Senza errori trovati:** `^A`, `^FO/^FT`, `^B3`, `^B2`, `^BX`, `^GB/^GC/^GE`, `^PQ`, ordine `~DG` → etichetta → `^ID`. I record DPL di riquadri e linee hanno la stessa struttura dell'esempio dell'utente.

## B. Importazione

| # | Gravità | Difetto |
|---|---|---|
| B1 | **Alta** | **Perdite senza avviso.** `^GB…,W` (bianco) diventa **nero**; `^FR` sparisce; `^FB` su più righe diventa una riga sola; `^A@` diventa font 0 con altezza sbagliata; il testo sopra le barre passa sotto; EAN-13 e altri codici non gestiti diventano **testo**; `^SN` sparisce. |
| B1 | **Alta** | **`^FB` allineato a destra** (usato nell'esempio Zebra 300) diventa una posizione fissa calcolata sul valore presente. Se il gestionale sostituisce il testo con uno di lunghezza diversa, l'allineamento si perde. |
| B2 | Media | `^CI0` diventa `^CI28`: se il gestionale invia `°`, `à`, `ü` in un byte solo, quei caratteri cambiano. `^FH` con UTF-8 (`_C3_A0`) produce caratteri errati. |
| B3 | Media | Uno script con più blocchi `^XA…^XZ` stampabili viene fuso in una sola etichetta. |
| B4 | Media | La **misura** non sopravvive al giro export → import: manca `^LL` (e il DPL non la dichiara). Una 60×25 con contenuto in alto torna 60×15; l'esempio Zebra 300 si apre come 63×28. In DPL la misura sbagliata si vede soprattutto in Y. |

## C. Simulatore

| # | Difetto |
|---|---|
| C1 | `^FH` «cola» sul campo successivo se dista meno di 40 caratteri: `X_41` viene letto `XA`. |
| C2 | Comandi ignorati **senza dirlo**: `^SN`, `^FV`, `^GS`, `^PMY`, `^LS`, cifra di controllo di `^B3`, `D22` in DPL. Il messaggio «Script letto senza avvisi» in questi casi è falso. |
| C3 | Il QR scende di 10 punti fissi. Secondo zebrash scende dell'**altezza impostata in `^BY`** (10 è il valore predefinito). L'export non ne risente, salvo un `^BY` nell'intestazione personalizzata. Anche l'import usa 10 fissi. |
| C4 | In DPL non applica A1 (il subset) e interpreta i codici `>` di ZPL: **conferma quindi come giusti i barcode sbagliati di A1**. Stesso limite per A4. |
| C5 | Larghezze del font 0 prese da un altro carattere: sull'esempio Zebra 300 mostra uno scarto fra originale ed export (circa 10.900 punti) che per zebrash è molto più piccolo (2.441 punti, bordi destri entro 2 punti). Non usarlo per giudicare allineamenti fini del testo proporzionale. |

**Rischio 3 (cerchio `^GC`): chiarito in parte.** zebrash centra il tratto sul raggio, quindi sporge di metà spessore. È una sua semplificazione e non una prova contro il simulatore, che segue la specifica. Labelary non era raggiungibile.

## D. Test

`test/revisione.test.js`: 80 prove, **71 passano**, 9 sono difetti aperti marcati `todo` (falliscono senza bloccare la suite).

```
cd test && npm install && npm test
```

Serve Playwright con Chromium. Coperti: import → export → import per i tre esempi e per 60×25, 60×20, 60×15, 210×84 su tre stampanti e quattro rotazioni (codice e bitmap identici, a misura fissata); a capo su 199 lunghezze; grafica riempita a 69.

- **Zebra 200 originale contro export:** identico nel simulatore; con zebrash 2.146 punti diversi su circa 127.000.
- **Datamax originale contro export:** cambia. I font bitmap 7 e 8 diventano font 9; l'app avvisa.
- **Limite:** un giro completo riuscito prova che editor e import sono coerenti fra loro, non che la stampante legga il codice: A1, prima della correzione, lo superava.

## E. Struttura e interfaccia

- **bwip-js:** fatto, in versione ridotta (sorgente e comando in `test/bwip-ridotto.mjs`).
- **Moduli e `build.js`:** utile, ma dopo le correzioni A e B e con questi test come rete.
- **Tastiera:** dopo «Simula stampa» il focus si perde (torna al `body`), e «← Editor» lascia il focus su un bottone nascosto. Gli oggetti non si selezionano da tastiera. `Backspace` con il focus su un bottone qualsiasi **elimina** l'oggetto selezionato. L'area del codice non ha etichetta accessibile.
- **Documenti:** `CLAUDE_labelEditor.md` non viene letto in automatico (serve il nome `CLAUDE.md`) e rimanda a `HANDOFF.md`, che qui si chiama `HANDOFF_labelEditor.md`.

## F. Ordine consigliato

1. ~~A1, A2, A3 e C4~~ (fatto); resta C1 nel simulatore.
2. Una stampa di prova sulla Citizen: Code 128 `ABC123`, QR modulo 4, testo a 11 e 13 pt, testo al 200% di larghezza. Chiude A1, A4, A6 e A9.
3. ~~B1 e B2~~ (fatto).
4. ~~A5, A6 e A7~~ (fatto). Restano A8, C1, C2, C3 e B4; A4 e A9 dopo la stampa di prova.

## Fonti DPL (consultate solo come estratti di ricerca)

- https://www.ers-online.co.uk/files/products/files/DPL-EN-CR.pdf
- http://www.scaleservice.net/manuals/datamax/MDPL.pdf
- https://www.manualsdir.com/manuals/327484/datamax-oneil-class-series-programmers-manual.html?page=213
- https://cpws.zebra.com/cpws/docs/zpl/code_128.htm (ZPL, codici di invocazione)
