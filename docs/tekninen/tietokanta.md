# Tietokanta

Tietokanta on PostgreSQL 18. Rakenne syntyy migraatioista `api/db/migrations/001…006`. Kaavio on piirretty
migraatioiden perusteella. Migraatioiden ajaminen: [migraatiot.md](migraatiot.md).

## 1. ERD

```mermaid
erDiagram
    users |o--o{ reviews : "kirjoittaa (SET NULL)"
    movies ||--o{ reviews : "saa (RESTRICT)"
    movies ||--o{ movie_genres : "kuuluu (CASCADE)"
    genres ||--o{ movie_genres : "luokittelee (CASCADE)"
    users ||--o{ watchlists : "omistaa (CASCADE)"
    watchlists ||--o{ watchlist_movies : "sisältää (CASCADE)"
    movies ||--o{ watchlist_movies : "on listalla (RESTRICT)"
    watchlists ||--o{ watchlist_shares : "jaettu (CASCADE)"
    groups ||--o{ watchlist_shares : "näkee (CASCADE)"
    users |o--o{ groups : "loi (SET NULL)"
    groups ||--o{ group_members : "jäsenet (CASCADE)"
    users ||--o{ group_members : "jäsenyydet (CASCADE)"
    groups ||--o{ group_join_requests : "pyynnöt (CASCADE)"
    users ||--o{ group_join_requests : "pyytää (CASCADE)"
    users |o--o{ group_join_requests : "käsitteli (SET NULL)"

    users {
        int id PK
        text email UK "lower(email) uniikki"
        text nickname UK "lower(nickname) uniikki"
        text password_hash "vain bcrypt-tiiviste"
        timestamptz created_at
        timestamptz updated_at
    }
    movies {
        int id PK
        int tmdb_id UK "TMDB:n tunniste"
        text title
        text original_title "NULL sallittu"
        text overview "NULL sallittu"
        date release_date "NULL sallittu"
        smallint runtime_minutes "NULL sallittu"
        text poster_path "esim. /abc.jpg, NULL sallittu"
        text backdrop_path "NULL sallittu"
        numeric tmdb_vote_average "0-10, NULL sallittu"
        int tmdb_vote_count "NULL sallittu"
        timestamptz tmdb_synced_at "NULL sallittu"
        timestamptz created_at
        timestamptz updated_at
    }
    genres {
        int id PK
        int tmdb_id UK "TMDB:n genretunniste"
        text name
    }
    movie_genres {
        int movie_id PK, FK
        int genre_id PK, FK
    }
    reviews {
        int id PK
        int user_id FK "NULL vain poistetulla käyttäjällä"
        int movie_id FK
        smallint rating "1-5"
        text comment "NULL tai 1-2000 merkkiä"
        timestamptz author_deleted_at "NULL sallittu"
        timestamptz created_at
        timestamptz updated_at
    }
    watchlists {
        int id PK
        int user_id FK
        text name "1-100, uniikki käyttäjälle"
        timestamptz created_at
        timestamptz updated_at
    }
    watchlist_movies {
        int watchlist_id PK, FK
        int movie_id PK, FK
        timestamptz added_at
    }
    watchlist_shares {
        int watchlist_id PK, FK
        int group_id PK, FK
        timestamptz shared_at
    }
    groups {
        int id PK
        text name "2-100"
        text description "NULL tai max 1000"
        text visibility "public tai private"
        int created_by FK "NULL sallittu"
        timestamptz created_at
        timestamptz updated_at
    }
    group_members {
        int group_id PK, FK
        int user_id PK, FK
        text role "admin tai member"
        timestamptz joined_at
    }
    group_join_requests {
        int id PK
        int group_id FK
        int user_id FK
        text status "pending, approved tai rejected"
        timestamptz created_at
        timestamptz decided_at "NULL vain odottavalla"
        int decided_by FK "NULL sallittu"
    }
```

Merkinnät: `||` = täsmälleen yksi, `|o` = nolla tai yksi, `o{` = nolla tai useampi. Suluissa on poistosääntö eli
se, mitä riville tapahtuu, kun rivi, johon se viittaa, poistetaan. Kaikki pääavaimet ovat
`INTEGER GENERATED ALWAYS AS IDENTITY` (paitsi liitostaulujen yhdistelmäavaimet), ja kaikki sarakkeet ovat
`NOT NULL`, ellei kaaviossa lue "NULL sallittu".

