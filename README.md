# Frankfurt-kaart

Interactieve kaart voor een verblijf in Frankfurt van maandag 21 tot en met woensdag 23 december 2026, met vertrek op donderdag 24 december. De interface is ontworpen voor één hand en wandelend gebruik op een iPhone.

## Kaart en gebruik

- Echte straten en labels via **MapLibre** en **OpenFreeMap Positron**, zonder API-sleutel en met weinig storende POI-informatie.
- Alle 15 plekken hebben geverifieerde coördinaten. Dicht bij elkaar liggende pins clusteren natuurlijk en worden bij inzoomen afzonderlijk zichtbaar.
- Pins hebben een vast formaat in schermpixels; ze groeien of krimpen niet met de zoom.
- Sleep en knijp-zoom van MapLibre, grote zoomknoppen, dagfilters en een scrollbare plekkenlijst.
- Detailpaneel met **Route te voet**, een plek in Google Maps en indien beschikbaar de officiële website.
- Optionele eigen locatie via de knop **Mijn locatie**. Locatietoestemming wordt pas na een tik gevraagd.
- Filter, selectie en kaartweergave worden lokaal bewaard en na een reload hersteld. Ongeldige sessiedata wordt genegeerd en met **Kaartweergave resetten** is een schone start mogelijk.
- MapLibre wordt bij React-herstarts correct opgeruimd. De worker wordt expliciet in de productiebuild opgenomen en tegelfouten hebben een herstelknop.

## Inhoudelijke updates

- De eerdere Kaffeewerk-locatie aan de Europa-Allee wordt vervangen door **Brühmarkt in Bockenheim** (Leipziger Straße 1), een actuele vestiging van dezelfde onderneming. De officiële Brühmarkt-pagina vermeldt ma–vr 8:00–18:00 en za–zo/feestdagen 10:00–18:00.
- De Frankfurter Weihnachtsmarkt loopt in 2026 tot en met **dinsdag 22 december**, met openingstijden tot 21:00.
- Openingstijden en beschrijvingen zijn waar mogelijk gecontroleerd tegen officiële bronnen op 21 december 2026. Controleer ze voor vertrek nog via de Website- of Google Maps-knop.

## Coördinaten en attributie

Coördinaten staan in `src/data/places.js` in GeoJSON-volgorde: `[longitude, latitude]`. Het veld `coordinateSource` vermeldt per plek de gebruikte bron: OpenFreeMap/OpenStreetMap POI- of adresdata en aanvullend Apple Maps. Wandelroutes zetten deze om naar Google Maps’ volgorde `latitude,longitude`.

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

- `npm test`: 18 unit- en React-tests voor data, sessies, filters, details en reset.
- `npm run test:e2e`: bouwt de productieversie en draait 5 WebKit-tests met een iPhone 13-profiel voor echte kaartdata, tikgroottes, filters, routes, reload-herstel en geolocatie.
- Voor de eerste browsertest zijn `npx playwright install webkit` en eventueel `npx playwright install-deps webkit` nodig.
- De testbrowser haalt OpenFreeMap via Playwright’s Node-route op omdat directe externe browserrequests in deze sandbox worden geblokkeerd. De applicatie zelf gebruikt in productie rechtstreekse HTTPS-requests naar OpenFreeMap.

## Publiceren met GitHub Pages

De workflow `.github/workflows/pages.yml` is bewust **handmatig**: pushen of mergen publiceert niets automatisch.

1. Merge de pull request.
2. Zet eenmalig in de repository onder **Settings → Pages → Build and deployment → Source** de keuze op **GitHub Actions**. Dit publiceert nog geen inhoud.
3. Vraag vervolgens expliciet om de deployment en start **Actions → Publish Frankfurt map → Run workflow**, of laat Vibe die handmatige workflow na akkoord starten.
4. De verwachte URL is `https://bruurbruti.github.io/frankfurt-kaart/`.

GitHub Pages levert HTTPS, wat voor locatietoestemming in Safari nodig is. Op de iPhone kan de kaart daarna via **Deel → Zet op beginscherm** als snelkoppeling worden toegevoegd. Voor kaarttegels en routes blijft een internetverbinding nodig.
