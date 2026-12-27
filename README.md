# JacopsPT — Over 40 Fitness

Suite completa per personal trainer: dashboard, schede di allenamento, diario, analisi volume, piano alimentare, gestione clienti, scheda atleta e questionari.

## L'app: `JacopsPT.html`

Un unico file autonomo: **si apre con doppio click nel browser** (Chrome, Edge, Safari, Firefox), senza installazioni né server. Sezioni:

- **🏠 Dashboard** — scadenze dei programmi, compleanni, clienti attivi a colpo d'occhio
- **📭 Non mandano i carichi** — in Dashboard, i clienti attivi da cui non arriva un codice JPT-CAR da 5/7/10/14 giorni (soglia a scelta): 💬 *Sollecita* apre WhatsApp col messaggio già scritto, ✓ *Ricevuti* li segna a mano se sono arrivati su carta. Ogni import nel Diario viene registrato sull'atleta, e la card in Clienti mostra «carichi: N gg fa»
- **📋 Check-in settimanale** — nella scheda Atleta, in cima: peso, vita, fianchi, braccio, coscia, sonno/energia/piano rispettato (1-5 in un tocco), note e foto. Invio salva; il peso diventa il «peso attuale». *💬 Chiedi su WhatsApp* manda al cliente le domande già pronte; *📋 Incolla risposta* legge la sua risposta («Peso: 82,4», «Sonno (1-5): 4»…) e compila i campi da sola. Grafici di peso, circonferenze e benessere, storico con ✎ modifica. In Dashboard la card **Check-in settimanale** mette in rosso chi peggiora (sonno o energia ≤2 o in calo di 2 punti, peso contro l'obiettivo del piano alimentare, vita +1,5 cm) e in arancio chi non lo manda da 7/10/14 giorni. Dati in `cliente.checkin` (una riga a settimana, campo `fonte` per quelli che arriveranno dal cliente), foto in IndexedDB come i check fotografici
- **⚡ Costruttore Split** — composizione rapida della suddivisione settimanale
- **📄 Schede** — programmazione per settimana, serie con tipo (Fisso, Range, Max Rep, EMOM, Tempo, Test), TUT, recuperi, RPE, % 1RM, supersets, link YouTube, cardio
- **📓 Diario** — registrazione di kg/ripetizioni/RPE effettivi con confronto sul pianificato
- **📊 Volume** — grafici, **volume per gruppo muscolare** sul programma, **Rilevatore intervalli** (Legge del Sette) e **📈 Storico 1RM dal Diario**: massimale stimato settimana per settimana dal miglior set segnato, senza inserire nulla a mano
- **🧭 Assistente progressione Over 40** — nel Diario (e in Schede). Sotto ogni esercizio, settimana per settimana, la riga **Com’è andata**: 🔥 RPE alto · 🩹 Dolore (con scala 1-10) · 🏋 Carico troppo alto · 😴 Recupero non ottimale, più una nota libera (anche «dolore spalla 8» viene capita). L’RPE è la **media delle serie** dell’esercizio: se supera di 1 punto o più l’RPE previsto conta da solo come «RPE alto» (e il Diario mostra «RPE medio» accanto a ogni esercizio). Sotto c’è anche **📝 Sensazioni e tips**: note tecniche che non toccano la progressione e si riportano (↪ W1 …) nelle settimane dopo, anche nella scheda del cliente («📝 Tip W1: …»). L’assistente parte dalla progressione scritta dal coach e: senza segnalazioni la **segue**; con RPE alto, dolore o recupero scarso **ripete la settimana** e la progressione slitta di una; con carico troppo alto ripete con **−10/15/20%** (scelto dal coach) e riparte da lì; con dolore sopra 7/10 propone di **saltare l’esercizio** la settimana dopo (o ripetere, a scelta). Senza segnalazioni guarda anche i numeri (rep mancate, RPE, recupero dal check-in) ma solo come suggerimento non spuntato. Fastidi articolari fissi dell’atleta (lieve = più leggero e lento, forte = esercizio alternativo). Niente cambia finché il coach non preme Applica, con ↩ Ripristina; 💬 copia il messaggio per il cliente. Regole interne: gratis e offline. Test: `strumenti/prova-assistente.mjs`
- **⚡ Genera settimane** — compili solo W1 e scegli la regola: +kg (o +% 1RM) a settimana, +rep, +RPE, scarico ogni N settimane (−% carico, −serie). Per un esercizio (⚡ nella sua intestazione) o per tutta la scheda; anteprima prima di confermare, ↩ Ripristina dopo. La regola resta ricordata e le settimane di scarico sono segnate con ↓
- **📊 Volume per gruppo nelle Schede** — tracker in presa diretta mentre componi: somma tutte le sedute (o solo quella aperta), segue i tasti *Vista*, gli **EMOM valgono i loro minuti** (EMOM 5′ × 3 rep = 5 serie); si apre e chiude e la scelta viene ricordata
- **🍎 Alimentazione** — fabbisogno energetico (BMR/TDEE), macro target, integratori e piano settimanale
- **⚡ Piano rapido a template** — senza AI e anche offline: in un tocco una giornata tipo sui macro del cliente (giorni ON/OFF, integratori conteggiati, regime e intolleranze rispettati). Ogni alimento ha il menu ⇄ con le sostituzioni a quantità equivalenti: scelta una, la settimana si ricalcola. «💾 Salva come template» memorizza obiettivo, macro, n° pasti e alimenti scelti; applicato a un altro cliente le quantità si ricalcolano sul suo peso
- **🗂 Clienti / 👤 Atleta** — anagrafica, quadro clinico, plicometria, circonferenze, **massimali** (test diretto o stima Brzycki), somatotipo, check fotografici, stampe brandizzate
- **🧠 Test** — questionari di valutazione con sintesi
- **📁 Salvate / 📋 Progressioni / 📝 Esercizi** — archivio dei programmi, progressioni, database esercizi
- **📷 Progressione da foto o testo** — in Progressioni: `📋 Copia le istruzioni` prepara il testo da dare a Claude insieme alla foto; la risposta (o una stringa scritta a mano, o una tabella incollata da Excel) diventa una progressione con anteprima in diretta. Capisce %, kg, RM, RPE, RIR, range, serie al massimo, EMOM, tempo, TUT, recuperi, «come W1 +2,5kg», più esercizi, tabelle senza settimane (ripetute per le settimane scelte), serie da 3 a 4, massimo in un tempo e «4 x N» con N calcolata dal test. Quello che non capisce è segnalato in arancione, mai inventato. Regole interne (`fpLeggi`), gratis e offline. C'è anche nella vista da telefono (📷 Progressioni nell'elenco clienti): quello che si salva lì arriva sul computer con la sincronizzazione. Test: `strumenti/prova-progressioni-foto.mjs`
- **Invio dal cliente in un tocco** — a fine settimana il cliente vede un solo pulsante **📲 Manda al coach**: se nel Diario hai messo il tuo numero WhatsApp, il tocco apre direttamente la tua chat col codice già scritto. Copia codice, scarica file e «manda tutte le settimane» restano sotto «Altri modi»
- **Carichi dal cliente** — nel Diario, `📋 Incolla i carichi` legge il codice `JPT-CAR` dagli appunti e lo importa con un gesto solo. I carichi vengono riagganciati all'esercizio, non all'identificativo della scheda: funzionano anche se il programma è stato archiviato, ricaricato o duplicato, e se il programma giusto non è aperto l'app lo riconosce e propone di caricarlo. Nessuna domanda quando il Diario è vuoto; chiede solo se trova valori diversi dai tuoi
- **🌐 App per il cliente online** — `🌐 Link cliente` nella scheda pubblica la scheda su un link personale (`/c/<codice>`): il cliente la apre dal telefono, segna kg e ripetizioni e i carichi **arrivano da soli** nel riquadro **📲 Carichi arrivati online** della Dashboard (controllo all'avvio e ogni 5 minuti, o `🔄 Controlla ora`); `Metti nel Diario` li importa. Ripremere il pulsante aggiorna la scheda allo stesso link. Su un telefono nuovo il cliente ritrova i suoi carichi. Vedi «Servizio online» sotto per l'attivazione
- **Scheda al cliente** — `📤 Cliente` scarica il file HTML da mandare; `✉️ Mail` e `WhatsApp` aprono il messaggio; `📥 Risposta` reimporta il file dei carichi
- **🌙 Tema chiaro / scuro** — interruttore nell'header, scelta ricordata
- **🌐 Niente traduzione automatica** — l'app si dichiara in italiano e vieta al browser di tradurla: senza, Chrome riscriveva le voci dei menu (*Range* → «Allineare», *Max Rep* → «Reputazione massima»)
- **Date a cifre** — scrivendo 15081980 il campo diventa 15/08/1980, in aggiunta al calendario 📅
- **Scheda nuova dopo l'invio** — mandato il programma, rientrando in Schede la sezione si ripresenta vuota se il programma è già in archivio (con ↩ Ripristina); altrimenti un avviso propone di salvarlo prima
- **Salvataggio automatico** in `localStorage` (`jpt_dc_v1`, con backup `jpt_dc_v1_bak`) più **Export/Import** del backup completo su file

I dati vivono nel browser in cui si usa l'app: fare Export del backup periodicamente.

**Dove stanno i dati.** L'archivio vive su **IndexedDB**, che concede centinaia di MB: i programmi salvati possono crescere senza problemi. In `localStorage` resta solo una copia veloce quando l'archivio è piccolo (sotto i 900 KB), per ripartire senza attese; sopra quella soglia la copia non viene scritta e si legge direttamente da IndexedDB. Se IndexedDB non è disponibile (finestra anonima, browser vecchio) l'app continua a funzionare su `localStorage` come prima. I dati salvati con le versioni precedenti vengono spostati su IndexedDB al primo avvio, senza fare niente. Il file di ⬇ Export resta comunque il backup vero.

**☁️ Backup online.** Pulsante in alto nell'app. Ogni modifica finisce online da sola dopo 1-3 minuti (e subito quando si cambia finestra). I dati sono cifrati nel browser (AES-256-GCM, chiave casuale protetta dalla password del coach con PBKDF2, 600.000 giri): `api/backup.js` e l'archivio vedono solo testo cifrato, date, conteggi e pesi. Da un computer nuovo bastano indirizzo del sito e password. Regole di sicurezza: un'app vuota non carica mai; ogni backup dichiara da quale versione parte, quindi un computer rimasto indietro si ferma e chiede invece di coprire; se spariscono clienti o programmi la versione precedente è protetta 90 giorni; si caricano i dati scritti su IndexedDB, non quelli in memoria di una finestra vecchia. Versioni tenute: ultime 10, una al giorno per 14 giorni, una a settimana per 12 settimane. Foto fino a 3 MB l'una e 150 MB in tutto, video esclusi. Per spostare i backup in un altro archivio (es. in Europa) basta collegarlo a Vercel con prefisso `BACKUP` (`BACKUP_KV_REST_API_URL`/`BACKUP_KV_REST_API_TOKEN`). Prova: `node strumenti/prova-backup-online.mjs`.

## Struttura del repository

- `JacopsPT.html` — l'app completa pronta all'uso (bundle autonomo)
- `app-src/template.html` — il sorgente estratto dal bundle: **le modifiche si fanno qui**, poi si reinietta con `node strumenti/rebundle.mjs`
- `strumenti/rebundle.mjs` — reinietta il template nel bundle (codifica JSON con `</` scritto `</`) e verifica il round-trip
- `strumenti/prova-app.mjs` — controllo di base: apre l'app, visita tutte le sezioni, segnala errori JS
- `strumenti/prova-rapido.mjs` — prova del piano rapido a template (crea, sostituisci, template, stampa, ricarica)
- `strumenti/prova-clienti.mjs` — 12 controlli sulla card «Non mandano i carichi» (soglia, sollecito, segna ricevuti, import JPT-CAR)
- `strumenti/prova-dati-vecchi.mjs` — apre i dati di una versione vecchia (stesso browser e backup esportato) nella nuova e controlla che ci siano tutti
- `strumenti/prova-checkin.mjs` — 27 controlli sul check-in settimanale (card Dashboard, inserimento con Invio, incolla risposta, modifica, foto, backup senza check-in)
- `strumenti/prova-bug-25dic.mjs` — 34 controlli sui difetti corretti il 25 dic (archivio illeggibile, diario che resta con il programma, lista della spesa, esclusioni, stampe, backup). Con `APP=/percorso/vecchia.html` si prova su un’altra versione
- `strumenti/prova-funzioni.mjs` — 42 controlli sulle funzioni aggiunte (traduzione, date, tema, tracker volume, storico 1RM, scheda nuova dopo l'invio)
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

## Servizio online (app per il cliente)

Le funzioni in `api/` girano su Vercel (nessuna dipendenza) e salvano su **Upstash Redis** (piano gratuito):

- `POST /api/pubblica` — il coach pubblica la pagina di un cliente (chiave del coach: la prima usata diventa quella valida; è salvata nell'app e nel backup)
- `GET /c/<codice>` → `api/pagina.js` — la pagina del cliente
- `GET|POST /api/carichi` — il telefono salva/riprende i carichi
- `POST /api/ricevi` — il coach ritira i carichi di tutti i clienti
- `GET /api/stato` — controllo che l'archivio sia collegato

Attivazione (una volta): Vercel → progetto *training-app* → **Storage** → collega **Upstash for Redis** (Free) al progetto → **Redeploy**. Le variabili `KV_REST_API_URL`/`KV_REST_API_TOKEN` (o `UPSTASH_REDIS_REST_*`) arrivano da sole. Nell'app, al primo `🌐 Link cliente`, incolla l'indirizzo di produzione del sito.

Prova in locale senza account: `node strumenti/prova-online.mjs` (archivio finto in memoria, `strumenti/server-prova.mjs`).
