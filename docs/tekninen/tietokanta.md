# Tietokanta

Elokuvailta käyttää PostgreSQL 18:aa. Tietokantaan tallennetaan käyttäjätilit, elokuvat, arvostelut, toivelistat ja ryhmät. Rakenne määritellään kansiossa `api/db/migrations/` migraatioissa 001–007. Katso [migraatioiden ajo-ohje](migraatiot.md).

## Tietokantakaavio

Kaaviossa näkyvät sovelluksen taulut, niiden avaimet ja tärkeimmät kentät. `PK` tarkoittaa pääavainta ja `FK` viiteavainta. Merkintä `||` tarkoittaa yhtä, `|o` nollaa tai yhtä ja `o{` nollaa tai useampaa.

```mermaid
erDiagram
    users |o--o{ reviews : "kirjoittaa"
    movies ||--o{ reviews : "saa arvosteluja"
    movies ||--o{ movie_genres : "luokitellaan"
    genres ||--o{ movie_genres : "luokittelee"
    users ||--o{ watchlists : "omistaa"
    watchlists ||--o{ watchlist_movies : "sisältää"
    movies ||--o{ watchlist_movies : "on listalla"
    watchlists ||--o{ watchlist_shares : "jaetaan"
    groups ||--o{ watchlist_shares : "vastaanottaa jaon"
    users |o--o{ groups : "luo"
    groups ||--o{ group_members : "sisältää jäsenen"
    users ||--o{ group_members : "on jäsenenä"
    groups ||--o{ group_join_requests : "saa liittymispyynnön"
    users ||--o{ group_join_requests : "lähettää pyynnön"
    users |o--o{ group_join_requests : "käsittelee pyynnön"
    groups ||--o{ group_messages : "sisältää viestin"
    users |o--o{ group_messages : "kirjoittaa viestin"

    users {
        int id PK
        text email
        text nickname
        text password_hash
    }
    movies {
        int id PK
        int tmdb_id UK
        text title
        date release_date
        text poster_path
        numeric tmdb_vote_average
        int tmdb_vote_count
    }
    genres {
        int id PK
        int tmdb_id UK
        text name
    }
    movie_genres {
        int movie_id PK, FK
        int genre_id PK, FK
    }
    reviews {
        int id PK
        int user_id FK "voi olla NULL"
        int movie_id FK
        smallint rating
        text comment
        timestamptz author_deleted_at
    }
    watchlists {
        int id PK
        int user_id FK
        text name
    }
    watchlist_movies {
        int watchlist_id PK, FK
        int movie_id PK, FK
    }
    watchlist_shares {
        int watchlist_id PK, FK
        int group_id PK, FK
    }
    groups {
        int id PK
        text name
        text visibility
        int created_by FK "voi olla NULL"
    }
    group_members {
        int group_id PK, FK
        int user_id PK, FK
        text role
        timestamptz joined_at
    }
    group_join_requests {
        int id PK
        int group_id FK
        int user_id FK
        text status
        int decided_by FK "voi olla NULL"
        timestamptz decided_at
    }
    group_messages {
        int id PK
        int group_id FK
        int user_id FK "voi olla NULL"
        text body
        timestamptz created_at
    }
```

Migraatiotyökalu tallentaa ajohistorian `schema_migrations`-tauluun. Vanhaa `test`-taulua käyttää reitti `/api/tests`.

## Elokuvat, arvostelut ja toivelistat

Elokuvalla on sovelluksen oma tunniste `movies.id` ja TMDB:n tunniste `movies.tmdb_id`. Arvostelut ja toivelistat viittaavat omaan tunnisteeseen. Myös `/movies/:id` käyttää sitä. Reitillä `/tmdb/:tmdbId` käytetään TMDB:n tunnistetta. Uniikki `tmdb_id` estää saman elokuvan tallentamisen kahdesti myös silloin, kun kaksi käyttäjää lisää sen samaan aikaan.

Yhdellä käyttäjällä voi olla yksi arvostelu elokuvaa kohti. Oma tähtiarvio on 1–5, ja kommentin voi jättää tyhjäksi. Kommentin enimmäispituus on 2 000 merkkiä. Elokuvakortilla näkyvä TMDB-keskiarvo on asteikolla 0–10.

Käyttäjän sähköposti ja nimimerkki ovat yksilöllisiä kirjainkoosta riippumatta. Salasanasta tallennetaan bcrypt-tiiviste. Myös saman käyttäjän toivelistojen nimien on oltava erilaiset kirjainkoosta riippumatta. Yhdistelmäavaimet estävät saman elokuvan lisäämisen listalle kahdesti ja saman listan jakamisen samaan ryhmään kahdesti.

## Ryhmät ja jäsenyydet

