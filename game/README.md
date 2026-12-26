# Hype New Year

Et selskabsspil til nytårsaften: tv'et er scenen, og mobilerne er controllere. 4 til 12 spillere.

## Sådan spiller I
1. Åbn spillets adresse på en computer, der er koblet til tv'et, og tryk **Open the room**.
2. Alle scanner QR-koden, tager en selfie og bygger deres avatar.
3. Når alle er klar, trykker I **Start game**. Alle bør være på samme wi-fi.

`Skip` på computeren (eller tasten `S`) springer en historie-scene over. Det kan ikke gøres fra mobilen. **Add test player** tilføjer computerspillere.

## Vil du ændre noget?
- `js/content.js`: alt, der bliver sagt, alle spørgsmål, regler og angreb. Start her!
- `js/tv.js`: rundernes gang. Øverst står liv, mønter og prisen på roulette.
- `js/models.js`: figurerne. `js/scenes.js`: stederne. `js/audio.js`: musik, lyde og stemmer.
- `js/phone.js`: det, man ser på mobilen. `style.css`: farver og knapper.

## Lyde
Replikkerne ligger som færdige lydfiler i `sound/`. Retter du en replik i `content.js`, læser browserens egen stemme den op, indtil der er lavet en ny fil.

Wilhelm-skriget: læg filen i `sound/` med navnet `wilhelm.mp3` (eller `.wav`), så bruger spillet den, når nogen falder i lavaen.

Birkir siger spillernes navne højt. Almindelige navne ligger i `sound/names/`; andre navne laves af `lib/synth.js`.

Stemmerne er lavet med Kokoro (Apache 2.0), og navnene med Piper-stemmen talesyntese (CC0). `lib/synth.js` er meSpeak/eSpeak (GPL). Spillet bruger three.js, PeerJS, qrcode-generator (MIT) og skrifttyperne Bowlby One og Chakra Petch (OFL).
