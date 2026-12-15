# API-rajapinta

Elokuvaillan käyttöliittymä käyttää Expressin APIa. Tuotannossa pyynnöt menevät samaan osoitteeseen kuin sivusto, esimerkiksi `/api/movies`. Kehityksessä osoite asetetaan muuttujalla `VITE_API_URL`. Oletus on `http://localhost:3000`.

Pyynnön runko ja vastaukset käyttävät JSONia. Vastauksella `204` ei ole runkoa. Kun reitti vaatii kirjautumisen, lähetä JWT otsakkeessa `Authorization: Bearer <token>`. API tarkistaa tokenin ja varmistaa, että käyttäjätili on yhä olemassa. Numeerisen tunnisteen pitää olla positiivinen kokonaisluku väliltä 1–2 147 483 647. Virheellinen tunniste palauttaa yleensä `400`.

## Palvelun tila

| Pyyntö | Vastaus |
| --- | --- |
| `GET /api/health` | `200`, jos tietokantayhteys toimii, muuten `503`. |
| `GET /api/tests` | Vanhan esimerkkitaulun tiedot. |

## Elokuvat ja genret

Julkiset reitit lukevat elokuvat sovelluksen omasta tietokannasta.

| Pyyntö | Vastaus |
| --- | --- |
| `GET /api/movies` | `200 { items, limit, offset }`. |
| `GET /api/movies/:id` | `200` ja elokuvan tiedot. Virheellinen `id` palauttaa `400`, puuttuva elokuva `404`. |
| `GET /api/genres` | Genret elokuvalistan suodatukseen. |

Elokuvalistan kaikki kyselyparametrit ovat valinnaisia.

| Parametri | Arvot | Oletus |
| --- | --- | --- |
| `q` | Haku elokuvan nimellä tai sen osalla, enintään 100 merkkiä | – |
| `genre` | Genren tunniste reitiltä `/api/genres` | – |
| `sort` | `newest`, `rating` (TMDB-keskiarvo) tai `title` | `newest` |
| `limit` | 1–50 | 20 |
| `offset` | 0 tai suurempi | 0 |

Listan elokuvan kentät ovat `id`, `tmdb_id`, `title`, `original_title`, `release_date`, `runtime_minutes`, `poster_path`, `backdrop_path`, `tmdb_vote_average`, `tmdb_vote_count` ja `genres`. Listassa `genres` sisältää genrejen nimet. Elokuvan tietosivun reitti palauttaa genret muodossa `[{ id, name }]` ja lisäksi kentät `overview` ja `review_count`, joka laskee sivuston omat arvostelut.

Julkaisupäivä on muodossa `YYYY-MM-DD`. Jos `poster_path` on saatavilla, julisteen osoite muodostetaan lisäämällä se osoitteen `https://image.tmdb.org/t/p/w500` perään.

## Arvostelut

Elokuvan arvostelut voi lukea ilman kirjautumista. Omaa arvostelua koskevat reitit vaativat tokenin. API päättelee tekijän tokenista. Käyttäjällä voi olla yksi arvostelu elokuvaa kohti.

| Pyyntö | Onnistuu | Muut vastaukset |
| --- | --- | --- |
| `GET /api/movies/:id/reviews` | `200 { items, limit, offset }` | `400` virheellinen tunniste tai sivutus, `404` elokuvaa ei löydy. |
| `POST /api/movies/:id/reviews` | `201` ja uusi arvostelu | `409` oma arvostelu on jo olemassa. |
| `GET /api/movies/:id/review` | `200 { review }`. Jos omaa arvostelua ei ole, `review` on `null`. | `404` elokuvaa ei löydy. |
| `PUT /api/movies/:id/review` | `200` ja päivitetty arvostelu | `404` elokuvaa tai omaa arvostelua ei löydy. |
| `DELETE /api/movies/:id/review` | `204` | `404` elokuvaa tai omaa arvostelua ei löydy. |

