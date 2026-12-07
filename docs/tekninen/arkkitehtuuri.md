# Arkkitehtuuri

Sovellus on yksi Node.js-palvelin, joka antaa sekä React-käyttöliittymän että API:n. Tietokanta on
Azure Database for PostgreSQL, ja elokuvatiedot tulevat TMDB:stä.

## 1. Tuotanto (Azure)

```mermaid
flowchart LR
    subgraph Client["Käyttäjän laite"]
        B["Selain<br/>React-sovellus suoritetaan täällä"]
    end

    subgraph AS["Azure App Service (Linux, Node.js 24, Free F1)"]
        direction TB
        E["Express<br/>api/index.js"]
        S["express.static<br/>dist/ (React build)"]
        R["/api/* reitit<br/>routes → controllers → models"]
        T["services/tmdb*<br/>TMDB_READ_TOKEN"]
        P["pg Pool<br/>api/models/db.js"]
        E --> S
        E --> R --> P
        R --> T
    end

    DB[("Azure Database for PostgreSQL<br/>cinema_db")]
    TMDB["TMDB API<br/>api.themoviedb.org"]
    IMG["TMDB-kuvat<br/>image.tmdb.org"]

    B -->|"HTTPS: sivu, JS, CSS"| E
    B -->|"HTTPS: /api/... (JSON)"| E
    P -->|"TLS, portti 5432"| DB
    T -->|"HTTPS + Bearer-token"| TMDB
    B -.->|"julisteet"| IMG
```

- React käännetään GitHub Actionsissa (`npm run build`) tiedostoiksi `dist/`. Selain lataa ne Expressiltä ja
  suorittaa Reactin käyttäjän laitteella.
- Express (`api/app.js`) palvelee samassa prosessissa sekä API:a (`/api/...`) että `dist/`-tiedostoja. Jos polku ei
  ala `/api/` ja selain pyytää HTML:ää, Express palauttaa `dist/index.html`, ja React päättää, mikä sivu näytetään.
  Siksi suora linkki esim. `/movies/7` toimii.
- Selain ei koskaan ota yhteyttä tietokantaan tai TMDB:n API:in. Vain julisteet haetaan suoraan TMDB:n
  kuvapalvelusta, koska ne ovat julkisia kuvia.

**Sama osoite.** Tuotannossa frontendin `baseURL` on `""`, joten pyynnöt menevät samaan osoitteeseen
(`/api/movies`). CORSia ei silloin tarvita, eikä Azure-osoitetta kirjoiteta koodiin. Kehityksessä käytetään
`VITE_API_URL`:ää (oletus `http://localhost:3000`). `VITE_*`-arvot päätyvät selaimelle lähtevään JavaScriptiin,
joten niihin ei saa laittaa salaisuuksia.

**Portti.** App Service kertoo portin muuttujassa `PORT`, ja Express kuuntelee osoitetta `0.0.0.0`. HTTPS päättyy
App Servicen etupäähän.

**`/api/health`** ajaa `SELECT 1` ja vastaa 200 tai 503. Docker Compose käyttää sitä backendin terveystarkistuksena.

**Tietokantayhteys.** `DB_SSL=true` salaa yhteyden ja tarkistaa palvelimen varmenteen. PostgreSQL-palvelimen
palomuurin pitää sallia App Service. Web App (Sweden Central) ja tietokanta (North Europe) ovat eri alueilla, mikä
lisää vähän viivettä.

## 2. Asetukset ja salaisuudet

| Missä | Mitä |
| --- | --- |
| Azure App Service → Environment variables | `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_SSL`, `NODE_ENV`, `JWT_SECRET`, `TMDB_READ_TOKEN` |
| GitHub → Secrets | `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID` (tunnisteita, eivät salasanoja) |
| Paikallinen `.env` (ei Gitissä) | Kehityksen arvot, malli `.env.example` |
| Koodi | Ei salaisuuksia. `.env` jätetään pois myös julkaisupaketista. |

