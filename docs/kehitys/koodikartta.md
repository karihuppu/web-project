# Koodikartta

Tämä dokumentti kertoo, mistä mikäkin löytyy. Kun etsit jotain, katso ensin luku 6 "Mistä löydän…".

## 1. Kansiot yhdellä silmäyksellä

```text
web-project/
├── src/                    React-käyttöliittymä (Vite)
│   ├── App.jsx             sivujen reititys, elokuvaluettelo, elokuvasivu, TMDB-haku
│   ├── auth/               kirjautuminen, tili, toivelistat
│   ├── groups/             ryhmät, keskustelu, jäsenten arvostelut ja jaetut listat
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

Kun haluat muuttaa sivua, aloita `src/`-kansiosta. Kun haluat muuttaa API-vastausta tai tietokantahakua, aloita `api/`-kansiosta. Alla on tavallisimmat paikat, joista muutosta kannattaa lähteä tekemään.

## Mistä aloitan?

| Mitä haluan muuttaa? | Mistä aloitan? |
| --- | --- |
| Etusivun asettelu, elokuvakortti tai juliste | [`src/App.jsx`](../../src/App.jsx). `Catalogue` näyttää valikoiman ja `Poster` julisteen. Tyylit ovat tiedostossa [`src/App.css`](../../src/App.css). |
| Oman valikoiman haku, lajittelu tai genresuodatus | [`api/models/Movie.js`](../../api/models/Movie.js), funktio `getMovies`. Pyyntö tarkistetaan ensin [`MovieController.js`](../../api/controllers/MovieController.js) -tiedostossa. |
| TMDB-tulokset, ajankohtaiset elokuvat tai ulkoisen elokuvan sivu | [`src/App.jsx`](../../src/App.jsx), komponentit `TmdbResults`, `TrendingMovies` ja `TmdbMoviePage`. Palvelimen logiikka on tiedostossa [`tmdbMovies.js`](../../api/services/tmdbMovies.js). |
| Elokuvan tietosivu ja julkiset arvostelut | [`src/App.jsx`](../../src/App.jsx), komponentit `MoviePage` ja `Reviews`. |
| Oman arvostelun tähdet, kommentti, muokkaus tai poisto | [`src/reviews/MyReview.jsx`](../../src/reviews/MyReview.jsx). API-kutsut ovat tiedostossa [`reviewApi.js`](../../src/reviews/reviewApi.js) ja SQL tiedostossa [`api/models/Review.js`](../../api/models/Review.js). |
| Kirjautumis- tai rekisteröintilomake | [`src/auth/AuthPages.jsx`](../../src/auth/AuthPages.jsx). Kirjautuneen käyttäjän tila ja kirjautumispyynnöt ovat tiedostossa [`AuthContext.jsx`](../../src/auth/AuthContext.jsx). |
| Nimimerkin vaihto tai tilin poisto | [`src/auth/AccountSettings.jsx`](../../src/auth/AccountSettings.jsx) käyttöliittymälle ja [`api/models/User.js`](../../api/models/User.js) tietokantamuutoksille. |
| Toivelista tai *Lisää listalle* -painike | [`src/auth/WatchlistPages.jsx`](../../src/auth/WatchlistPages.jsx). API-kutsut ovat tiedostossa [`watchlists.js`](../../src/auth/watchlists.js). |
| TMDB-elokuvan tallennus omaan kantaan | [`api/models/Watchlist.js`](../../api/models/Watchlist.js), funktio `addTmdbMovie`. Tallennus tehdään, kun elokuva lisätään listalle. |
| Ryhmien haku ja uuden ryhmän luonti | [`src/groups/GroupsPage.jsx`](../../src/groups/GroupsPage.jsx). |
| Ryhmän jäsenet, ylläpito ja liittymispyynnöt | [`src/groups/GroupPage.jsx`](../../src/groups/GroupPage.jsx). API-kutsut ovat tiedostossa [`groupApi.js`](../../src/groups/groupApi.js) ja tietokantalogiikka tiedostossa [`api/models/Group.js`](../../api/models/Group.js). |
| Ryhmän keskustelu | [`src/groups/GroupChat.jsx`](../../src/groups/GroupChat.jsx) hakee uudet viestit viiden sekunnin välein. Palvelimella pyyntö tarkistetaan tiedostossa [`GroupMessageController.js`](../../api/controllers/GroupMessageController.js), ja jäsenyys ja SQL ovat tiedostossa [`GroupMessage.js`](../../api/models/GroupMessage.js). |
| Ryhmän jäsenten arvostelut | [`src/groups/GroupReviews.jsx`](../../src/groups/GroupReviews.jsx). Palvelimella `groupReviews` tiedostossa [`ReviewController.js`](../../api/controllers/ReviewController.js) ja `listForGroup` tiedostossa [`Review.js`](../../api/models/Review.js). |
| Listan jakaminen, ryhmän jaetut listat tai listan kopiointi | [`src/groups/ListSharing.jsx`](../../src/groups/ListSharing.jsx). Palvelimella aloita tiedostosta [`WatchlistShareController.js`](../../api/controllers/WatchlistShareController.js) tai [`WatchlistShare.js`](../../api/models/WatchlistShare.js). |

## Kun muutos koskee useampaa tiedostoa

**Uusi sivu tai osoite.** Reititys on `App`-funktiossa tiedostossa [`src/App.jsx`](../../src/App.jsx). Se käyttää selaimen History APIa. React käynnistyy tiedostosta [`src/main.jsx`](../../src/main.jsx), jossa sovellus kääritään `AuthProvider`-komponenttiin.

**Yhteiset tyylit.** Värit ja perustyylit ovat tiedostossa [`src/index.css`](../../src/index.css). Yhteisiä nappeja ja elokuvakortteja muokataan tiedostossa `App.css`. Tilin, toivelistojen, ryhmien ja oman arvostelun tyylit löytyvät komponenttien vierestä.

**Uusi API-reitti.** Lisää osoite sopivaan tiedostoon kansiossa [`api/routes/`](../../api/routes/). Controller tarkistaa pyynnön ja muodostaa vastauksen. PostgreSQL-kyselyt ovat `api/models/`-kansiossa ja TMDB-kutsut `api/services/`-kansiossa. Jos lisäät kokonaan uuden reitittimen, kytke se tiedostoon [`api/app.js`](../../api/app.js). Käynnistys ja portti ovat tiedostossa [`api/index.js`](../../api/index.js).

Esimerkiksi `GET /api/movies/7` kulkee näin:

1. `api/app.js` ohjaa `/api/movies`-pyynnön tiedostoon `routes/movieRouter.js`.
2. Reititin kutsuu `MovieController.js`-tiedoston `getMovie`-funktiota, joka tarkistaa tunnisteen.
3. `models/Movie.js` hakee rivin funktiolla `getMovieById`. Tietokantayhteys tulee tiedostosta `models/db.js`.
4. Controller palauttaa elokuvan JSONina tai vastaa `404`, jos sitä ei löydy.

**Kirjautuminen ja virheet.** [`requireAuth.js`](../../api/middleware/requireAuth.js) tarkistaa tokenin ja käyttäjätilin. [`optionalAuth.js`](../../api/middleware/optionalAuth.js) sallii pyynnön myös vieraana, jos tokenia ei lähetetä. Yhteiset parametritarkistukset ovat tiedostossa [`validation.js`](../../api/middleware/validation.js). Jos virheviesti näkyy selaimessa eri muodossa kuin API-vastauksessa, tarkista ensin [`errorHandler.js`](../../api/middleware/errorHandler.js) ja sitten kyseisen näkymän API-kutsu.

**Tietokannan säännöt.** Ryhmän ylläpitäjä vaihtuu migraation [`003`](../../api/db/migrations/003_group_admin_concurrency.sql) triggerissä. Jaetun listan näkyvyys ryhmässä päättyy, kun listan omistajan jäsenyys poistuu. Jaon poistaa migraation [`006`](../../api/db/migrations/006_watchlist_shares_owner_leaves.sql) triggeri. Tee uudet rakennemuutokset omassa SQL-tiedostossa kansiossa `api/db/migrations/`. Katso [migraatio-ohje](../tekninen/migraatiot.md).

## Komennot, testit ja julkaisu

| Jos etsit… | Katso täältä |
| --- | --- |
| Paikalliset asetukset ja kontit | [`.env.example`](../../.env.example), [`docker-compose.yml`](../../docker-compose.yml) ja [käynnistysohje](kehitysymparisto.md). |
| Frontendin tai backendin riippuvuudet | Juuren [`package.json`](../../package.json) ja backendin [`api/package.json`](../../api/package.json). |
| Demodata tai tietokannan tarkistukset | [`demo_seed.sql`](../../api/db/seeds/demo_seed.sql) ja [`schema_checks.sql`](../../api/db/checks/schema_checks.sql). Komennot löytyvät [migraatio-ohjeesta](../tekninen/migraatiot.md). |
| TMDB:n julisteiden, kuvausten tai arvioiden päivitys | [`tmdb-sync-movie-details.js`](../../api/scripts/tmdb-sync-movie-details.js) käynnistää päivityksen. Varsinainen logiikka on tiedostossa [`movieDetailsSync.js`](../../api/services/movieDetailsSync.js). Ajo-ohje on [TMDB-dokumentissa](../tekninen/tmdb.md). |
| API-testit ja esittelyn tarkistuslista | [`api/tests/`](../../api/tests/) ja [testausohje](testaus.md). |
| Azuren julkaisu | [`.github/workflows/azure-cinema.yml`](../../.github/workflows/azure-cinema.yml) ja [arkkitehtuurikuvaus](../tekninen/arkkitehtuuri.md). |

Jos tarvitset pyynnön kentät tai vastauskoodit, katso [API-kuvaus](../tekninen/api.md).