Julkisen listan sivutus toimii kuten elokuvalistassa. Hae oma arvostelu omalta reitiltään, sillä se voi olla millä tahansa julkisen listan sivulla. Arvostelun kentät ovat `id`, `rating`, `comment`, `created_at`, `updated_at` ja `author: { id, nickname }`. Jos tili on poistettu, `author` ja `comment` ovat `null`. Käyttöliittymä näyttää nimen tilalla tekstin *Poistettu käyttäjä*.

Lähetä POST- ja PUT-pyynnössä esimerkiksi `{ "rating": 5, "comment": "Hieno elokuva!" }`. `rating` on pakollinen kokonaisluku 1–5. `comment` on vapaaehtoinen merkkijono, enintään 2 000 merkkiä. Reunojen välilyönnit poistetaan ja tyhjä kommentti tallennetaan arvona `null`. Virheellinen runko palauttaa `400` ja kenttäkohtaiset virheet `fields.rating` tai `fields.comment`.

## Käyttäjätili

Kirjautuminen ja rekisteröinti palauttavat JWT:n, joka on voimassa 24 tuntia. Uloskirjautuminen poistaa tokenin selaimesta. Salasana tallennetaan bcrypt-tiivisteenä. Palvelin tarvitsee vähintään 32 merkin `JWT_SECRET`-arvon kirjautumista varten.

| Pyyntö | Runko | Onnistuu | Muut vastaukset |
| --- | --- | --- | --- |
| `POST /api/auth/register` | `{ email, nickname, password }` | `201 { token, user }` | `400` virheelliset kentät, `409` varattu sähköposti tai nimimerkki. |
| `POST /api/auth/login` | `{ email, password }` | `200 { token, user }` | `401` väärä sähköposti tai salasana. |
| `GET /api/auth/me` | – | `200 { user }` | `401` kelvoton tai puuttuva token tai poistettu tili. |
| `PATCH /api/auth/me` | `{ nickname }` | `200 { user }` | `400` virheellinen nimimerkki, `409` toisen käyttäjän nimimerkki. Molemmissa `fields.nickname`. |
| `DELETE /api/auth/me` | `{ password }` | `204` | `400` salasana puuttuu tai on väärää tyyppiä, `403` salasana on väärä, `503` tilapäinen lukitusvirhe. |

`user` sisältää kentät `id`, `email`, `nickname` ja `created_at`. Rekisteröinnissä sähköposti tallennetaan pienillä kirjaimilla, nimimerkin pituus on 3–20 merkkiä ja salasanan pituus on vähintään 8 merkkiä ja enintään 72 tavua. Demotileillä ei voi kirjautua.

`/me`-reitit vaativat tokenin. Nimimerkin muutoksessa poistetaan reunojen välilyönnit. Saman nimen tallentaminen ja pelkän kirjainkoon muuttaminen ovat sallittuja. Uusi nimi näkyy myös vanhoissa arvosteluissa.

Tilin poistopyynnön JSON-rungossa lähetetään nykyinen salasana. Salasanavirheessä vastaus sisältää kentän `fields.password`. Väärä vahvistussalasana palauttaa `403`, jotta käyttöliittymä voi pitää käyttäjän kirjautuneena. Poiston jälkeen tilin vanha token palauttaa `401`. Poiston vaikutukset listoihin, ryhmiin ja arvosteluihin on kuvattu [tietokantaohjeessa](tietokanta.md).

## TMDB

TMDB-reitit ovat julkisia. Palvelin tekee ulkoiset kutsut käyttäen `TMDB_READ_TOKEN`-muuttujaa. TMDB-tietoja pyydetään ensin suomeksi. Aikuissisältö jätetään pois. Kun tarvittavaa TMDB-yhteyttä tai tokenia ei ole, API palauttaa `503`. Oma elokuvaluettelo ja paikallisen elokuvan tiedot toimivat edelleen.

