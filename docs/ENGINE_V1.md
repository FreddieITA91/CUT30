# CUT30 Engine v1 — automazione privata

## Architettura
- **Web app CUT30**: ingresso dati manuale e lettura, OAuth Google esistente.
- **Google Sheets privato**: fonte unica dei dati; dati personali mai pubblicati nel repository GitHub pubblico.
- **Motore JS**: statistiche deterministiche, controlli qualità, workout canonici, andamento PRE, bozze schede.
- **GitHub Actions**: test continui e report giornaliero su un nuovo tab privato AnalisiAuto.
- **ChatGPT**: consulta lo stesso Google Sheet tramite connettore per intervenire da PT e supporto nutrizionale, senza ricomputare manualmente i totali.

## Stato
- Motore, test, cron e writer Google Sheets implementati nel ramo di lavoro.
- Il codice della PWA include pannelli per Carichi/Valutazioni, calcolatore ricette e salvataggio puntuale delle serie dopo accesso OAuth.
- La sincronizzazione dell'app ora usa aggiornamenti per riga/ID con verifica; non riscrive intere tabelle.
- Il **report programmato** non è operativo fino a configurazione delle credenziali di GitHub Actions e collaudo sul foglio reale.

## Configurazione sicura una tantum
1. In Google Cloud abilitare la Google Sheets API e creare un service account con chiave JSON.
2. Condividere **solo** il Google Sheet privato CUT30 con l'e-mail del service account come Editor.
3. In GitHub -> repository CUT30 -> Settings -> Secrets and variables -> Actions, creare:
   - CUT30_GOOGLE_SERVICE_ACCOUNT_JSON: testo integrale della chiave JSON.
   - CUT30_SPREADSHEET_ID: ID del foglio privato.
4. Non incollare credenziali in chat, codice pubblico, commit o screenshot.
5. Dopo il merge, eseguire manualmente Actions -> CUT30 Engine — Test & Daily Analytics -> Run workflow.
6. Verificare che il nuovo tab AnalisiAuto contenga la data e le metriche calcolate senza anomalie.

Il cron è alle 07:20 UTC (08:20 a Roma in inverno, 09:20 in estate); l'esecuzione può slittare. Non equivale a una registrazione in tempo reale. La registrazione diretta resta sull'app con OAuth.

## Invarianti e sicurezza
- Se mancano i secrets, il report automatico segnala DISABLED e **non legge o scrive dati**.
- Dati grezzi e credenziali non vengono salvati nel repository né stampati nei log.
- AnalisiAuto si aggiorna per data senza duplicare la stessa giornata.
- Record di allenamento privi di metriche reali sono ignorati; in_corso non conta come completato.
- Calorie stimate dal tracker non sono deficit energetico.
- Per la tendenza del peso si considerano soltanto misure PRE comparabili: almeno tre su almeno sette giorni.
- Per i carichi serve identificare la palestra/macchina: nessuna progressione fittizia.
- Le calorie di cibi da foto richiedono conferma o stima etichettata; non vengono inventate.
- Le bozze allenamento non sono mai inserite fra le sessioni eseguite.

## Roadmap prioritaria
1. **Attivato nel codice:** viste per Carichi e Valutazioni, ricette e aggiornamento mirato.
2. **Da attivare:** credenziali del report giornaliero, collaudo finale su AnalisiAuto.
3. **Da sviluppare:** registrazione segmentata della frequenza cardiaca (sala pesi/cardio), disponibilità palestra e attrezzi, RIR/RPE e media FC obiettivo.
4. **Da sviluppare:** generazione schede complete con progressioni comparabili per macchina e fotografie dimostrative; attualmente solo bozza automatica.
5. **Da sviluppare:** catalogo alimentare verificato per compilare ingredienti automaticamente, input etichetta/scansione, edit ricette registrate e audit.
6. **Da sviluppare:** notifiche, report 7/14/30 giorni, sincronizzazione offline più robusta e gestione conflitti guidata.

Per accesso multiutente e transazioni ad alta frequenza sarà opportuno passare a un database con API e autenticazione dedicate, mantenendo GitHub Actions per calcolo periodico, non come database.

## Schede calendarizzate (2.2)
La bozza usa il programma effettivo del calendario PWA; in assenza di override usa il ciclo settimanale dalla data di inizio. Le sedute saltate non producono sostituzioni automatiche. Ogni fase cardio ha durata, FC media indicativa, intervallo, velocità e pendenza modificabili durante l'esecuzione. Le sedute già concluse sono segnalate e non vanno ripetute automaticamente. Le durate sono valori di partenza, non prescrizioni individuali validate; la progressione personalizzata per attrezzo resta da sviluppare. Nessuna bozza scrive dati personali o sessioni svolte.

