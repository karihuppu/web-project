# Koodikartta

Tämä dokumentti kertoo, mistä mikäkin löytyy. Kun etsit jotain, katso ensin luku 6 "Mistä löydän…".

## 1. Kansiot yhdellä silmäyksellä

```text
web-project/
├── src/                    React-käyttöliittymä (Vite)
│   ├── App.jsx             sivujen reititys, elokuvaluettelo, elokuvasivu, TMDB-haku
│   ├── auth/               kirjautuminen, tili, toivelistat
│   ├── groups/             ryhmät ja jaetut listat
│   └── reviews/            oma arvostelu elokuvan sivulla
├── api/                    Express-palvelin (Node.js)
│   ├── index.js            käynnistys (kuuntelee PORT)
│   ├── app.js              Express-sovellus: middlewaret ja reitit
│   ├── routes/             URL → controller-funktio
│   ├── controllers/        pyynnön tarkistus ja vastaus
│   ├── models/             SQL-kyselyt (pg)
│   ├── services/           TMDB-yhteys ja synkronointi
│   ├── middleware/         token, virheet, parametrien tarkistus
│   ├── config/             kirjautumisen asetukset (JWT, bcrypt)
│   ├── db/                 migraatiot, demodata, tarkistukset, migraatiotyökalu
│   ├── scripts/            käsin ajettavat komennot (TMDB-synkronointi)
│   └── tests/              integraatiotestit (node:test)
├── public/                 staattiset tiedostot (TMDB-logo)
├── docs/                   dokumentaatio
├── .github/workflows/      julkaisu Azureen (GitHub Actions)
├── docker-compose.yml      paikallinen kehitys: frontend + backend + PostgreSQL
├── Dockerfile              frontend-kontti
└── .env.example            mallit ympäristömuuttujille
```

Frontendillä ja backendillä on omat riippuvuutensa: juuren `package.json` (React, Vite, ESLint) ja
`api/package.json` (Express, pg, bcryptjs, jsonwebtoken).

## 2. Miten pyyntö kulkee backendissä

Jokainen ominaisuus on tehty samalla kaavalla: **route → controller → model → PostgreSQL**.

```text
GET /api/movies/7
  app.js                      app.use('/api/movies', movieRouter)
  routes/movieRouter.js       router.get('/:id', getMovie)
  controllers/MovieController.js  getMovie: tarkistaa id:n, kutsuu mallia, palauttaa 200 tai 404
  models/Movie.js             getMovieById: SELECT … FROM movies WHERE id = $1
  models/db.js                pg.Pool (yhteys tietokantaan)
```

- **Route** kertoo vain, mikä funktio vastaa mihinkin osoitteeseen, ja lisää tarvittaessa `requireAuth`- tai
  `optionalAuth`-middlewaren.
- **Controller** lukee parametrit, tarkistaa ne (`middleware/validation.js`) ja päättää HTTP-statuksen.
- **Model** sisältää SQL:n. Kaikki kyselyt ovat parametrisoituja (`$1`, `$2`).
- Virhe menee `next(error)`-kutsulla tiedostoon `middleware/errorHandler.js`, joka muuttaa sen JSON-vastaukseksi.
- TMDB-kutsut eivät mene malliin vaan `services/`-kansioon.

## 3. Backend tiedosto tiedostolta

### Reitit ja niiden tiedostot

| Polku | Route | Controller | Model / service |
| --- | --- | --- | --- |
| `/api/health` | `app.js` (suoraan) | – | `models/db.js` |
| `/api/movies` | `routes/movieRouter.js` | `MovieController.js`, `ReviewController.js` | `Movie.js`, `Review.js` |
| `/api/genres` | `routes/genreRouter.js` | `GenreController.js` | `Genre.js` |
| `/api/auth` | `routes/authRouter.js` | `AuthController.js` | `User.js`, `config/auth.js` |
| `/api/watchlists` | `routes/WatchlistRouter.js` | `WatchlistController.js`, `WatchlistShareController.js` | `Watchlist.js`, `WatchlistShare.js` |
| `/api/groups` | `routes/groupRouter.js` | `GroupController.js` | `Group.js` |
| `/api/groups/:groupId/watchlists` | `routes/groupWatchlistRouter.js` | `WatchlistShareController.js` | `WatchlistShare.js` |
| `/api/tmdb` | `routes/tmdbRouter.js` | `TmdbController.js` | `services/tmdbMovies.js`, `Movie.js` |
| `/api/tests` | `routes/testRouter.js` | `TestController.js` | `Test.js` (vanha esimerkki) |

