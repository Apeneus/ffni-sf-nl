# FFNI-SF-NL: invullen en automatisch scoren

Een Nederlandstalige website voor volwassenen die de zestig FFNI-SF-NL-uitspraken beantwoorden en zelf hun beschrijvende scores willen bekijken. De website berekent 15 schaalscores, grandioos en kwetsbaar narcisme, de drie factoren en de algemene score. Er zijn geen diagnoses, normpercentielen of afkappunten.

[Open de vragenlijst](https://apeneus.github.io/ffni-sf-nl/).

## Gebruik

De website opent met een korte beschrijving en de knop Start de vragenlijst. Daarna beantwoord je één uitspraak per scherm met vijf grote antwoordknoppen en navigeer je met Vorige en Volgende. De opbouw begint bij mobiele schermen en werkt ook op desktop. Na alle zestig antwoorden verschijnen de scores, CSV-download en afdrukfunctie.

De website draait als statische bestanden op GitHub Pages. Er is geen backend, database, installatie of build nodig voor bezoekers. Alle antwoorden blijven in het geheugen van de geopende browsertab. Vernieuwen of sluiten wist de antwoorden. Alleen een bewuste download maakt een lokaal CSV-bestand aan.

## Lokaal ontwikkelen

Gebruik Node.js 22 of nieuwer:

```text
npm test
npm run dev
```

Open vervolgens de getoonde lokale URL. Vanwege JavaScript-modules gebruik je een HTTP-server, niet rechtstreeks een `file://`-link.

## GitHub Pages

Publiceer deze map als de hoofdmap van een afzonderlijke repository. Kies bij **Settings → Pages → Build and deployment → Deploy from a branch** de branch **main** en map **/(root)**. `.nojekyll` zorgt dat de statische bestanden rechtstreeks worden gepubliceerd. Alle assetpaden zijn relatief en werken ook onder een repositorypad.

De repository bevat alleen websitecode, itemteksten, scoringsregels en documentatie. Voeg geen manuscripten, ingevulde vragenlijsten, CSV-resultaten, persoonsgegevens of geheime sleutels toe.

## Scoring en controle

`questionnaire-data.mjs` bevat de brongetrouwe items en expliciete schaalindelingen. `scoring.mjs` bevat uitsluitend pure berekeningen en CSV-export. Alle zestig antwoorden zijn verplicht en moeten gehele getallen van 1 t/m 5 zijn. Ompoling is `6 - antwoord` voor items 19, 27 en 38. Alleen bij neuroticisme wordt onverschilligheid opnieuw omgekeerd als `24 - schaalscore`.

De tests controleren ontbrekende en ongeldige antwoorden, neutrale en uiterste antwoordpatronen, de specifieke ompolingen, bereikgrenzen, een onafhankelijk berekend gemengd patroon, de verdeling over de samengestelde scores en de CSV-uitvoer.

Zie [SOURCE.md](SOURCE.md) voor de herkomst en literatuur. De digitale implementatie is niet afzonderlijk psychometrisch gevalideerd.

## Privacy

De code gebruikt geen analytics, externe lettertypen, cookies, browseropslag of verzending van antwoorden. GitHub ontvangt de gebruikelijke technische verzoeken om de websitebestanden te leveren en kan daarbij technische bezoekgegevens verwerken. Een lokaal gedownload scorebestand bevat de antwoorden en moet door de respondent zelf worden beheerd.