## Progressione dallo storico (2.3)
Il motore seleziona sedute concluse precedenti dello stesso programma e mostra gli ultimi tre volumi cardio; non cambia il calendario o il target in base a una seduta incompleta. Per i pesi confronta solo esercizio, palestra, attrezzo e unità identificati; le serie non comparabili restano nel diario ma non guidano incrementi. Il riferimento è la serie più pesante dell'ultima data, non necessariamente allenante. Una ripetizione aggiuntiva allo stesso carico è un obiettivo condizionato entro il range della scheda e con almeno 2 RIR, tecnica stabile e recupero adeguato. Nessun aumento automatico in kg, nessun RIR dedotto. I dati non escono dal browser o dal foglio privato; test sintetici.

## Cardio segmentato (2.4)
Il tab privato CardioSegmenti è creato dalla PWA al primo salvataggio autorizzato. Un ID deterministico per data e numero segmento consente correzioni esplicite, verifica dopo scrittura e rilevazione duplicati. Durata obbligatoria; distanza, ritmo nuoto (secondi/100 m), velocità, pendenza, calorie tracker, FC e passi sono facoltativi. La FC media è ponderata solo sui minuti con dato; massima e altri totali parziali sono segnalati. Il dettaglio non viene sommato ad Allenamenti, né sovrascrive automaticamente un totale esistente: l'utente verifica la copertura e aggiorna il totale giornaliero una sola volta. I dati storici non vengono ricostruiti. La verifica cloud riduce ma non elimina le condizioni di gara fra client concorrenti; la PWA richiede accesso Google per scrivere. Test con dati sintetici.

## RIR/RPE e progressione del carico (2.5)
RIR e RPE della singola serie sono facoltativi, con tipo allenante/riscaldamento/non specificata. Per mantenere compatibilità con Carichi, i tre campi sono salvati in un suffisso JSON versionato di origine, senza modificare lo schema. Il motore ignora riscaldamento e non ricostruisce RIR/RPE storico. Propone un incremento minimo disponibile soltanto se tutte le serie allenanti previste sono allo stesso carico, al limite alto del range e con RIR dichiarato ≥2; non inventa un incremento in kg. Sforzo elevato blocca la progressione. RPE è autovalutato, non misurato. Le proposte restano condizionate a recupero e tecnica. Test sintetici; collaudo OAuth reale distinto.

## Apprendimento adattivo (2.6)
Review deterministica delle ultime tre sedute concluse dello stesso programma: volume rispetto al riferimento corrente, FC cardio esclusivamente dai segmenti con copertura completa, valutazioni univoche, evidenza di sforzo elevato per singolo attrezzo. Due osservazioni sotto volume o sopra FC indicativa producono indicazioni mirate, senza cambiare automaticamente calendario, minuti, FC o carichi. Mancando uno storico immutabile delle schede assegnate, il confronto non è una certificazione retrospettiva: la registrazione prospettica di obiettivi ed esiti è il prossimo modulo. Le regole operano nel browser sui dati privati; nessun dato personale nel repository. Cinque test sintetici.

## Schede complete e conferma prospettica (2.7)
La PWA compone esercizi, serie, ripetizioni, recuperi, riferimenti per attrezzo, fasi cardio/FC, core e indicazioni di apprendimento. Con la conferma esplicita registra una sola scheda per data nel tab privato SchedeConfermate, con timestamp UTC e versione. Verifica prima l'assenza di prestazioni già registrate sia in locale sia nel cloud; vieta date passate, non sovrascrive le schede già confermate e controlla il salvataggio. Il riferimento originale viene visualizzato anche se la bozza cambia. Non è una firma crittografica o una garanzia che la seduta non sia iniziata senza registrazione; Sheets non offre transazioni fra client concorrenti. Nessuna creazione di sessioni completate. Test sintetici; collaudo OAuth reale ancora distinto. Il confronto obiettivo/consuntivo sarà il prossimo modulo.

## Audit prestazioni (2.8)
Confronta solo schede prospettiche archiviate e consuntivi conclusi univoci, con cronologia verificabile. Distingue volume, checklist, FC cardio con copertura completa e prestazione su stesso attrezzo a RIR comparabile. Nuove schede conservano RIR/RPE del riferimento; le precedenti non vengono alterate. Voto proposto 2–4: 3 mantenimento, 2 scostamento sostanziale documentato, 4 aderenza completa e progresso comparabile; 1 e 5 riservati a verifica longitudinale ulteriore. Nessun voto senza evidenze. La PWA mostra la proposta, rilegge il cloud e archivia su conferma in AuditPrestazioni; non modifica Valutazioni manuali né sovrascrive un audit differente. I dati restano privati; collaudo sintetico, OAuth e concorrenza reali ancora da verificare. Non è certificazione fisiologica o crittografica.

