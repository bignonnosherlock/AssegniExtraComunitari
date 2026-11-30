# Prestazioni sociali a cittadini extracomunitari – dati di spesa pubblica

Sito statico (HTML/CSS/JS, nessun backend). Mostra la spesa pubblica italiana per i cittadini extracomunitari (prestazioni INPS, pensioni, sanità, istruzione, accoglienza), il confronto con contributi e IRPEF versati e i valori pro capite rispetto al resto della popolazione. I dati vengono letti lato client dai file CSV nella cartella `data/`.

Librerie esterne, caricate da CDN con versione fissata:

- [Chart.js 4.4.1](https://www.chartjs.org/) per i grafici;
- [PapaParse 5.4.1](https://www.papaparse.com/) per la lettura dei CSV;
- font Titillium Web da Google Fonts.

Grafica: tema tricolore (verde, bianco, rosso; azzurro per le entrate). Alla prima visita di ogni sessione compare la bandiera a schermo intero, che si dissolve in circa 2 secondi (clic per saltarla; ridotta se il sistema chiede meno animazioni). Le tabelle non richiedono scorrimento orizzontale: i testi lunghi si aprono con “mostra tutto” e, sotto i 900 px di larghezza, ogni riga diventa una scheda.

## 1. Struttura delle cartelle

```
.
├── index.html            Home: quattro numeri principali, spesa vs entrate, tre voci pro capite, link alle due sezioni
├── economia.html         Pagina generale Economia: numeri principali, spesa per voce, accesso alle sottopagine
├── procapite.html        Confronti pro capite (3 viste) e stima per ipotesi sui naturalizzati
├── beneficiari.html      Beneficiari ogni 100.000 residenti: per prestazione, reddito di cittadinanza/ADI, per nazionalità
├── prestazioni.html      Panoramica annuale e schede filtrabili per prestazione INPS
├── servizi.html          Servizi pubblici: sanità, istruzione, accoglienza (presenze, sbarchi, spesa)
├── entrate.html          Contributi e IRPEF stimati; altre stime pubblicate
├── simulatore.html       Simulatore: quota di IRPEF e contributi personali riferita alla spesa per extracomunitari
├── sicurezza.html        Pagina generale Sicurezza e giustizia
├── denunce.html          Persone segnalate per cittadinanza e delitto (anche solo uomini)
├── detenuti.html         Detenuti per cittadinanza, nazionalità e reato
├── vittime.html          Vittime di omicidio e femminicidi
├── sentenze.html         Tabella filtrabile delle sentenze + pronunce di riferimento
├── metodologia.html      Fonti, definizioni, stime, limiti, quadro normativo
├── accoglienza.html      Reindirizza a servizi.html#accoglienza
├── css/
│   └── style.css         Stile unico, mobile-first, tema chiaro/scuro automatico
├── js/
│   ├── data.js           Caricamento e validazione dei CSV, esclusione righe, avvisi in console
│   ├── common.js         Formattazione, link alle fonti, tabelle, stile dei grafici
│   ├── model.js          Calcoli condivisi (spesa, entrate, popolazioni, pro capite)
│   ├── home.js
│   ├── procapite.js
│   ├── panoramica.js     Panoramica annuale della pagina Prestazioni
│   ├── servizi.js
│   ├── entrate.js
│   ├── simulatore.js
│   ├── prestazioni.js
│   ├── sentenze.js
│   ├── sicurezza.js      Pagine Sicurezza e giustizia
│   ├── economia.js       Pagina generale Economia
│   ├── beneficiari.js    Pagina Beneficiari ogni 100.000
│   ├── accoglienza.js
│   └── metodologia.js
├── data/
│   ├── spesa_inps.csv
│   ├── sentenze.csv
│   ├── entrate.csv
│   ├── accoglienza.csv
│   ├── spesa_servizi.csv  Sanità, istruzione, accoglienza (stime per extracomunitari)
│   ├── riferimenti.csv    Popolazione e totali nazionali per il pro capite
│   ├── sicurezza.csv      Persone segnalate, detenuti, vittime per cittadinanza
│   ├── beneficiari.csv    Beneficiari ogni 100.000 residenti (stesso schema di sicurezza.csv)
│   └── normativa.csv
└── README.md
```

## 2. Come aggiornare i CSV

### Regole generali

- Separatore: virgola. Codifica: UTF-8. La prima riga contiene le intestazioni, che non vanno modificate.
- Un campo che contiene una virgola va racchiuso tra virgolette doppie: `"Tribunale di X, sez. lavoro"`.
- **Numeri**: solo cifre, senza separatore delle migliaia; per i decimali si usa il punto. Esempio: `1234567` oppure `1234567.50`, non `1.234.567` né `1234567,50`.
- Campo numerico vuoto oppure `ND` = dato non disponibile (mai 0). In `sicurezza.csv` si usa `ND`, con il motivo in `nota_metodologica`.
- `tipo_dato` (tutti i file di dati): `dato contabile`, `dato statistico` o `stima`. Il sito lo mostra accanto alla fonte.
- `link_fonte`: URL completo che inizia con `http://` o `https://`.

### Righe che il sito non pubblica

Il sito non mostra una riga se:

- `esempio` è `true`;
- la fonte è vuota oppure è `DA COMPILARE`. La colonna controllata è `fonte` in spesa_inps, entrate e accoglienza; è `link_fonte` in sentenze e normativa;
- contiene un valore non ammesso (vedi sotto) o un numero non valido.

Ogni esclusione viene riportata nella console del browser (F12 → Console) con il numero di riga e il motivo. La pagina Metodologia riporta, per ogni file, quante righe sono pubblicate e quante escluse.

Per pubblicare una riga: compilare la fonte e impostare `esempio` a `false`.

### Stime

Una riga contiene una stima quando `tipo_dato` è `stima` oppure i campi `fonte` o `note` contengono le parole **“Stima elaborata”**. Il sito mostra in quel caso l’etichetta “stima” accanto alla fonte, nei tooltip e nelle schede. Il metodo di calcolo va sempre scritto nella colonna `note`. I CSV attuali usano questi metodi:

- quota dei beneficiari extra-UE (Ministero del Lavoro su dati INPS) moltiplicata per la spesa totale della prestazione (INPS, Rapporti annuali);
- quota extra-UE dell’importo mensile erogato (INPS, Osservatori RdC e ADI) applicata al totale annuo;
- per l’Assegno unico: minori non comunitari (Istat) divisi per i figli per cui l’assegno è pagato (INPS), applicato alla spesa totale.

### data/spesa_inps.csv

| Colonna | Contenuto |
|---|---|
| anno | anno di riferimento (es. 2023) |
| prestazione | nome della prestazione, scritto sempre allo stesso modo (es. `ANF`, `AUU`, `ADI`, `Invalidità civile - assegno mensile`, `Invalidità civile - pensione di inabilità`, `Invalidità civile - indennità di accompagnamento`, `Invalidità civile - indennità di frequenza`, `Assegno sociale`, `NASpI`, `CIG`) |
| natura | solo `previdenziale` o `assistenziale` |
| paese | `extra-UE` per il totale dei cittadini extracomunitari, oppure il nome del singolo paese. `totale` non è ammesso |
| familiari_estero | `si`, `no` oppure `nd` (non distinto). Se vuoto vale `nd` |
| n_beneficiari | numero di beneficiari |
| n_beneficiari_totale | beneficiari di tutte le cittadinanze nello stesso anno (per i tassi ogni 100.000 residenti); vuoto se non pubblicato |
| importo_euro | spesa annua complessiva del gruppo, in euro interi |
| spesa_totale_prestazione | spesa annua per tutti i beneficiari della prestazione (serve per la quota %) |
| periodo_validita | periodo a cui si riferisce il dato (es. `2023-01/2023-12`) |
| fonte | descrizione della fonte |
| link_fonte | URL della fonte |
| note | testo libero |
| esempio | `true` / `false` |

Come vengono usate le righe:

- Totali e quote % usano solo le righe con `paese = extra-UE`. La ripartizione per paese usa solo le righe dei singoli paesi. I due insiemi non vengono mai sommati.
- Per ogni combinazione anno + prestazione + paese:
  - se c’è una riga `familiari_estero = nd`, i calcoli usano quella;
  - altrimenti usano la somma delle righe `si` e `no`.
- Le righe `si` sono mostrate anche come “di cui con familiari residenti all’estero”, utile soprattutto per l’ANF.
- Importo medio annuo calcolato = `importo_euro / n_beneficiari`.
- Quota % = `importo_euro / spesa_totale_prestazione`.
- Due righe con stessi anno, prestazione, paese e familiari_estero sono duplicati. I calcoli usano la prima; tutte restano visibili nelle tabelle, con un avviso in console.
- Il nome della prestazione `ANF`, o uno che contiene “nucleo familiare”, attiva nel grafico l’annotazione del 1° marzo 2022 (assorbimento nell’Assegno unico per i nuclei con figli).

### data/sentenze.csv

| Colonna | Contenuto |
|---|---|
| tribunale | nome del tribunale o della corte |
| anno | anno della decisione |
| grado | `merito`, `appello`, `cassazione`, `corte_costituzionale`, `cgue` |
| esito | `accolto`, `respinto`, `parziale` |
| prestazione_interessata | come in spesa_inps (es. `ANF`) |
| paese_familiari | se rilevante |
| n_familiari | se indicato |
| importo_se_indicato | importo in euro, se indicato |
| estremi | numero di sentenza o di ruolo (**mai nomi, codici fiscali o altri dati identificativi di persone**) |
| cambio_orientamento | `true` per le pronunce che hanno cambiato orientamento: sono evidenziate nella tabella |
| link_fonte | URL del testo (obbligatorio per la pubblicazione) |
| note | testo libero |
| esempio | `true` / `false` |

### data/entrate.csv

| Colonna | Contenuto |
|---|---|
| anno | anno |
| voce | es. `contributi previdenziali`, `IRPEF` |
| importo_euro | importo stimato in euro |
| ente_o_autore_stima | chi ha prodotto la stima |
| metodologia | breve descrizione del metodo |
| fonte | descrizione della fonte |
| link_fonte | URL |
| esempio | `true` / `false` |

Se esistono più stime per la stessa voce e lo stesso anno, inserire una riga per ciascuna stima. Il sito le mostra tutte, affiancate, senza sceglierne una.

### data/accoglienza.csv

| Colonna | Contenuto |
|---|---|
| anno | anno |
| voce | es. `spesa accoglienza`, `presenze al 31/12` |
| sistema | es. `CAS`, `SAI`, `hotspot`, `totale` |
| unita | `euro`, `persone`, `euro pro capite pro die`… |
| valore | valore numerico |
| ente_fonte | ente che pubblica il dato |
| fonte | descrizione della fonte |
| link_fonte | URL |
| note | testo libero |
| esempio | `true` / `false` |

La pagina Accoglienza mostra una voce alla volta (voce + unità di misura), con i sistemi affiancati.

### data/spesa_servizi.csv

| Colonna | Contenuto |
|---|---|
| anno | anno |
| voce | `Sanità`, `Istruzione (scuola)`, `Accoglienza e prima assistenza` (nomi usati dalla Home) |
| importo_euro | spesa attribuita ai cittadini extracomunitari, in euro |
| spesa_totale_voce | spesa totale nazionale della voce (vuoto per l’accoglienza) |
| fonte, link_fonte, note | come negli altri file; il metodo di stima va nelle note |
| esempio | `true` / `false` |

Metodo attuale. **Sanità**: spesa sanitaria corrente (RGS) × quota di residenti extra-UE × correzione per età e sesso (profilo di consumo RGS, Rapporto n. 27/2026, Figura 3.1.a, applicato alla popolazione Istat per età e sesso; circa 0,66). **Istruzione**: spesa per istruzione pre-primaria, primaria e secondaria (Istat, COFOG) × quota di stranieri tra i residenti di 5-19 anni × quota extra-UE tra gli stranieri. Sono stime basate sull’età, non sull’uso effettivo.

### data/riferimenti.csv

| Colonna | Contenuto |
|---|---|
| anno | anno |
| indicatore | `popolazione residente totale`, `residenti extra-UE`, `residenti con cittadinanza italiana`, `popolazione 15-64 anni totale`, `residenti extra-UE 15-64 anni (stima)`, `italiani per acquisizione di origine extra-UE (stima)`, `italiani per acquisizione (totale)`, `acquisizioni di cittadinanza italiana`, `extra-UE con permesso di soggiorno`, `entrate contributive INPS totali`, `gettito IRPEF totale`, `spesa pubblica totale (amministrazioni pubbliche)`, `spesa INPS per prestazioni istituzionali` |
| valore | numero (persone o euro) |
| fonte, link_fonte, note, esempio | come negli altri file |

La Home usa `residenti extra-UE` e `popolazione residente totale` per il pro capite, e i totali nazionali per calcolare la parte del resto della popolazione.

### Confronto spesa / entrate nella Home

- **Spesa:** righe `extra-UE` di `spesa_inps.csv` più `spesa_servizi.csv`.
- **Entrate:** le righe di `entrate.csv` la cui voce inizia con `contributi previdenziali (extra-UE` o `IRPEF (extra-UE`.
- Il grafico mostra solo gli anni in cui tutte le voci sono presenti; gli anni esclusi sono indicati sotto il grafico.

### data/sicurezza.csv

| Colonna | Contenuto |
|---|---|
| sezione | `sicurezza` |
| sottosezione | `denunce`, `detenuti`, `vittime` |
| voce | es. `persone segnalate - furti`, `detenuti presenti`, `detenuti presenti per cittadinanza`, `detenuti per reato - contro la persona`, `vittime di omicidio` |
| cittadinanza | `stranieri`, `italiani`, `totale`, nome del paese, ecc. |
| anno | anno di riferimento |
| valore | numero; `ND` se non disponibile |
| unita | `persone`, `vittime`, `%` |
| denominatore | residenti della stessa cittadinanza usati per il tasso (Istat); `ND` se non applicabile |
| valore_pro_capite | tasso per 100.000 residenti; `ND` se non calcolabile |
| tipo_dato | `dato contabile`, `dato statistico`, `stima` |
| perimetro | cosa conta il valore (data, istituti, definizione) |
| fonte, link_fonte | ente e URL |
| nota_metodologica | definizioni, denominatore, limiti, motivo di un `ND` |

Regole: le persone segnalate non sono reati commessi né condanne; i tassi sono grezzi e non standardizzati per età e sesso; le nazionalità per i detenuti seguono una regola fissa (almeno 300 detenuti oppure tra le prime 10 cittadinanze per residenti). Valori compilati dalle tabelle DAP (giustizia.it) e dai dati Istat (esploradati.istat.it); link per riga.

### data/beneficiari.csv

Stesse colonne di `sicurezza.csv`. Sottosezioni: `reddito minimo` (persone nei nuclei percettori di Reddito/Pensione di cittadinanza e ADI per cittadinanza del richiedente, INPS) e `per nazionalità` (prestazioni con numero o quota per paese nel XVI Rapporto del Ministero del Lavoro). Le righe `italiani dalla nascita` sono stime (tipo_dato `stima`); i valori non pubblicati per paese sono `ND` con il motivo.

### data/normativa.csv

| Colonna | Contenuto |
|---|---|
| tipo | `norma` o `sentenza` |
| autorita | es. `Stato`, `Corte di giustizia UE`, `Corte costituzionale` |
| estremi | riferimento dell’atto o della pronuncia |
| data | `AAAA-MM-GG`, oppure solo `AAAA` |
| oggetto | oggetto della norma o della questione |
| esito | dispositivo, per le sentenze |
| prestazione_interessata | una o più prestazioni separate da `;` |
| link_fonte | URL del testo ufficiale |
| esempio | `true` / `false` |

Il file è già compilato con i riferimenti principali e i link ufficiali (Normattiva, curia.europa.eu, cortecostituzionale.it). La riga sul D.L. 19/2026 rimanda al portale istituzionale integrazionemigranti.gov.it: è consigliabile sostituire il link con quello al testo coordinato in Gazzetta Ufficiale o su Normattiva.

## 3. Prova in locale

I browser bloccano la lettura dei CSV se il sito viene aperto con doppio clic (`file://`). Serve un piccolo server locale. Dalla cartella del progetto, avviare:

```bash
python3 -m http.server 8000
```

Poi aprire http://localhost:8000.

## 4. Pubblicazione

### Netlify

1. Caricare la cartella su un repository GitHub, GitLab o Bitbucket.
2. In Netlify: **Add new site → Import an existing project**, scegliere il repository.
3. Impostazioni di build:
   - Build command: lasciare vuoto
   - Publish directory: `.`
4. **Deploy**. Ogni modifica ai CSV inviata al repository viene pubblicata automaticamente.

In alternativa, senza repository: **Add new site → Deploy manually** e trascinare la cartella del progetto nella pagina.

### GitHub Pages

1. Inviare il progetto a un repository GitHub, con `index.html` nella radice.
2. Nel repository: **Settings → Pages**.
3. In **Build and deployment**: Source = **Deploy from a branch**, Branch = `main` (o il ramo scelto), cartella `/ (root)`.
4. Salvare. Dopo qualche minuto il sito è disponibile su `https://<utente>.github.io/<repository>/`.

Per aggiornare i dati basta modificare i CSV in `data/` e inviare la modifica al repository: il sito legge i file a ogni caricamento della pagina.
