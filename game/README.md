# Hype New Year

Et selskabsspil til nytårsaften: tv'et er scenen, og mobilerne er controllere. 4 til 12 spillere.

## Sådan spiller I
1. Åbn spillets adresse på en computer, der er koblet til tv'et, og tryk **Open the room**.
2. Alle scanner QR-koden, tager en selfie og bygger deres avatar.
3. Når alle er klar, trykker I **Start game**. Alle bør være på samme wi-fi.

`Skip` (eller tasten `S`) springer en historie-scene over. **Add test player** tilføjer computerspillere.

## Vil du ændre noget?
- `js/content.js`: alt, der bliver sagt, alle spørgsmål, regler og angreb. Start her!
- `js/tv.js`: rundernes gang. Øverst står liv, mønter og prisen på roulette.
- `js/models.js`: figurerne. `js/scenes.js`: stederne. `js/audio.js`: musik, lyde og stemmer.
- `js/phone.js`: det, man ser på mobilen. `style.css`: farver og knapper.

Spillet bruger three.js, PeerJS, qrcode-generator (MIT) og skrifttyperne Bowlby One og Chakra Petch (OFL).