## Orchestratore giornaliero (2.9)
Il workflow esistente (07:20 UTC) coordina report 14 giorni, audit proposti per sedute concluse, storico e scheda completa per oggi o domani se oggi concluso. Usa la data Europe/Rome, il calendario privato, gli obiettivi già confermati e i segmenti se presenti. Il catalogo server è verificato da test di parità con la PWA. Aggiorna esclusivamente AnalisiAuto e CicloAuto, una riga per data, con controllo schema, duplicati e rilettura; non conferma piani, non altera Valutazioni o registrazioni. Audit automatici sono proposte nel JSON derivato, non audit confermati. Le due scritture sono distinte (non transazionali). Se mancano credenziali il job resta disabilitato; test sintetici, collaudo privato reale e OAuth PWA da eseguire. Nessun dato grezzo o credenziale nei log/Git.

## Chiusura integrazione (3.0)
Intervalli di lettura PWA allineati alle larghezze degli schemi, senza limiti fissi di righe. Scritture puntuali con controllo ID univoco. Il publisher espone un ingresso testabile con trasporto simulato: verifica creazione output, riesecuzione idempotente, rifiuto schema errato e rilevazione corruzione; non usa dati personali nei test. Il job privato può scrivere solo da main. Il collaudo simulato non sostituisce OAuth reale o l'attivazione del service account. Le due tabelle di output restano scritture distinte. La creazione dei tab privati avviene al primo uso; non è necessario popolare dati fittizi nel diario.

## Attivazione keyless (3.0.1)
Sostituisce la configurazione JSON descritta nelle sezioni precedenti. Creare un service account dedicato a CUT30, senza chiavi, e un pool/provider WIF separato. Limitare il provider a repository ID 1446290541, owner ID 36641810, ref refs/heads/main, workflow .github/workflows/cut30-engine.yml e soli eventi schedule/workflow_dispatch. Assegnare roles/iam.workloadIdentityUser sul solo service account tramite principalSet del repository ID. Condividere il solo foglio CUT30 come Editor con il service account. Nel repository impostare le variables CUT30_WIF_PROVIDER e CUT30_SERVICE_ACCOUNT e il secret CUT30_SPREADSHEET_ID. Nessun accesso a FinAgent e nessuna chiave JSON. Eseguire Run workflow (main), mode check_connection: atteso CUT30_OIDC_READ_OK, nessuna scrittura; poi mode publish: output AnalisiAuto e CicloAuto verificati. Configurazione mancante ora produce errore esplicito, non successo apparente. Schedule usa publish. Test sintetici non equivalgono al collaudo OAuth reale.

## Tracker obiettivi per periodo (3.1)
Giorno, settimana calendario (default), mese calendario. Consuntivi solo fino a oggi, distinguendo obiettivi fino a oggi e intero periodo. Schede confermate prioritarie; altrimenti riferimenti attuali, non obiettivi storici certificati. Calorie tracker sommate nel periodo, oggi separato, escluse dal punteggio. Previsione descrittiva calorie e minuti pesi con mediana di almeno due sedute precedenti dello stesso programma, fino a cinque; dati mancanti non inventati. Cardio: piano separato dal target, quote giornaliere proporzionali al piano settimanale (non modificano le prescrizioni). Radar basato su passi, checklist, durata, cardio, costanza. Obiettivi nutrizionali per tipo di giornata; copertura registrazioni esplicita. Nessuna modifica al diario o all'automazione OIDC. Test sintetici; verifica browser reale distinta.

## Adaptive Coaching v1 (3.13)
From 2026-11-30: 9,000 steps/day, 220 cardio min/week, three gym and two dedicated 55-min cardio sessions, two recovery days. The remaining cardio is distributed over gym days. Historical pre-policy dates use legacy settings. Confirmed daily plans remain authoritative. Prospective changes are separate Config keys coach_week_v1_YYYY-MM-DD, Monday effective dates, never overwritten via the app. A proposal requires three completed comparable weeks at current targets, full daily step records, documented recovery (15/21 including 5/7 recent), and comparable performance. One increment per review (+500 steps/day or +10 cardio minutes), ceilings 12,000/300; no automatic HR/intensity increase. Missing data means hold; fatigue or repeated decline means recovery guidance. Check-ins stored as private Config keys coach_check_v1_YYYY-MM-DD; no new Sheets schema. Profile describes comparable change, weight/waist, recovery and optional standardized tests in native units, no arbitrary fitness score. User confirms future target in app; daily analytics use the same policy. Calendar overrides/confirmed plans can create a visible plan-target gap. No past health data is migrated.

