# Designer Etichette ZPL/DPL

Web app in un solo file (`index.html`) per disegnare etichette e generare codice ZPL (Zebra 200/300 dpi) e DPL (Datamax/Citizen). Include un simulatore di stampa che interpreta il codice in modo indipendente dall'editor.

**Prima di qualsiasi modifica leggi `HANDOFF.md`**: stato, architettura, test e rischi noti.

## Regole
- Rispondi e scrivi i testi dell'interfaccia in **italiano**.
- `index.html` è l'unica fonte: HTML, CSS, JS e font sono inline. Non esiste più un build né una cartella `src/`.
- Il codice esportato deve avere **al massimo 69 caratteri per riga** (limite del gestionale AS/400 dell'utente).
- Il file resta apribile dal browser senza server.
- Il codice generato finisce su etichette fisiche di produzione: non cambiare ciò che viene stampato senza dirlo all'utente, e non dichiarare "verificato" ciò che non hai eseguito.
- Il simulatore deve leggere lo script, non fidarsi del documento dell'editor.
- Non pubblicare dati d'esempio o codici articolo dell'azienda in repository aperti.

## Prove
Usa Playwright con Chrome per provare l'app dopo ogni modifica (i test originali non sono più disponibili: vedi sezione 8 di `HANDOFF.md`).
