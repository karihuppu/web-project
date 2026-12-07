# Migraatiot ja demodata

Tietokannan rakenne muutetaan aina migraatiolla eli SQL-tiedostolla kansiossa `api/db/migrations/`.
Rakenne itse on kuvattu tiedostossa [tietokanta.md](tietokanta.md).

## 1. Periaatteet

- Tiedosto nimetään `NNN_kuvaus.sql` (esim. `007_group_messages.sql`), ja tiedostot ajetaan numerojärjestyksessä.
- Jokainen migraatio ajetaan omassa transaktiossaan: se onnistuu kokonaan tai ei ollenkaan. Siksi tiedostoon ei
  kirjoiteta `BEGIN`/`COMMIT`.
- **Ajettua tiedostoa ei saa muokata.** Työkalu tallentaa jokaisen tiedoston SHA-256-tarkistussumman tauluun
  `schema_migrations` ja pysähtyy, jos tiedosto on muuttunut. Korjaus tehdään aina uutena tiedostona.
- Jos kanta ei ole paikallinen (`localhost`, `127.0.0.1` tai `database`), kirjoittavat komennot vaativat
  lisäksi `--confirm=<tietokannan nimi>`. Näin Azureen ei kirjoiteta vahingossa.
- Azuressa migraatioita ei ajeta automaattisesti julkaisun yhteydessä. Ne ajetaan käsin (luku 4).

## 2. Migraatiot

| Tiedosto | Mitä tekee |
| --- | --- |
| `001_users_movies_reviews.sql` | `users`, `movies`, `genres`, `movie_genres`, `reviews`; arvostelujen anonymisointi tilin poistossa |
| `002_watchlists_groups.sql` | `watchlists`, `watchlist_movies`, `groups`, `group_members`; ryhmien triggerit |
| `003_group_admin_concurrency.sql` | Korjaa ryhmätriggerit rinnakkaisia muutoksia varten (ei uusia tauluja) |
| `004_private_group_requests.sql` | Yksityisen ryhmän nimen yksilöllisyys, `group_join_requests` |
| `005_watchlist_shares.sql` | `watchlist_shares`: listan jakaminen ryhmään |
| `006_watchlist_shares_owner_leaves.sql` | Trigger: jaot poistuvat, kun listan omistaja lähtee ryhmästä |

Seuraava vapaa numero on **007**.

## 3. Komennot

Komennot ajetaan kansiossa `api` (tai Dockerissa `docker compose exec backend npm run …`).

| Komento | Mitä tekee |
| --- | --- |
| `npm run db:status` | Näyttää ajetut ja odottavat migraatiot. Vain luku. |
| `npm run db:migrate` | Ajaa odottavat migraatiot |
| `npm run db:seed` | Lataa demodatan (ei kaksoiskappaleita, ei muuta olemassa olevia rivejä) |
| `npm run db:check` | Tarkistaa rajoitteet ja triggerit transaktiossa ja tekee lopuksi ROLLBACKin |

Työkalu lukee yhteystiedot samoista muuttujista kuin sovellus (`DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`,
`DB_PASSWORD`, `DB_SSL`): ensin komentorivin ympäristömuuttujat, sitten juuren `.env`. **Ensimmäinen rivi
`Target: …` kertoo, mihin kantaan olet yhteydessä. Tarkista se aina.**

Paikallinen käyttö Dockerilla: [kehitysympäristö](../kehitys/kehitysymparisto.md).

## 4. Azure (`cinema_db`)

Ennen ajoa: oman koneen IP-osoite pitää sallia PostgreSQL-palvelimen *Networking*-asetuksissa (sama asia, jota
DBeaver vaatii). Tietokantaa `mydb` ei käsitellä, eikä `api/init.sql`:ää ajeta Azureen (siinä on
`DROP TABLE IF EXISTS test`).

PowerShell, projektin juuresta. Aseta **kaikki** `DB_*`-muuttujat, muuten puuttuvat arvot luetaan paikallisesta
`.env`:stä. Salasana kysytään piilotettuna, joten se ei jää tiedostoon eikä komentohistoriaan.