## Mappa muscolare esercizio (3.14)
Modulo `engine/muscle-map.mjs`, solo presentazione: nessun dato scritto su Sheets. Sagoma retro/fronte in SVG inline (nessuna immagine esterna) con 16 regioni; ogni esercizio del catalogo ha muscoli primari (rosso) e secondari (rosa), gli altri restano neutri. Esercizi non mappati ricadono sul gruppo muscolare del catalogo; cardio e camminata non mostrano mappa. Versione grande nella guida tecnica (pulsante i), versione compatta (`{compact:true}`) nella scheda esercizio espansa. Il modulo è caricato a parte: se non disponibile la guida e la scheda funzionano senza mappa. Test: `tests/muscle-map.test.mjs`.

## Andamento esercizio: serie senza carico (3.14.1)
`exerciseTrend` non scarta più a monte le serie con ripetizioni ma senza kg: restano nel proprio slot, la seduta risulta incompleta e il volume non viene mostrato (prima un volume parziale appariva completo). Sedute senza alcun carico misurato restano escluse dal grafico. Lo storico include altri programmi come sedute distinte (stessa data, programma diverso = punti separati), coerente con 2.3/3.13.

## Layout scheda esercizio espansa (3.15)
Ordine: riga visiva (mappa muscolare compatta a sinistra, grafico storico ridimensionato a destra; per esercizi a tempo solo la mappa), riquadri Prossima serie e Fatica/Recupero (due colonne compatte anche su mobile), indicatore serie, modulo di registrazione serie e spunta manuale, poi confronto Ultima seduta / Questa seduta e test storici. Il modulo di inserimento sta quindi subito sopra l'elenco dello storico e delle serie registrate. Solo HTML/CSS: logica di salvataggio, validazione e dati invariati.

## Riquadro mappa + grafico compatto (3.15.2)
Mappa muscolare e grafico storico accorpati in un unico riquadro (~84 px su mobile, circa il 40% del precedente). Grafico ridotto (viewBox 340×64, sole righe 0 e massimo), volume, carico max, ripetizioni e serie su due righe sopra le barre. Rimossi la nota esplicativa sotto il grafico e l'elenco testuale dei test: la spiegazione resta nel tooltip del riquadro e di ogni barra (T = test storico, tratteggio = indicativo, grigio = non aggregabile). Legenda nomi muscoli visibile nella guida e per esercizi a tempo; nel riquadro compatto restano colori e tooltip.

## Riquadri solo se calcolabili (3.15.3)
Nella scheda espansa "Prossima serie" compare solo se esiste un riferimento calcolato (`workoutInsights().advice`), "Fatica / Recupero" solo se la fatica è valutabile (RIR/RPE o andamento disponibili), "Record" solo se esiste un record. Se nessuno è calcolabile la sezione non viene mostrata; un solo riquadro occupa l'intera larghezza. Riquadro mappa + grafico portato a ~102 px su mobile (+20%): sagoma 64 px, grafico viewBox 340×90.

## Obiettivo di carico giornaliero (3.16)
`sessionTarget(ex, oggi, storico, data)` in `engine/workout-log.mjs`, sola lettura. Usa le sole serie allenanti valide dello stesso esercizio/variante, unità, palestra e attrezzo identificato (stessa identità dei consigli 3.9), raggruppate per seduta; il range ripetizioni viene dalla dose del catalogo. Doppia progressione:
- **Aumenta carico** se l'ultima seduta ha tutte le serie previste al carico massimo, tutte al limite alto del range, senza serie a cedimento e con margine RIR ≥2 / RPE ≤8; se RIR/RPE non sono registrati servono due sedute consecutive al limite alto. Incremento minimo per unità: kg per mano 1 kg (<10 kg) o 2 kg; kg macchina 2,5 (<50) o 5; kg totale 2,5 (<40) o 5. Ripetizioni stimate con e1RM (Epley) dell'ultima seduta, nel range.
- **+1 ripetizione** per serie allo stesso carico, fino al limite alto.
- **Consolida** (stesse ripetizioni) se l'ultima seduta ha serie a cedimento ma nel range.
- **Riduci carico** (~−5% arrotondato allo step, ripetizioni al limite basso) se metà delle serie è sotto il range o c'è cedimento sotto il range.
Uscita: serie con kg × ripetizioni, totale giornaliero (Σ kg × reps nell'unità registrata, per mano per i manubri), variazione % rispetto all'ultima seduta, criteri di prontezza (✓/✗), avanzamento di oggi e prossima serie. Nella scheda espansa sostituisce "Prossima serie" (che resta solo come ripiego senza obiettivo); il pulsante "Usa Sn" compila serie, kg e ripetizioni. Nessun obiettivo senza attrezzo identificato, senza range ripetizioni (esercizi a tempo) o senza storico. Test: `tests/session-target.test.mjs` e `tests/save-series-bridge.test.mjs`.