`JWT_SECRET` pitää olla vähintään 32 merkkiä, muuten kirjautuminen ja rekisteröinti vastaavat 503 (muu sivusto
toimii). Tuotannossa sille tehdään oma satunnainen arvo:
`node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"`.

## 3. Julkaisu: GitHub Actions → Azure

```mermaid
flowchart LR
    A["push main"] --> B["npm ci"]
    B --> C["npm --prefix api ci<br/>--omit=dev"]
    C --> D["npm run lint"]
    D --> E["npm run build<br/>→ dist/"]
    E --> F["zip: dist/ + api/<br/>+ api/node_modules"]
    F --> G["azure/login<br/>(OIDC)"]
    G --> H["azure/webapps-deploy"]
    H --> I["npm start<br/>node api/index.js"]
```

- Julkaisu käynnistyy pushista `main`iin tai käsin (`workflow_dispatch`). Jos muuttuu vain dokumentaatio
  (`docs/**`, `*.md`), julkaisua ei tehdä.
- **Miksi `api/node_modules` on paketissa:** Expressin ja `pg`:n riippuvuudet ovat vain tiedostossa
  `api/package.json`. Jos Azure asentaisi riippuvuudet juuresta, palvelin ei löytäisi Expressiä.
- **Kirjautuminen Azureen tehdään OIDC:llä:** GitHub antaa ajolle lyhytikäisen tokenin, jonka Azure vaihtaa omaan
  tunnukseensa. GitHubiin ei tallenneta Azure-salasanaa. Sovellus itse kirjautuu PostgreSQL:ään tavallisella
  käyttäjällä ja salasanalla App Settingsistä.
- **Migraatioita ei ajeta julkaisussa.** Ne ajetaan käsin, ks. [migraatiot.md](migraatiot.md).

## 4. Paikallinen kehitys (Docker Compose)

```mermaid
flowchart LR
    subgraph Host["Oma kone"]
        BR["Selain"]
    end
    subgraph Compose["Docker Compose"]
        FE["frontend<br/>Vite :5173"]
        BE["backend<br/>Express + nodemon :3000"]
        PG[("database<br/>postgres:18.6 :5432")]
    end
    BR -->|"localhost:5173"| FE
    BR -->|"localhost:3000/api (CORS)"| BE
    BE -->|"database:5432"| PG
    BR -.->|"DBeaver: localhost:5432"| PG
```

Kontit puhuvat toisilleen palvelun nimellä (`database:5432`), oma kone käyttää julkaistuja portteja
(`localhost:…`). Ohjeet: [kehitysympäristö](../kehitys/kehitysymparisto.md).

## 5. Esimerkki: elokuvasivun avaaminen

```mermaid
sequenceDiagram
    autonumber
    actor U as Käyttäjä
    participant B as Selain (React)
    participant E as Express
    participant C as MovieController
    participant M as Movie-malli
    participant D as PostgreSQL

    U->>B: napsauttaa elokuvakorttia
    B->>B: history.pushState("/movies/7")
    B->>E: GET /api/movies/7
    E->>C: movieRouter → getMovie
    C->>C: parsePositiveInt(id), virheellinen → 400
    C->>M: getMovieById(7)
    M->>D: SELECT … FROM movies WHERE id = $1
    D-->>M: rivi tai ei mitään
    alt löytyi
        C-->>B: 200 JSON
    else ei löytynyt
        C-->>B: 404 JSON
    end
    B->>E: GET /api/movies/7/reviews
    E-->>B: 200 JSON
    B->>U: näyttää tiedot ja arvostelut
```

Jos SQL-kysely epäonnistuu, controller kutsuu `next(error)`, ja `api/middleware/errorHandler.js` muuttaa virheen
HTTP-vastaukseksi. Muut sivut toimivat samalla tavalla, ks. [koodikartta](../kehitys/koodikartta.md).
