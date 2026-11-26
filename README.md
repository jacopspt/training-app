# JacopsPT — Over 40 Fitness

Suite completa per personal trainer: dashboard, schede di allenamento, diario, analisi volume, piano alimentare, gestione clienti, scheda atleta e questionari.

## L'app: `JacopsPT.html`

Un unico file autonomo: **si apre con doppio click nel browser** (Chrome, Edge, Safari, Firefox), senza installazioni né server. Sezioni:

- **🏠 Dashboard** — scadenze dei programmi, compleanni, clienti attivi a colpo d'occhio
- **⚡ Costruttore Split** — composizione rapida della suddivisione settimanale
- **📄 Schede** — programmazione per settimana, serie con tipo (Fisso, Range, Max Rep, EMOM, Tempo, Test), TUT, recuperi, RPE, % 1RM, supersets, link YouTube, cardio
- **📓 Diario** — registrazione di kg/ripetizioni/RPE effettivi con confronto sul pianificato
- **📊 Volume** — grafici e **volume per gruppo muscolare** sul programma
- **🍎 Alimentazione** — fabbisogno energetico (BMR/TDEE), macro target, integratori e piano settimanale
- **🗂 Clienti / 👤 Atleta** — anagrafica, quadro clinico, plicometria, circonferenze, **massimali** (test diretto o stima Brzycki), somatotipo, check fotografici, stampe brandizzate
- **🧠 Test** — questionari di valutazione con sintesi
- **📁 Salvate / 📋 Progressioni / 📝 Esercizi** — archivio dei programmi, progressioni, database esercizi
- **Scheda al cliente** — `📤 Cliente` scarica il file HTML da mandare; `✉️ Mail` e `WhatsApp` aprono il messaggio; `📥 Risposta` reimporta il file dei carichi
- **Salvataggio automatico** in `localStorage` (`jpt_dc_v1`, con backup `jpt_dc_v1_bak`) più **Export/Import** del backup completo su file

I dati vivono nel browser in cui si usa l'app: fare Export del backup periodicamente.

## Struttura del repository

- `JacopsPT.html` — l'app completa pronta all'uso (bundle autonomo)
- `app-src/template.html` — il sorgente estratto dal bundle: **le modifiche si fanno qui**, poi si reinietta con `node strumenti/rebundle.mjs`
- `strumenti/rebundle.mjs` — reinietta il template nel bundle (codifica JSON con `</` scritto `</`) e verifica il round-trip
- `strumenti/prova-app.mjs` — controllo di base: apre l'app, visita tutte le sezioni, segnala errori JS
- `pacchetto/` — materiale per l'installazione sul computer (LEGGIMI, script che creano l'icona sul Desktop per Windows e Mac, icone). Per ricostruire lo zip: copiare `JacopsPT.html` in `pacchetto/app/`
- `test-stress.html` — versione autonoma del questionario stress, usabile a parte
- `legacy/` — la primissima bozza (progetto Vite/React), superata

## Lavorare sull'app

```bash
# 1. modificare app-src/template.html
# 2. reiniettare nel bundle
node strumenti/rebundle.mjs
# 3. controllare che tutto risponda
node strumenti/prova-app.mjs
```

Nota sul formato: il template è compilato (`sc-camel-on-click`, `sc-for`, `sc-if`, `sc-raw-select/table/...`). Questi marcatori vanno scritti a mano rispettando le forme già presenti: non esiste un passo di compilazione da sorgente più alto.
