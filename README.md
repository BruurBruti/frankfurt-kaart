# Frankfurt-kaart

Interactieve kaart voor een verblijf in Frankfurt van maandag 21 tot en met woensdag 23 december 2026, met vertrek op donderdag 24 december. Naast de dagindeling is er een aparte **Frankfurter Schule Wandeling** met vijf stops. De interface is ontworpen voor één hand en wandelend gebruik op een iPhone.

## Kaart en gebruik

- Echte straten en labels via **MapLibre** en **OpenFreeMap Positron**, zonder API-sleutel en met weinig storende POI-informatie.
- Alle 19 unieke pins hebben onderbouwde coördinaten. Dicht bij elkaar liggende pins clusteren natuurlijk en worden bij inzoomen afzonderlijk zichtbaar.
- De Frankfurter Schule Wandeling heeft exact vijf stops. De gecombineerde IfS/Adorno-stop deelt één pin met woensdag; daarom voegt de wandeling vier nieuwe unieke pins toe en blijft het totaal 19 in plaats van 20.
- Pins hebben een vast formaat in schermpixels; ze groeien of krimpen niet met de zoom.
- Sleep en knijp-zoom van MapLibre, grote zoomknoppen, filters per dag en wandeling en een scrollbare plekkenlijst.
- Detailpaneel met **Route te voet**, een plek in Google Maps, de officiële website en indien beschikbaar bezoekduur, extra uitleg, verdiepingslinks en een foto met licentiemelding.
- Plekken kunnen via `groups` in meerdere hoofdingen voorkomen zonder dubbele pins. Filters, lijstgroepen en sessieherstel gebruiken dezelfde helper `groupsForPlace`.
- Optionele eigen locatie via de knop **Mijn locatie**. Locatietoestemming wordt pas na een tik gevraagd.
- Filter, selectie en kaartweergave worden lokaal bewaard en na een reload hersteld. Ongeldige sessiedata wordt genegeerd en met **Kaartweergave resetten** is een schone start mogelijk.
- MapLibre wordt bij React-herstarts correct opgeruimd. De worker wordt expliciet in de productiebuild opgenomen en tegelfouten hebben een herstelknop.

## Eten in de buurt

- De knoppen **5 vegetarische opties** en **Dichtstbijzijnde Burger King** zijn pas klikbaar nadat je via **Mijn locatie** locatietoestemming hebt gegeven en je positie is gevonden. Elke zoekopdracht vraagt de actuele positie opnieuw op; je locatie wordt niet lokaal bewaard.
- De vegetarische zoekopdracht zoekt via **Overpass API/OpenStreetMap** eerst binnen 1,5 km en zo nodig binnen 5 km. Ze toont maximaal vijf restaurants, cafés, ijssalons, pubs en biergartens met een vegetarische of veganistische tag, gesorteerd op afstand in rechte lijn. Fastfood en expliciet dure prijscategorieën worden uitgesloten.
- OpenStreetMap bevat niet altijd prijs-, menu- of sfeergegevens. Een onbekende prijs wordt daarom expliciet gemarkeerd en de interface vraagt om het actuele menu, de openingstijden en de sfeer te controleren. Er is geen garantie dat een resultaat bij jullie smaak past.
- Burger King zoekt afzonderlijk op naam en merk, eerst binnen 3 km en zo nodig binnen 15 km. Het dichtstbijzijnde OSM-resultaat krijgt een BK-marker, afstand en wandelroute.
- Resultaten hebben kaartmarkers, een scrollbaar resultaatpaneel, routes en Google Maps-links. Als OSM niets vindt of de dienst onbereikbaar is, blijft een locatiegebaseerde Google Maps-zoekopdracht beschikbaar.

## Inhoudelijke updates

- De eerdere Kaffeewerk-locatie aan de Europa-Allee wordt vervangen door **Brühmarkt in Bockenheim** (Leipziger Straße 1), een actuele vestiging van dezelfde onderneming. De officiële Brühmarkt-pagina vermeldt ma–vr 8:00–18:00 en za–zo/feestdagen 10:00–18:00.
- De Frankfurter Weihnachtsmarkt loopt in 2026 tot en met **dinsdag 22 december**, met openingstijden tot 21:00.
- Openingstijden en beschrijvingen zijn waar mogelijk gecontroleerd tegen officiële bronnen op 21 en 22 december 2026. Controleer ze voor vertrek nog via de Website- of Google Maps-knop.

