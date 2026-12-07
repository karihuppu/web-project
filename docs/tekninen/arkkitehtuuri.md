# Arkkitehtuuri

Elokuvailta toimii tuotannossa yhdellä Node.js-palvelimella. Express jakelee React-käyttöliittymän tiedostot ja vastaa API-pyyntöihin. Sovelluksen tiedot tallennetaan PostgreSQL-tietokantaan. Elokuvia voi hakea myös TMDB:stä.

## Tuotanto Azuressa

```mermaid
flowchart TD
    B["Selain / React"]
    A["Azure App Service / Express"]
    D[("Azure Database for PostgreSQL / cinema_db")]
    T["TMDB API"]
    I["TMDB-kuvapalvelu"]

    B -->|"HTTPS: sivut ja API-pyynnöt"| A
    A -->|"TLS, portti 5432"| D
    A -->|"HTTPS ja Bearer-token"| T
    B -->|"Elokuvajulisteet"| I
```

Sovellus ajetaan Azure App Servicessä (Linux, Node.js 24, Free F1). Expressin käynnistystiedosto on `api/index.js`, ja API-reitit sekä staattisten tiedostojen tarjoilu määritellään tiedostossa `api/app.js`. Express kuuntelee osoitteessa `0.0.0.0` App Servicen antamaa `PORT`-porttia. App Service huolehtii HTTPS-yhteydestä selaimeen.

Selain lataa Reactin tiedostot `dist/`-kansiosta. Tuotannossa käyttöliittymä ja API ovat samassa osoitteessa, joten selain voi tehdä pyynnön suoraan polkuun `/api/movies`. Kun selain avaa suoran linkin, kuten `/movies/7`, Express palauttaa `dist/index.html`-tiedoston ja React näyttää oikean sivun.

Express käyttää PostgreSQL-yhteyksiin `pg`-yhteyspoolia (`api/models/db.js`). Tuotannossa `DB_SSL=true` ottaa käyttöön salatun yhteyden ja palvelimen varmenteen tarkistuksen. Tietokannan palomuurin pitää sallia yhteys App Servicestä.

TMDB:n API-kutsut tehdään palvelimelta. Selain lataa julkiset elokuvajulisteet suoraan osoitteesta `image.tmdb.org`. Lisää aiheesta on [TMDB-ohjeessa](tmdb.md).

## Esimerkki API-pyynnöstä

Kun käyttäjä avaa elokuvan sivun `/movies/7`, React hakee tiedot osoitteesta `GET /api/movies/7`. Express ohjaa pyynnön `MovieController`-ohjaimelle, joka tarkistaa tunnisteen ja hakee elokuvan `Movie`-mallin kautta PostgreSQL:stä.

API palauttaa elokuvan tiedot JSON-muodossa. Virheellinen tunniste palauttaa `400` ja puuttuva elokuva `404`. React hakee arvostelut erillisellä pyynnöllä osoitteesta `/api/movies/7/reviews`. Palvelimen virhevastaukset käsitellään tiedostossa `api/middleware/errorHandler.js`.

Lisää reiteistä löytyy [API-kuvauksesta](api.md) ja tiedostojen rooleista [koodikartasta](../kehitys/koodikartta.md).

## Asetukset

| Ympäristö | Asetukset |
| --- | --- |
| Azure App Service | `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_SSL`, `NODE_ENV`, `JWT_SECRET`, `TMDB_READ_TOKEN` |
| GitHub Actions | `AZURE_CLIENT_ID`, `AZURE_TENANT_ID` ja `AZURE_SUBSCRIPTION_ID` Azure-kirjautumista varten |
| Paikallinen kehitys | Oma `.env`, jonka mallina käytetään tiedostoa `.env.example` |

`.env` jätetään pois Gitistä ja julkaisupaketista. `VITE_*`-muuttujat näkyvät selaimelle ladattavassa JavaScriptissä, joten niihin ei saa laittaa salaisuuksia. Kirjautuminen ja rekisteröinti edellyttävät vähintään 32 merkin `JWT_SECRET`-arvoa.

## Julkaisu

GitHub Actions käynnistää julkaisun, kun `main`-haaraan tulee sovelluskoodin muutoksia. Julkaisun voi käynnistää myös käsin. Pelkät dokumentaatiomuutokset eivät käynnistä sitä.

Työnkulku asentaa riippuvuudet, ajaa lint-tarkistuksen ja kokoaa Reactin `dist/`-kansioon. Azureen lähetetään zip-paketti, jossa ovat `dist/`, `api/` ja palvelimen tarvitsemat riippuvuudet (`api/node_modules`). GitHub Actions kirjautuu Azureen OIDC:llä, ja App Service käynnistää Expressin komennolla `npm start`.

Tietokantamigraatiot ajetaan erikseen käsin. Katso [migraatio-ohje](migraatiot.md).

## Paikallinen kehitys

Docker Composessa Vite on osoitteessa `http://localhost:5173` ja Express osoitteessa `http://localhost:3000`. Käyttöliittymän API-osoitteen voi vaihtaa `VITE_API_URL`-muuttujalla. Express käyttää tietokantaan osoitetta `database:5432`, kun taas omalta koneelta esimerkiksi DBeaver käyttää osoitetta `localhost:5432`.

Docker Compose tarkistaa backendin tilan osoitteesta `/api/health`. Reitti suorittaa tietokannassa kyselyn `SELECT 1` ja palauttaa `200`, jos yhteys toimii, tai `503`, jos yhteys ei toimi. Käynnistysohjeet löytyvät [kehitysympäristön ohjeesta](../kehitys/kehitysymparisto.md).