```powershell
cd api
$env:DB_HOST = '<palvelin>.postgres.database.azure.com'
$env:DB_PORT = '5432'
$env:DB_NAME = 'cinema_db'
$env:DB_USER = '<käyttäjä>'
$env:DB_SSL  = 'true'
$secure = Read-Host 'cinema_db password' -AsSecureString
$env:DB_PASSWORD = [System.Net.NetworkCredential]::new('', $secure).Password

npm run db:status                              # tarkista Target-rivi ja odottavat migraatiot
npm run db:migrate -- --confirm=cinema_db
npm run db:status                              # 0 pending

Remove-Item Env:DB_PASSWORD, Env:DB_HOST, Env:DB_PORT, Env:DB_NAME, Env:DB_USER, Env:DB_SSL
```

Lopuksi tarkista sovelluksesta `https://<web-app>/api/health` (200).

**Järjestys:** jos uusi backend-versio käyttää uutta taulua, aja migraatio **ennen** kuin julkaisu menee `main`iin.
Muuten uudet reitit vastaavat 500, kunnes migraatio on ajettu.

## 5. Migraatio 003

Migraatio 003 korvaa ryhmätriggerit. Ennen kuin säännöt tiukentuvat, se tarkistaa nykyisen datan. Jos löytyy
ryhmä, jossa on jäseniä mutta ei ylläpitäjää, tai tyhjä ryhmä, migraatio pysähtyy ("Migration 003 stopped") eikä
muuta mitään. Uudessa kannassa näin ei tapahdu.

Diagnostiikka (vain luku):

```sql
-- ryhmät, joissa on jäseniä mutta ei ylläpitäjää
SELECT g.id, g.name, g.created_by,
       (SELECT count(*) FROM group_members m WHERE m.group_id = g.id) AS members
FROM groups g
WHERE EXISTS (SELECT 1 FROM group_members m WHERE m.group_id = g.id)
  AND NOT EXISTS (SELECT 1 FROM group_members m WHERE m.group_id = g.id AND m.role = 'admin');

-- tyhjät ryhmät
SELECT g.id, g.name, g.created_by, g.created_at
FROM groups g
WHERE NOT EXISTS (SELECT 1 FROM group_members m WHERE m.group_id = g.id);
```

Jos rivejä tulee, sovi tiimin kanssa, kuka ryhmän ylläpitäjäksi nimetään
(`UPDATE group_members SET role = 'admin' WHERE group_id = … AND user_id = …`) tai poistetaanko tyhjä ryhmä
(`DELETE FROM groups WHERE id = …`). Mitään ei korjata automaattisesti.

## 6. Migraatio 004

Migraatio 004 tekee yksityisen ryhmän nimestä yksilöllisen. Jos kannassa on jo kaksi samannimistä yksityistä
ryhmää, migraatio pysähtyy ("Migration 004 stopped") ja kertoo ryhmien id:t.

Diagnostiikka (vain luku):

```sql
SELECT lower(btrim(name)) AS normalized, array_agg(id ORDER BY id) AS ids, array_agg(name ORDER BY id) AS names
FROM groups
WHERE visibility = 'private'
GROUP BY lower(btrim(name))
HAVING count(*) > 1;
```

Jos rivejä tulee, sovi uusi nimi ryhmän ylläpitäjän kanssa ja nimeä yksi ryhmä uudelleen
(`UPDATE groups SET name = '…' WHERE id = …`).

## 7. Demodata

`api/db/seeds/demo_seed.sql` lisää 9 genreä, 6 elokuvaa oikeilla TMDB-tunnisteilla, 3 demokäyttäjää
(`anna.demo@example.com`, `mikko.demo@example.com`, `laura.demo@example.com`), 6 arvostelua, 2 toivelistaa ja
2 ryhmää jäsenineen.

- Seedin voi ajaa monta kertaa: olemassa olevat rivit ohitetaan.
- Demokäyttäjillä ei ole toimivaa salasanaa (`password_hash` alkaa `!`), joten niillä ei voi kirjautua.
- Seed ei sisällä julisteita eikä TMDB-arvioita. Ne haetaan komennolla `tmdb:sync-movie-details`, ks. [tmdb.md](tmdb.md).