## Frankfurter Schule Wandeling

- Vijf stops: **Adorno-Ampel & IfS-gebouw**, **IG Farben-Huis**, **Gedenktafel Adorno aan de Kettenhofweg**, **Karl Marx Buchhandlung** en de **historische locatie van de Bockenheimer Bücherwarte**.
- De IfS-stop is verrijkt met de geschiedenis van het instituut en de ampel: Adorno waarschuwde vanaf 1958 en de ampel kwam pas in 1987.
- Het IG Farben-Huis werd in **2001** onderdeel van Campus Westend, niet in 1951. De Amerikaanse aanwezigheid eindigde in **1995**. De beschrijving noemt ook dwangarbeid en het Norbert Wollheim Memorial.
- De Karl Marx Buchhandlung heeft officiële openingsuren en een waarschuwing voor afwijkende adventszaterdagen.
- De Bockenheimer Bücherwarte wordt in een contemporane bron uit **2006** als gesloten gemeld. De stop is daarom expliciet historisch en geen betrouwbare backup; de officiële universiteitslijst met boekhandels is als alternatief toegevoegd.
- Drie Wikimedia Commons-foto's zijn lokaal geoptimaliseerd. Auteur, bron, licentie en wijziging staan in het detailpaneel en in `public/images/ATTRIBUTION.md`.

## Coördinaten en attributie

Coördinaten staan in `src/data/places.js` in GeoJSON-volgorde: `[longitude, latitude]`. Het veld `coordinateSource` vermeldt per plek de gebruikte bron: OpenFreeMap/OpenStreetMap POI- of adresdata, aanvullend Apple Maps en voor de nieuwe stops waar relevant Mapcarta of een Google Maps-adrespagina. Wandelroutes zetten deze om naar Google Maps’ volgorde `latitude,longitude`.

De verplicht zichtbare attributie voor OpenFreeMap, OpenMapTiles en OpenStreetMap staat onder in de interface.

## Lokaal starten

```sh
npm install
npm run dev
```

De ontwikkelserver luistert alleen op `127.0.0.1`.

## Checks

```sh
npm test
npm run test:e2e
npm run build
```

- `npm test`: 37 unit- en React-tests voor data, sessies, filters, details, de aparte wandeling, reset, afstandsberekening, filtering en beide locatie-gestuurde zoekopdrachten.
- `npm run test:e2e`: bouwt de productieversie en draait 8 WebKit-tests met een iPhone 13-profiel voor echte kaartdata, tikgroottes, filters, routes, foto's en bronlinks, reload-herstel, geolocatie en beide nabijheidszoekopdrachten met gemockte OSM-antwoorden.
- Voor de eerste browsertest zijn `npx playwright install webkit` en eventueel `npx playwright install-deps webkit` nodig.
- De testbrowser haalt OpenFreeMap via Playwright’s Node-route op omdat directe externe browserrequests in deze sandbox worden geblokkeerd. De applicatie zelf gebruikt in productie rechtstreekse HTTPS-requests naar OpenFreeMap.

## Publiceren met GitHub Pages

De workflow `.github/workflows/pages.yml` is bewust **handmatig**: pushen of mergen publiceert niets automatisch.

1. Merge de pull request.
2. Zet eenmalig in de repository onder **Settings → Pages → Build and deployment → Source** de keuze op **GitHub Actions**. Dit publiceert nog geen inhoud.
3. Vraag vervolgens expliciet om de deployment en start **Actions → Publish Frankfurt map → Run workflow**, of laat Vibe die handmatige workflow na akkoord starten.
4. De verwachte URL is `https://bruurbruti.github.io/frankfurt-kaart/`.

GitHub Pages levert HTTPS, wat voor locatietoestemming in Safari nodig is. Op de iPhone kan de kaart daarna via **Deel → Zet op beginscherm** als snelkoppeling worden toegevoegd. Voor kaarttegels, routes en nabijheidszoekopdrachten blijft een internetverbinding nodig.