| Pyyntö | Vastaus |
| --- | --- |
| `GET /api/tmdb/search?q=<nimi tai nimen osa>&page=1` | `200 { page, total_pages, total_results, items }`. `q` on pakollinen ja 1–100 merkkiä. `page` on 1–500, oletus 1. Virheellinen kysely palauttaa `400`. |
| `GET /api/tmdb/movies/:tmdbId` | `200 { tmdb_id, local_id }`, jos elokuva on jo omassa kannassa. Muuten palautetaan TMDB-elokuvan tiedot ja `local_id: null`. Virheellinen tunniste palauttaa `400`, puuttuva elokuva `404`. |
| `GET /api/tmdb/trending` | `200 { items }`, enintään 12 elokuvaa viimeisten 30 päivän julkaisuista. Tulokset järjestetään TMDB:n suosion mukaan ja niillä on vähintään 10 ääntä. |

Haun ja ajankohtaisten elokuvien `items` sisältää kentät `tmdb_id`, `local_id`, `title`, `original_title`, `overview`, `release_date`, `poster_path`, `tmdb_vote_average` ja `tmdb_vote_count`. Ulkoisen elokuvan tietosivu palauttaa lisäksi `runtime_minutes`, `backdrop_path` ja `genres: [{ tmdb_id, name }]`. Englanninkielinen varakuvaus merkitään kentällä `overview_language: "en"`.

`local_id` vastaa oman kannan `movies.id`-tunnistetta. Kun se on saatavilla, käyttöliittymä avaa reitin `/movies/:id`. Muu TMDB-elokuva avataan reitillä `/tmdb/:tmdbId`. Hakunäkymä näyttää oman valikoiman ensin ja TMDB-tulokset sen alla. Jo näkyvät elokuvat jätetään TMDB-tuloksista pois. Genren valinta ja järjestys koskevat omaa valikoimaa. Katso [TMDB-ohje](tmdb.md).

## Toivelistat

Kaikki tämän osion reitit vaativat tokenin. Käyttäjä käsittelee omia listojaan. Toisen käyttäjän lista palauttaa `404`. Saman käyttäjän listojen nimet ovat yksilöllisiä kirjainkoosta riippumatta.

| Pyyntö | Onnistuu | Muut vastaukset |
| --- | --- | --- |
| `GET /api/watchlists` | `200 { watchlists }`, uusimmat ensin | – |
| `POST /api/watchlists` ja `{ name }` | `201 { watchlist }` | `400` nimi ei ole 1–100 merkkiä reunojen välilyöntien poiston jälkeen, `409` käyttäjällä on jo samanniminen lista. |
| `GET /api/watchlists/:id` | `200 { watchlist }`, mukana `movies` | `404` lista puuttuu tai kuuluu toiselle käyttäjälle. |
| `DELETE /api/watchlists/:id` | `204` | `404` lista puuttuu tai kuuluu toiselle käyttäjälle. |
| `POST /api/watchlists/:id/movies` ja `{ movie_id }` | `201 { item }` | `404` listaa tai elokuvaa ei löydy, `409` elokuva on jo listalla. |
| `POST /api/watchlists/:id/movies` ja `{ tmdb_id }` | `201 { item, movie_id, imported }` | `404` listaa tai TMDB-elokuvaa ei löydy, `409 { error, movie_id }` elokuva on jo listalla, `503` TMDB ei ole käytettävissä. |
| `DELETE /api/watchlists/:id/movies/:movieId` | `204` | `404` listaa tai listan elokuvaa ei löydy. |

Lista sisältää kentät `id`, `name`, `created_at` ja `updated_at`. Listauksessa mukana on `movie_count`. Yksittäisen listan `movies`-kentässä on viimeksi lisätty ensin. Elokuvan kentät ovat `id`, `tmdb_id`, `title`, `original_title`, `release_date`, `runtime_minutes`, `poster_path`, `tmdb_vote_average` ja `added_at`. Lisäyksen `item` sisältää kentät `watchlist_id`, `movie_id` ja `added_at`.