Tarkemmat vastaukset ja virhekoodit: [api.md](../tekninen/api.md).

### Middleware ja asetukset

| Tiedosto | Mitä tekee |
| --- | --- |
| `middleware/requireAuth.js` | Lukee `Authorization: Bearer <token>`, tarkistaa JWT:n ja että käyttäjä on yhä olemassa → `req.userId`. Muuten 401. |
| `middleware/optionalAuth.js` | Sama, mutta ilman tokenia pyyntö jatkuu vieraana (esim. julkisen ryhmän sivu). |
| `middleware/validation.js` | `parsePositiveInt` (id:t 1–2147483647), `parsePagination` (limit/offset), `badRequest` |
| `middleware/errorHandler.js` | Kaikki virheet JSONiksi. PostgreSQL-virhekoodit → 400/409/503, rajoitteiden nimet → suomenkieliset kenttäviestit. |
| `config/auth.js` | `JWT_SECRET` (vähintään 32 merkkiä), tokenin voimassaolo 24 h, bcrypt cost 10 |

### Mallit (SQL)

| Tiedosto | Tärkeimmät funktiot |
| --- | --- |
| `models/db.js` | `pool`: yhteysasetukset `DB_*`-muuttujista, aikakatkaisu 5 s |
| `models/Movie.js` | `getMovies` (haku, genre, järjestys), `getMovieById`, `getMovieReviews`, `localIdsByTmdbIds` |
| `models/Review.js` | oma arvostelu: `findOwnReview`, `createReview`, `updateOwnReview`, `deleteOwnReview` |
| `models/User.js` | rekisteröinti ja kirjautuminen, `updateNickname`, `deleteUserAccount` (lukitsee käyttäjän ryhmät) |
| `models/Watchlist.js` | omat listat, elokuvan lisäys `movie_id`:llä tai `tmdb_id`:llä (`addTmdbMovie`, transaktio) |
| `models/WatchlistShare.js` | listan jakaminen ryhmään, ryhmän listat, kopiointi omaksi listaksi |
| `models/Group.js` | ryhmät, jäsenet, liittymispyynnöt. `withGroupLock` lukitsee ryhmän ennen jäsenyyden muutosta. |
| `models/Genre.js`, `models/Test.js` | genret, vanha esimerkkitaulu |

### TMDB (`services/`)

| Tiedosto | Mitä tekee |
| --- | --- |
| `tmdbClient.js` | HTTP-asiakas TMDB:n API:lle: `getMovie`, `searchMovies`, `discoverMovies`. Token vain palvelimella. |
| `tmdbMovies.js` | Sovelluksen käyttämät TMDB-funktiot: haku, ajankohtaiset (`trendingMovies`), elokuvan tiedot, välimuisti 10 min, virheet suomeksi |
| `tmdbValues.js` | TMDB-arvojen tarkistus (keskiarvo 0–10, äänimäärä) |
| `movieDetailsSync.js` | Käsin ajettava synkronointi: julisteet ja kuvaukset tai `--ratings-only` |
| `../scripts/tmdb-sync-movie-details.js` | Komentorivi edelliselle (`npm run tmdb:sync-movie-details`) |

Lisää: [tmdb.md](../tekninen/tmdb.md).

### Tietokantakansio (`api/db/`)

