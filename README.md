<div align="center">

<img src="icona-192.png" width="96" alt="">

# Diario pasti

Registra i pasti con un tocco e vedi quanto manca all'obiettivo di carboidrati, grassi e proteine.

**[Apri l'app](https://albytoniolo-byte.github.io/DiarioPasti/)** · [Funzioni](#funzioni) · [Marea](#marea) · [Per iniziare](#per-iniziare) · [Sviluppo](#sviluppo)

<img src="docs/registra.gif" width="320" alt="Registrazione di due pasti: la colazione con un tocco su Registra, poi il pranzo dopo aver portato il riso da 80 a 110 grammi. A ogni pasto le tre onde dei macro salgono e si apre la scheda successiva.">

</div>

- **Un tocco per pasto.** L'app propone ciò che prevede il piano e ciò che mangi di solito.
- **Funziona senza rete.** Dopo la prima apertura si usa anche offline e si installa come un'app.
- **I dati restano tuoi.** Niente account e niente server: il diario sta nel browser del dispositivo.

Piano, alimenti, pasti e allenamenti nelle immagini sono inventati.

## Funzioni

### Registrare un pasto

<table>
  <tr>
    <td width="33%"><img src="docs/oggi.png" alt="Schermata di oggi: in alto i grammi che mancano per ogni macro, sotto la scheda del pranzo aperta con ingredienti, dosi e pulsante Registra"></td>
    <td width="33%"><img src="docs/proposte.png" alt="Scheda del pranzo con una seconda proposta aperta e il collegamento Scrivi un altro pasto"></td>
    <td width="33%"><img src="docs/dosi.png" alt="Finestra Cambia dosi con i grammi di ogni alimento, un campo per aggiungerne altri e il totale dei macro"></td>
  </tr>
  <tr>
    <td><b>La giornata.</b> Resta aperto il prossimo pasto da registrare. Le onde salgono mangiando.</td>
    <td><b>Altre proposte.</b> Alternative del piano e pasti abituali, prima quelli più frequenti e recenti.</td>
    <td><b>Cambia dosi.</b> Correggi i grammi, aggiungi o togli alimenti: i macro si aggiornano subito.</td>
  </tr>
</table>

Ogni modifica si può annullare dall'avviso che compare subito dopo. L'interruttore **Allenamento** passa alle dosi previste per quel giorno e aggiunge il pasto intra.

### Arrivare all'obiettivo

<table>
  <tr>
    <td width="33%"><img src="docs/chiudi.png" alt="Finestra Chiudi la giornata: per ogni pasto rimasto un menu per scegliere cosa mangiare e le dosi ricalcolate"></td>
    <td width="33%"><img src="docs/chiudi-dopo.png" alt="Scheda del pranzo con le nuove dosi e la dicitura Per chiudere la giornata"></td>
    <td width="33%"><img src="docs/completa.png" alt="Giornata completa: le tre onde riempiono le colonne e in fondo compare l'esito SI con il pulsante Copia"></td>
  </tr>
  <tr>
    <td><b>Chiudi la giornata.</b> Scegli cosa mangerai: l'app ritocca i grammi per avvicinarsi all'obiettivo.</td>
    <td><b>Dosi pronte.</b> I pasti che restano mostrano le nuove quantità, da registrare quando li mangi.</td>
    <td><b>Giornata completa.</b> Onde piene ed esito da copiare nel proprio registro.</td>
  </tr>
</table>

Le dosi restano tra metà e una volta e mezza quelle di partenza. Ciò che si conta a pezzi, come uova o vasetti, non cambia.

### Quando qualcosa non va come previsto

<table>
  <tr>
    <td width="33%"><img src="docs/mano.png" alt="Finestra con descrizione del pasto e campi per scrivere a mano carboidrati, grassi e proteine"></td>
    <td width="33%"><img src="docs/ieri.png" alt="Giorno precedente vuoto con il pulsante Compila con i soliti"></td>
    <td width="33%"><img src="docs/dati.png" alt="Finestra Dati con i pulsanti Esporta pasti.csv e Importa file CSV"></td>
  </tr>
  <tr>
    <td><b>Macro a mano.</b> Per il ristorante o un cibo che non è in tabella.</td>
    <td><b>Giorni saltati.</b> Torna indietro e compila con i soliti pasti, poi correggi le differenze.</td>
    <td><b>Dati.</b> Esporta e importa in CSV. I giorni già registrati non vengono mai sovrascritti.</td>
  </tr>
</table>

### Tema scuro e schermi larghi

<table>
  <tr>
    <td width="28%"><img src="docs/scuro.png" alt="La stessa schermata con il tema scuro"></td>
    <td width="72%"><img src="docs/largo.png" alt="Disposizione a due colonne: onde a sinistra e schede dei pasti a destra"></td>
  </tr>
  <tr>
    <td>Segue il tema del dispositivo.</td>
    <td>Su tablet, pieghevoli aperti e computer le onde restano accanto ai pasti.</td>
  </tr>
</table>

## Marea

Marea è la versione personale del diario. Ha la stessa grafica, ma vive su claude.ai: i dati sono gli stessi su telefono e computer e si può chiedere aiuto a Claude.

> [!NOTE]
> È una pagina privata: solo il proprietario può aprirla e il suo codice non è in questo repository. Le funzioni qui sotto **non** ci sono nell'app pubblica.

<table>
  <tr>
    <td width="33%"><img src="docs/marea-oggi.png" alt="Mazzo di Marea: sotto le schede dei pasti ci sono Allenamento e Giornata, poi il riepilogo della settimana e il pulsante Chiedi a Claude"></td>
    <td width="33%"><img src="docs/marea-chat.png" alt="Chat: alla domanda Cosa mangio adesso? Claude risponde con una scheda del pranzo, le dosi e il pulsante Registra"></td>
    <td width="33%"><img src="docs/marea-stima.png" alt="Finestra Extra con i pulsanti Stima i macro e Stima da una foto e la stima di una pizza margherita"></td>
  </tr>
  <tr>
    <td><b>Tutto nel mazzo.</b> Allenamento e giornata stanno accanto ai pasti.</td>
    <td><b>Chat con Claude.</b> Conosce piano e pasti registrati e propone cosa mangiare. Registri tu, con un tocco.</td>
    <td><b>Stima dei macro.</b> Per i cibi fuori tabella, da una descrizione o da una foto del piatto o dell'etichetta.</td>
  </tr>
  <tr>
    <td width="33%"><img src="docs/marea-allenamento.png" alt="Seduta Upper A: serie della panca piana con chili, ripetizioni e spunte, i valori dell'ultima volta e il consiglio di salire di carico"></td>
    <td width="33%"><img src="docs/marea-giornata.png" alt="Scheda Giornata con peso, ore e qualità del sonno, stress, appetito, specchio e allenamento"></td>
    <td width="33%"><img src="docs/marea-riepilogo.png" alt="Riepilogo della settimana: tabella dei macro giorno per giorno con esito, media e obiettivo"></td>
  </tr>
  <tr>
    <td><b>Allenamento.</b> Segni le serie una a una, partendo dai carichi dell'ultima volta. Se hai completato tutto suggerisce di salire.</td>
    <td><b>Giornata.</b> Peso, sonno, stress, appetito, passi e note per il coach.</td>
    <td><b>Riepilogo.</b> Giorni in obiettivo e medie della settimana.</td>
  </tr>
</table>

Si possono anche creare alimenti nuovi, a mano o leggendo i valori dalla foto dell'etichetta. Nelle immagini le risposte di Claude sono di esempio. Le stime sono indicative: conviene controllare la porzione prima di registrare.

## Per iniziare

1. Prepara `alimenti.csv` e `piano.csv` come negli esempi qui sotto.
2. Apri **[albytoniolo-byte.github.io/DiarioPasti](https://albytoniolo-byte.github.io/DiarioPasti/)**, tocca **Scegli i file** e selezionali insieme. Se hai già uno storico aggiungi `pasti.csv`.
3. Per averla come app, su Android apri il menu di Chrome e scegli **Aggiungi a schermata Home**.

> [!IMPORTANT]
> Il diario esiste solo su quel dispositivo: se cancelli i dati del browser sparisce. Esporta `pasti.csv` ogni tanto.

### `alimenti.csv`

Valori per 100 g.

```csv
alimento,carbo,grassi,pro,note,pezzo,alias
fiocchi d'avena,60,7,13,,,avena
yogurt greco,4,2,10,,170,
riso basmati,78,1,8,,,riso
petto di pollo,0,2,23,,,pollo
olio d'oliva,0,100,0,,,olio
```

| Colonna | Significato |
| --- | --- |
| `pezzo` | Facoltativa. Grammi di un'unità, per leggere descrizioni come «3 kiwi» |
| `alias` | Facoltativa. Altri nomi dello stesso alimento, separati da `\|` |

### `piano.csv`

Le tre righe `obiettivo` danno i macro del giorno e sono obbligatorie.

```csv
pasto,alternativa,alimento,grammi,grammi_riposo,fisso
obiettivo,,carbo,275,,
obiettivo,,grassi,80,,
obiettivo,,pro,130,,
colazione,1,fiocchi d'avena,70,60,
colazione,1,yogurt greco,170,,1
pranzo,1,riso basmati,100,80,
pranzo,1,petto di pollo,150,,
pranzo,1,olio d'oliva,15,,
```

| Colonna | Significato |
| --- | --- |
| `pasto` | `colazione`, `intra`, `pranzo`, `snack`, `cena`, `snack sera` o `extra` |
| `alternativa` | Nome della variante: le righe con lo stesso nome formano un pasto |
| `grammi` | Dose. `0` vuol dire quanto basta |
| `grammi_riposo` | Dose nei giorni senza allenamento, vuota se uguale |
| `fisso` | `1` per ciò che non si divide, come uova e vasetti |

### `pasti.csv`

Lo storico usa `data,pasto,descrizione,carbo,grassi,pro,allenamento`, con la data come `2026-01-31`. Per ogni giorno con pasti, l'ultima colonna indica allenamento (1) o riposo (0). Se è vuota o manca, come nei vecchi file, il pasto intra indica allenamento.

## Sviluppo

HTML, CSS e JavaScript senza dipendenze e senza build.

```bash
git clone https://github.com/AlbyToniolo-byte/DiarioPasti.git
cd DiarioPasti
npm test
python3 -m http.server 8000
```

Poi apri `http://localhost:8000`.

| File | Contenuto |
| --- | --- |
| `app.js` | Interfaccia, salvataggio, importazione ed esportazione |
| `calcoli.js` | Calcoli puri su macro, CSV, abitudini e dosi, provati da `npm test` |
| `stile.css` | Grafica |
| `sw.js` | Uso offline |
| `marea/` | Pagina di avvio di [Marea](#marea): dà nome e icona al collegamento sulla schermata Home |
| `docs/` | Immagini di questa pagina |

- Dopo ogni modifica ai file dell'app cambia `VERSIONE` in `sw.js`, altrimenti il telefono continua a usare quelli vecchi.
- I CSV personali non entrano nel repository: li esclude `.gitignore`.

Il carattere è Instrument Sans, con [licenza SIL OFL](instrument-sans-LICENZA.txt), incluso perché l'app non fa richieste ad altri siti.