Anna lisäyksessä yksi tunniste. Virheellinen tunniste tai molemmat tunnisteet samassa pyynnössä palauttavat `400`. `movie_id` voi olla JSON-luku tai numeromerkkijono. Kun pyyntö käyttää `tmdb_id`:tä, palvelin tarkistaa ensin listan omistajan. Tarvittaessa elokuva haetaan TMDB:stä ja tallennetaan omaan kantaan listalle lisäämisen yhteydessä. Silloin `imported` on `true`. Samanaikaiset pyynnöt eivät luo elokuvasta tai listan rivistä kopioita.

## Ryhmät

Julkista ryhmää voi katsoa ilman kirjautumista. Yksityisen ryhmän tietosivu näkyy jäsenille. Jäsenyyttä muuttavat pyynnöt vaativat tokenin. Palvelin lukee käyttäjän roolin tietokannasta.

- `group` sisältää kentät `id`, `name`, `description`, `visibility`, `created_at` ja `member_count`.
- `member` sisältää kentät `id`, `nickname`, `role` ja `joined_at`.
- Ryhmän tietosivu, luonti ja liittyminen palauttavat `{ group, my_role, members }`. Oma rooli on `admin`, `member` tai `null`.

| Pyyntö | Onnistuu | Muut vastaukset |
| --- | --- | --- |
| `GET /api/groups?q=&limit=&offset=` | `200 { items, limit, offset }`, vain julkiset ryhmät, uusimmat ensin | `400` virheelliset parametrit. |
| `GET /api/groups/mine` | `200 { items }`, ryhmän tietojen lisäksi `my_role` ja `joined_at` | `401` ilman kelvollista tokenia. |
| `GET /api/groups/:id` | `200` ja ryhmän tiedot | `404` ryhmää ei löydy tai se on yksityinen ja kysyjä on ulkopuolinen, `401` lähetetty token on kelvoton. |
| `POST /api/groups` ja `{ name, description?, visibility }` | `201`, luojan rooli on `admin` | `400` virheellinen kenttä, `409` yksityisen ryhmän nimi on varattu. |
| `POST /api/groups/:id/join` | `201` uusi jäsen, `200` käyttäjä on jo jäsen | `404` ryhmä on yksityinen tai sitä ei löydy. |
| `DELETE /api/groups/:id/membership` | `204` | `404` jäsenyyttä tai ryhmää ei löydy. |
| `POST /api/groups/:id/members` ja `{ nickname }` | `201 { member }` | `400` tyhjä nimimerkki, `403` ei ylläpitäjä, `404` nimimerkkiä ei löydy, `409` käyttäjä on jo jäsen. |
| `DELETE /api/groups/:id/members/:userId` | `204` | `400` oman jäsenyyden poisto väärällä reitillä, `403` puuttuva oikeus tai kohde on ylläpitäjä, `404` jäsentä ei löydy. |

Ryhmän nimi on 2–100 merkkiä. Kuvaus on vapaaehtoinen ja enintään 1 000 merkkiä. Näkyvyys on `public` tai `private`, oletuksena `private`. Ylläpitäjä lisää jäsenen koko nimimerkillä kirjainkoosta riippumatta. Oman jäsenyyden voi päättää `/membership`-reitillä. Viimeisen ylläpitäjän lähtiessä rooli siirtyy pisimpään ryhmässä olleelle jäsenelle. Tyhjä ryhmä poistetaan.

### Ryhmän keskustelu ja jäsenten arvostelut

Nämä reitit ovat vain ryhmän jäsenille, myös julkisessa ryhmässä. Jäsenyys tarkistetaan jokaisessa pyynnössä.