| Tiedosto | Mitä tekee |
| --- | --- |
| `migrations/001…006_*.sql` | Taulujen rakenne. Ajettua tiedostoa ei muokata. |
| `migrate.js` | `npm run db:status / db:migrate / db:seed / db:check` |
| `connection.js` | Yhteysasetukset migraatiotyökalulle ja `--confirm`-tarkistus ei-paikalliselle kannalle |
| `seeds/demo_seed.sql` | Demodata (6 elokuvaa, 3 demokäyttäjää ilman salasanaa) |
| `checks/schema_checks.sql` | Rajoitteiden ja triggerien tarkistukset, lopuksi ROLLBACK |
| `../init.sql` | Vanha Docker-esimerkin taulu `test`. **Ei ajeta Azureen.** |

## 4. Frontend

### Sivut: URL → komponentti

Reititys on tehty itse (History API) tiedostossa `src/App.jsx`, funktiossa `App`. React Routeria ei käytetä.

| URL | Komponentti | Tiedosto |
| --- | --- | --- |
| `/` | `Catalogue` (+ `TrendingMovies` ilman hakua, `TmdbResults` haun kanssa) | `src/App.jsx` |
| `/movies/:id` | `MoviePage` (+ `MyReview`, `Reviews`, `AddToWatchlist`) | `src/App.jsx` |
| `/tmdb/:tmdbId` | `TmdbMoviePage` (TMDB-elokuva, jota ei vielä ole omassa kannassa) | `src/App.jsx` |
| `/login`, `/register`, `/account` | `LoginPage`, `RegisterPage`, `AccountPage` | `src/auth/AuthPages.jsx` |
| `/watchlists`, `/watchlists/:id` | `WatchlistsPage`, `WatchlistPage` (+ `ShareListPanel`) | `src/auth/WatchlistPages.jsx` |
| `/groups` | `GroupsPage` | `src/groups/GroupsPage.jsx` |
| `/groups/:id` | `GroupPage` (+ `SharedLists`) | `src/groups/GroupPage.jsx` |
| `/groups/:id/watchlists/:listId` | `SharedListPage` | `src/groups/ListSharing.jsx` |
| muu | 404-sivu | `src/App.jsx` |

Express palauttaa tuotannossa `dist/index.html` kaikille poluille, jotka eivät ala `/api/`, joten suorat linkit
(esim. `/movies/7`) toimivat myös sivua päivitettäessä.

### Tiedostot

| Tiedosto | Sisältö |
| --- | --- |
| `main.jsx` | Käynnistää Reactin ja kääri sovelluksen `AuthProvider`-komponenttiin |
| `App.jsx` | Reititys, ylä- ja alapalkki, `useApi`-hook, `Poster`, elokuvaluettelo ja -sivu, TMDB-osat |
| `auth/AuthContext.jsx` | Kirjautunut käyttäjä (`user`), `login`, `register`, `logout`, `updateNickname`, `deleteAccount` |
| `auth/useAuth.js` | `useAuth`-hook, tokenin avain `TOKEN_KEY`, `authHeaders()`, turvallinen `?next=`-paluu |
| `auth/AuthPages.jsx` | Kirjautumis- ja rekisteröintilomakkeet, tilisivu, ylävalikon kirjautumislinkit (`AuthNav`) |
| `auth/AccountSettings.jsx` | Nimimerkin vaihto ja tilin poisto |
| `auth/WatchlistPages.jsx` | Toivelistat ja `AddToWatchlist` (elokuvan sivulla) |
| `groups/GroupsPage.jsx` | Omat ryhmät, ryhmän luonti, julkisten ryhmien haku, yksityisen ryhmän haku |
| `groups/GroupPage.jsx` | Yhden ryhmän sivu: jäsenet, liittyminen, eroaminen, ylläpito, liittymispyynnöt |
| `groups/ListSharing.jsx` | Listan jakaminen ryhmään ja ryhmän jaetut listat |
| `reviews/MyReview.jsx` | Oma arvostelu: tähdet, kommentti, muokkaus, poisto, luonnos vanhentuneen tokenin varalle |

### API-kutsut