- Ryhmän luoja lisätään jäseneksi roolilla `admin`. Muut jäsenet saavat roolin `member`. Käyttäjällä voi olla vain yksi jäsenyys samassa ryhmässä.
- Jos viimeinen ylläpitäjä lähtee, pisimpään ryhmässä ollut jäsen saa ylläpitäjän roolin. Jos liittymisajat ovat samat, pienempi `user_id` ratkaisee. Viimeistä ylläpitäjää ei voi alentaa jäseneksi. Kun viimeinen jäsen lähtee, ryhmä poistetaan.
- Yksityisen ryhmän nimi on yksilöllinen, kun kirjainkoko ja nimen alussa ja lopussa olevat välilyönnit jätetään huomiotta. Käyttäjällä voi olla vain yksi odottava liittymispyyntö samaan ryhmään. Jos hänestä tulee jäsen esimerkiksi ylläpitäjän lisäämänä, odottava pyyntö merkitään hyväksytyksi.
- Kun jäsenyys poistuu, migraation 006 triggeri poistaa kyseisen käyttäjän listojen jaot ryhmästä. Käyttäjän omat listat ja muiden tallentamat kopiot säilyvät.

## Ryhmän viestit

Ryhmän keskustelu on taulussa `group_messages`. Viestissä on 1–2 000 merkkiä, eikä se saa olla tyhjä. Viesti viittaa käyttäjään eikä jäsenyyteen, joten ryhmästä eronneen viestit jäävät keskusteluun.

Viestit järjestetään `id`:n mukaan. Backend lukitsee ryhmän rivin ennen viestin tallentamista, joten saman ryhmän viestit tallentuvat yksi kerrallaan ja myöhemmin tallennetulla viestillä on aina suurempi `id`. Siksi uudet viestit voi hakea ehdolla "`id` suurempi kuin viimeksi nähty", eikä yhtään viestiä jää väliin. Indeksi `(group_id, id)` tukee tätä hakua.

## Mitä poistossa tapahtuu?

| Poistettava tieto | Vaikutus |
| --- | --- |
| Käyttäjä | Omat listat sisältöineen ja jakoineen, jäsenyydet ja käyttäjän lähettämät liittymispyynnöt poistuvat. Ryhmiin kirjoitetut viestit säilyvät, mutta kirjoittajaksi tulee `NULL`. Viite ryhmän luojaan tai liittymispyynnön käsittelijään muuttuu tarvittaessa arvoksi `NULL`. |
| Elokuva | Genrelinkit poistuvat mukana. Jos elokuvalla on arvosteluja tai se on jonkun listalla, tietokanta estää poiston (`RESTRICT`). |
| Toivelista | Listan elokuvat poistuvat kyseiseltä listalta ja sen jaot ryhmiin poistuvat. |
| Ryhmä | Jäsenyydet, liittymispyynnöt, viestit ja ryhmään tehdyt listojen jaot poistuvat. |

Tilin poiston yhteydessä `users_anonymize_reviews`-triggeri poistaa arvostelujen kommentit ja tallentaa ajan kenttään `author_deleted_at`. Viite käyttäjään muuttuu arvoksi `NULL`, mutta tähdet jäävät talteen. Käyttöliittymä näyttää tekijän kohdalla tekstin *Poistettu käyttäjä*. Sama teksti näkyy ryhmän viesteissä, mutta viestin sisältöä ei poisteta, jotta keskustelu pysyy ymmärrettävänä. Tilin poistosivu kertoo tämän käyttäjälle.

## Samanaikaiset muutokset

Esimerkiksi ryhmästä lähteminen ja jäsenen poistaminen voivat osua samaan aikaan. Backendin `withGroupLock` lukitsee ensin ryhmän rivin ja tarkistaa käyttäjän oikeudet saman transaktion aikana. Lukitusjärjestys on `groups` → `users` → `group_members`. Jos tilin poistossa lukitaan useita ryhmiä, ne käsitellään `id`-järjestyksessä.

Ryhmien ylläpitäjäsääntöä valvova triggeri edellyttää PostgreSQL:n oletuseristystasoa `READ COMMITTED`. Samanaikaisia muutoksia testataan kahdella tietokantayhteydellä tiedostossa `api/tests/concurrency.test.js`.

## Haku ja tietotyypit

Indeksejä käytetään muun muassa elokuvien järjestämiseen julkaisupäivän mukaan, genresuodatukseen, elokuvan arvostelujen hakuun sekä käyttäjän ryhmien ja ryhmän jaettujen listojen hakemiseen. Paikallinen nimihaku käyttää ehtoa `ILIKE '%…%'` ilman sille tarkoitettua indeksiä.

Aikaleimat ovat tyyppiä `TIMESTAMPTZ`. Elokuvan julkaisupäivä on `DATE`, ja API palauttaa sen muodossa `YYYY-MM-DD`. TMDB-keskiarvo palautetaan numerona. Backend päivittää `updated_at`-kentän päivityskyselyissä.