| Pyyntö | Onnistuu | Virheet |
| --- | --- | --- |
| `GET /api/groups/:id/messages?before=&after=&limit=` | `200 { items, has_more }`, vanhin viesti ensin | `400` virheellinen parametri tai sekä `before` että `after`. |
| `POST /api/groups/:id/messages` ja `{ body }` | `201` ja viesti | `400` tyhjä tai yli 2 000 merkin viesti. |
| `GET /api/groups/:id/reviews?limit=&offset=` | `200 { items, limit, offset }`, uusin ensin | `400` virheelliset parametrit. |

Kaikissa kolmessa: `401` ilman kelvollista tokenia, `403` julkisen ryhmän ulkopuolinen, `404` ryhmää ei löydy tai yksityisen ryhmän ulkopuolinen.

Viestin kentät ovat `id`, `group_id`, `body`, `created_at` ja `author: { id, nickname }`. `author` on `null`, jos kirjoittajan tili on poistettu. Kirjoittaja luetaan aina tokenista, joten rungon muut kentät eivät vaikuta.

Ilman parametreja vastaus sisältää viimeiset 30 viestiä (`limit` 1–50). `before=<id>` hakee sitä vanhemmat viestit ja `after=<id>` uudemmat. `has_more` kertoo, onko samassa suunnassa lisää viestejä. Käyttöliittymä kysyy uusia viestejä `after`-parametrilla viiden sekunnin välein.

Arvostelun kentät ovat `id`, `rating`, `comment`, `created_at`, `updated_at`, `author: { id, nickname }` ja `movie: { id, title, poster_path }`. Mukana ovat vain nykyisten jäsenten arvostelut.

### Yksityisen ryhmän haku ja liittymispyynnöt

Haku vaatii kirjautumisen ja koko ryhmän nimen. Kirjainkoko ja reunojen välilyönnit jätetään huomiotta. Hakutulos näyttää ryhmän nimen ja kysyjän oman tilanteen. Jatkopyynnöissä käytetään ryhmän tunnistetta.

| Pyyntö | Onnistuu | Muut vastaukset |
| --- | --- | --- |
| `GET /api/groups/private?name=<koko nimi>` | `200 { match }`. Osuma sisältää `id`, `name`, `visibility`, `my_role` ja `request_status`. Ilman osumaa `match: null`. | `400` tyhjä tai liian pitkä nimi. |
| `POST /api/groups/:id/requests` | `201 { request }` uudelle pyynnölle, `200 { request }` jo odottavalle pyynnölle | `400` julkinen ryhmä, `404` ryhmää ei löydy, `409` käyttäjä on jo jäsen. |
| `GET /api/groups/:id/requests` | `200 { items }`, odottavat pyynnöt vanhimmasta alkaen. Rivillä `id`, `created_at` ja `user: { id, nickname }`. | `403` tavallinen jäsen, `404` yksityisen ryhmän ulkopuolinen. |
| `POST /api/groups/:id/requests/:requestId/approve` | `200 { status: "approved", member }` | `403` tavallinen jäsen, `404` pyyntöä ei löydy tästä ryhmästä tai kysyjä on yksityisen ryhmän ulkopuolinen, `409` pyyntö on jo käsitelty. |
| `POST /api/groups/:id/requests/:requestId/reject` | `200 { status: "rejected" }` | Samat virheet kuin hyväksynnässä. |

`request` sisältää kentät `id`, `status`, `created_at` ja `decided_at`. Tila on `pending`, `approved` tai `rejected`. Haussa `request_status` voi olla myös `null`. Käyttäjällä voi olla yksi odottava pyyntö ryhmää kohti. Hylkäyksen jälkeen voi lähettää uuden pyynnön.

Vain ryhmän ylläpitäjä voi listata ja käsitellä odottavat pyynnöt. Hyväksyminen ja jäsenen lisääminen tehdään samassa transaktiossa. Jos ylläpitäjä lisää käyttäjän nimimerkillä, hänen avoin pyyntönsä merkitään hyväksytyksi.