| Tiedosto | Kutsuu |
| --- | --- |
| `App.jsx` (`useApi`) | `/api/movies`, `/api/genres`, `/api/tmdb/*` (julkiset GET-pyynnöt) |
| `auth/AuthContext.jsx` | `/api/auth/*` |
| `auth/watchlists.js` | `/api/watchlists/*` |
| `groups/groupApi.js` | `/api/groups/*`, listojen jakaminen |
| `reviews/reviewApi.js` | `/api/movies/:id/review(s)` |

Jokaisella tiedostolla on oma `axios`-instanssi samalla `baseURL`-säännöllä: tuotannossa `""` (sama domain),
kehityksessä `VITE_API_URL` tai `http://localhost:3000`. Token luetaan `localStorage`sta avaimella `token`.

### Tyylit

`index.css` (värit ja perusasetukset), `App.css` (yhteiset luokat kuten `.button`, `.message`, elokuvakortit) ja
jokaisen kansion oma CSS (`auth.css`, `account.css`, `watchlist.css`, `groups.css`, `myReview.css`).
Luokkien etuliite kertoo, mihin osaan ne kuuluvat (esim. `group-`, `wl-`, `my-review`).

## 5. Asetukset ja julkaisu

| Tiedosto | Mitä tekee |
| --- | --- |
| `.env` (ei Gitissä) / `.env.example` | Paikalliset asetukset: portit, `DB_*`, `JWT_SECRET`, `TMDB_READ_TOKEN` |
| `docker-compose.yml` | Kolme konttia: `frontend` (Vite), `backend` (Express + nodemon), `database` (PostgreSQL 18.6) |
| `Dockerfile`, `api/Dockerfile` | Frontend- ja backend-kontit |
| `vite.config.js`, `eslint.config.js` | Vite ja lint |
| `.github/workflows/azure-cinema.yml` | Push `main`iin → lint → build → zip → julkaisu Azureen (ei aja migraatioita) |

## 6. Mistä löydän…

| Kysymys | Vastaus |
| --- | --- |
| …missä token tarkistetaan? | `api/middleware/requireAuth.js` |
| …missä salasana tiivistetään? | `api/controllers/AuthController.js` (bcrypt), asetukset `api/config/auth.js` |
| …mistä virheviestit tulevat? | Backend: `api/middleware/errorHandler.js` ja controllerit. Frontend: API-tiedostot (`toError` tiedostoissa `groupApi.js` ja `reviewApi.js`, `MESSAGES` tiedostossa `AuthContext.jsx`, `call` tiedostossa `watchlists.js`). |
| …missä elokuvaluettelon haku ja järjestys tehdään? | `api/models/Movie.js`, `getMovies` ja `SORTS` |
| …miten ryhmän ylläpitäjä vaihtuu, kun ylläpitäjä eroaa? | Tietokannan trigger (migraatio 003), ks. [tietokanta.md](../tekninen/tietokanta.md#ryhmien-säännöt) |
| …miksi jaettu lista katoaa ryhmästä, kun omistaja eroaa? | Trigger migraatiossa 006 (`group_members_remove_shares`) |
| …miten TMDB-elokuva tallennetaan omaan kantaan? | `api/models/Watchlist.js`, `addTmdbMovie` (kun elokuva lisätään listalle) |
| …mistä etusivun "ajankohtaiset" tulevat? | `GET /api/tmdb/trending` → `api/services/tmdbMovies.js`, `trendingMovies` |
| …miten uusi sivu lisätään? | Uusi komponentti ja uusi ehto `App`-funktion reititykseen `src/App.jsx`:ssä |
| …miten uusi API-reitti lisätään? | Route → controller → model, reititin `api/app.js`:ään, testi `api/tests/`:iin, kuvaus `api.md`:hen |
| …miten tietokantaa muutetaan? | Uusi tiedosto `api/db/migrations/007_….sql`, ks. [migraatiot.md](../tekninen/migraatiot.md) |
| …missä testit ovat? | `api/tests/`, ks. [testaus.md](testaus.md) |
