# Diario pasti

App web per Android che registra i pasti con un tocco e dice quanto manca all'obiettivo di carboidrati, grassi e proteine. Funziona offline. I dati restano nel browser del telefono.

## File da importare
- `alimenti.csv`: `alimento,carbo,grassi,pro,note,pezzo,alias`, valori per 100 g. `pezzo` sono i grammi di un'unità ("3 kiwi"), `alias` gli altri nomi separati da `|`. Le ultime due colonne sono facoltative.
- `piano.csv`: `pasto,alternativa,alimento,grammi,grammi_riposo,fisso`. `grammi_riposo` è la dose nei giorni senza allenamento, vuota se uguale. `fisso` vale 1 per ciò che non si divide (uova, vasetti). Tre righe con pasto `obiettivo` danno i macro del giorno.
- `pasti.csv`: `data,pasto,descrizione,carbo,grassi,pro`. È anche il formato di esportazione.

I CSV personali non entrano nel repository (`.gitignore`). L'importazione non cambia mai i giorni già registrati sul telefono.

## Grafica
Ogni pasto è una scheda colorata, dal pesca del mattino al blu della notte: ne resta aperta una alla volta, la prossima da registrare. In alto tre onde, una per macro, salgono mangiando e riempiono la colonna a obiettivo raggiunto. Il carattere è Instrument Sans (SIL OFL, `instrument-sans-LICENZA.txt`), incluso perché l'app non fa richieste esterne.

## Marea
`marea/` è solo una pagina di avvio: dà nome e icona al collegamento sulla schermata Home e apre una versione privata del diario su claude.ai. Chi non ne è il proprietario non può aprirla.

## Sviluppo
Nessuna dipendenza e nessuna build. `npm test` prova i calcoli. Per aprirla serve un server locale qualsiasi sulla cartella.
Dopo ogni modifica cambia `VERSIONE` in `sw.js`, altrimenti il telefono continua a usare i file vecchi.