## Jaetut toivelistat

Oman listan voi jakaa ryhmään, jonka jäsen on. Ryhmän sivulla näkyy jaetun listan nykyinen sisältö. Julkisessa ryhmässä listat näkyvät kaikille ja yksityisessä vain jäsenille. Jakaminen, jaon poistaminen ja kopiointi vaativat kirjautumisen.

| Pyyntö | Onnistuu | Muut vastaukset |
| --- | --- | --- |
| `GET /api/watchlists/:id/shares` | `200 { shares }`. Ryhmien kentät ovat `id`, `name`, `visibility` ja `shared_at`. Vaatii kirjautumisen. | `404` omaa listaa ei löydy. |
| `POST /api/watchlists/:id/shares` ja `{ group_id }` | `201 { share: { watchlist_id, group_id, shared_at } }` | `403` käyttäjä ei ole julkisen ryhmän jäsen, `404` listaa tai ryhmää ei löydy tai yksityinen ryhmä on suljettu käyttäjältä, `409` lista on jo jaettu ryhmään. |
| `DELETE /api/watchlists/:id/shares/:groupId` | `204` | `404` jakoa ei löydy. |
| `GET /api/groups/:groupId/watchlists` | `200 { watchlists }`. Kentät ovat `id`, `name`, `shared_at`, `owner: { id, nickname }` ja `movie_count`. | `404` ryhmää ei voi avata. |
| `GET /api/groups/:groupId/watchlists/:id` | `200 { watchlist }`, mukana `movies` | `404` ryhmää tai jaettua listaa ei voi avata. |
| `POST /api/groups/:groupId/watchlists/:id/copy` | `201 { watchlist }`. Nimen loppuun lisätään ` (kopio)`. | `404` ryhmää tai jaettua listaa ei voi avata, `409` samanniminen oma lista on jo olemassa. |

Ryhmään jaettujen listojen GET-pyynnöissä token on valinnainen julkisissa ryhmissä. Kun omistajan jäsenyys päättyy, jako poistuu ryhmästä. Tallennettu kopio on käyttäjän oma lista ja säilyy, vaikka jako tai alkuperäinen lista poistetaan.

## Virheet

Virheen tiedot ovat `error`-kentässä. Lomakevirheessä mukana voi olla `fields`, jonka viestit voi näyttää kenttien vieressä. Tietokannan rajoite voi näkyä kentässä `constraint`.

```json
{
  "error": {
    "message": "Resource already exists",
    "status": 409,
    "constraint": "users_email_lower_uq",
    "fields": {
      "email": "Tällä sähköpostilla on jo tili."
    }
  }
}
```

| Status | Tavallinen syy |
| --- | --- |
| `400` | Virheellinen tunniste, parametri tai lomakkeen kenttä. Tietokannan `CHECK`- tai `NOT NULL`-rajoite voi myös palauttaa tämän. |
| `401` | Kirjautumistiedot ovat väärät. Suojatulla reitillä token voi puuttua, olla kelvoton tai kuulua poistetulle tilille. |
| `403` | Käyttäjältä puuttuu oikeus ryhmän toimintoon tai tilin poiston vahvistussalasana on väärä. |
| `404` | Kohdetta ei löydy tai se ei kuulu käyttäjälle tai ole hänen nähtävissään. |
| `409` | Kohde on jo olemassa tai tietokanta estää käytössä olevan rivin poistamisen. |
| `500` | Palvelinvirhe. Tarkemmat tiedot löytyvät palvelimen lokista. |
| `503` | Tarvittava palvelu ei ole käytettävissä, kirjautumisen asetukset puuttuvat tai tilapäinen tietokannan lukitus esti pyynnön. |

## Testaus

API:n integraatiotestien ajo on kuvattu [testausohjeessa](../kehitys/testaus.md). Käytä testejä varten erillistä PostgreSQL-tietokantaa.