## 2. Taulut lyhyesti

| Taulu | Tarkoitus | Vaatimus |
| --- | --- | --- |
| `users` | Käyttäjätili | FR-04 |
| `movies` | Elokuva: oma `id` ja TMDB:n `tmdb_id` sekä TMDB:stä tallennetut tiedot | FR-01–FR-03 |
| `genres`, `movie_genres` | Genret ja elokuvien genret | FR-09 |
| `reviews` | Tähtiarvio ja kommentti | FR-06 |
| `watchlists`, `watchlist_movies` | Käyttäjän toivelistat ja niiden elokuvat | FR-05 |
| `watchlist_shares` | Mihin ryhmiin lista on jaettu | FR-10 |
| `groups`, `group_members` | Ryhmät, jäsenet ja rooli | FR-07 |
| `group_join_requests` | Liittymispyynnöt yksityiseen ryhmään | FR-13 |
| `schema_migrations` | Migraatiotyökalun historia (ei osa sovellusta) | – |
| `test` | Vanha esimerkkitaulu (`/api/tests`) | – |

**`movies.id` ja `movies.tmdb_id` ovat eri asioita.** Arvostelut ja listat viittaavat omaan `id`:hen. Osoite
`/movies/:id` käyttää omaa id:tä ja `/tmdb/:tmdbId` TMDB:n id:tä.

**Kaksi eri arvosanaa:** `reviews.rating` on käyttäjän oma arvio 1–5, `movies.tmdb_vote_average` on TMDB:n
keskiarvo 0–10. Sivusto näyttää TMDB:n keskiarvon.

## 3. Säännöt

### Yksilöllisyys

- Sähköposti ja nimimerkki ovat yksilöllisiä kirjainkoosta riippumatta (`lower(email)`, `lower(nickname)`).
- Saman käyttäjän listoilla on eri nimet (`watchlists (user_id, lower(name))`).
- Sama elokuva on listalla vain kerran, sama käyttäjä ryhmässä vain kerran, sama lista ryhmässä vain kerran.
- Yhdellä käyttäjällä on yksi arvostelu per elokuva (`reviews_user_movie_uq`).
- Yksityisen ryhmän nimi on yksilöllinen (`lower(btrim(name))`). Julkisilla ryhmillä voi olla sama nimi.
- Elokuva on kannassa vain kerran per TMDB-tunniste (`movies_tmdb_id_uq`). Tämä estää kaksoiskappaleet, kun kaksi
  käyttäjää lisää saman TMDB-elokuvan yhtä aikaa.

### Mitä poistuu, kun jotain poistetaan

| Poistetaan | Poistuu mukana (CASCADE) | Muuttuu NULLiksi (SET NULL) | Estää poiston (RESTRICT) |
| --- | --- | --- | --- |
| käyttäjä | listat (ja niiden rivit ja jaot), jäsenyydet, liittymispyynnöt | `reviews.user_id`, `groups.created_by`, `group_join_requests.decided_by` | – |
| elokuva | genrelinkit | – | arvostelut, listojen rivit |
| lista | listan rivit, jaot ryhmiin | – | – |
| ryhmä | jäsenyydet, pyynnöt, jaot | – | – |

`RESTRICT`-virheen koodi on `23001`, ja API vastaa siihen 409.

### Arvostelut tilin poiston jälkeen

1. Trigger `users_anonymize_reviews` asettaa käyttäjän arvosteluihin `comment = NULL` ja `author_deleted_at = now()`.
2. Viiteavain asettaa `user_id = NULL`.
3. Rajoite `reviews_author_chk` sallii rivin ilman käyttäjää vain tässä tilanteessa. Uutta arvostelua ilman
   käyttäjää ei voi tallentaa.

Tulos: tähdet jäävät, kommentti häviää, ja API näyttää tekijäksi `author: null` ("Poistettu käyttäjä").

### Ryhmien säännöt

Nämä säännöt on tehty triggereillä (migraatiot 002–004 ja 006), joten ne pätevät aina, myös tilin poistossa ja
jos dataa muutetaan käsin:

1. **Luoja on ylläpitäjä.** `groups_add_creator_as_admin` lisää luojan jäseneksi roolilla `admin`. Backend tekee
   vain `INSERT INTO groups (…, created_by)`. Älä lisää luojaa itse, koska se antaisi virheen 23505.
2. **Ryhmällä on aina ylläpitäjä.** `group_members_keep_admin`: kun viimeinen ylläpitäjä lähtee, pisimpään ollut
   jäsen (`joined_at`, tasatilanteessa pienempi `user_id`) nousee ylläpitäjäksi. Viimeistä ylläpitäjää ei voi
   alentaa (virhe 23514).
3. **Tyhjä ryhmä poistetaan.** Kun viimeinen jäsen lähtee, sama trigger poistaa ryhmän.
4. **Jäsenyyttä ei siirretä.** `group_members_keys_fixed` estää `group_id`:n tai `user_id`:n muuttamisen.
5. **Pyyntö sulkeutuu itsestään.** `group_members_close_join_request` merkitsee odottavan liittymispyynnön
   hyväksytyksi, kun käyttäjästä tulee jäsen millä tahansa tavalla.
6. **Jako poistuu, kun omistaja lähtee.** `group_members_remove_shares` (migraatio 006) poistaa käyttäjän listojen
   jaot ryhmästä, kun hänen jäsenyytensä poistuu.

### Lukitus ja rinnakkaisuus

Kaksi käyttäjää voi muuttaa samaa ryhmää yhtä aikaa (esim. kaksi viimeistä jäsentä eroaa samalla sekunnilla).
Siksi:

- Kaikki käyttää PostgreSQL:n oletuseristystasoa **READ COMMITTED**. Muilla tasoilla ryhmätrigger keskeyttää
  transaktion (40001).
- **Lukitusjärjestys on `groups` → `users` → `group_members`.** Backendissä tämä on valmiina funktiossa
  `withGroupLock` (`api/models/Group.js`): se lukitsee ryhmän rivin, ja oikeus (onko ylläpitäjä, onko jäsen)
  tarkistetaan saman transaktion sisällä lukon jälkeen.
- Jos lukitaan useita ryhmiä, se tehdään `id`-järjestyksessä (kuten tilin poistossa `api/models/User.js`).
- Hitaat asiat (bcrypt, TMDB-kutsut) tehdään ennen transaktiota, jotta yhteys ei ole turhaan varattuna.
- Deadlock (40P01), serialisointivirhe (40001) ja lukon aikakatkaisu (55P03) muuttuvat API:ssa vastaukseksi 503,
  ja käyttäjä voi yrittää uudelleen.

Rinnakkaiset tilanteet on testattu kahdella tietokantayhteydellä tiedostossa `api/tests/concurrency.test.js`.

## 4. Indeksit

| Indeksi | Mihin sitä käytetään |
| --- | --- |
| `movies_release_date_idx` | elokuvaluettelo uusimmasta alkaen |
| `movies_tmdb_id_uq` | elokuvan haku TMDB-tunnisteella |
| `movie_genres_genre_id_idx` | genre-suodatus |
| `reviews_movie_created_idx` | elokuvan arvostelut uusimmasta alkaen |
| `reviews_user_movie_uq` | oma arvostelu, yksi per elokuva |
| `watchlists_user_name_uq` | käyttäjän listat |
| `watchlist_movies_movie_id_idx` | RESTRICT-tarkistus elokuvaa poistettaessa |
| `watchlist_shares_group_id_idx` | ryhmän jaetut listat |
| `group_members_user_id_idx` | käyttäjän ryhmät |
| `groups_private_name_uq` | yksityisen ryhmän haku koko nimellä |
| `group_join_requests_pending_uq` | yksi odottava pyyntö per ryhmä ja käyttäjä |

Nimihaku omasta kannasta (`ILIKE '%…%'`) ei käytä indeksiä. Pienellä datamäärällä se riittää.

## 5. Muuta

- Ajat ovat `TIMESTAMPTZ` (tallennetaan UTC:nä), julkaisupäivä on `DATE`.
- `updated_at` päivitetään backendin `UPDATE`-lauseessa (`updated_at = now()`), triggeriä sille ei ole.
- API palauttaa `release_date`:n tekstinä `YYYY-MM-DD` ja `tmdb_vote_average`:n numerona.
