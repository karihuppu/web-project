# Migraatiot ja demodata

Tietokannan rakennetta muutetaan SQL-migraatioilla, jotka ovat kansiossa `api/db/migrations/`. Taulut ja niiden suhteet on kuvattu [tietokantakaaviossa](tietokanta.md).

## Miten migraatiot toimivat?

- Nimeä uusi tiedosto muodossa `NNN_kuvaus.sql` ja käytä seuraavaa vapaata numeroa. Työkalu ajaa tiedostot numerojärjestyksessä.
- Työkalu ajaa jokaisen tiedoston omassa transaktiossaan. Jos ajo epäonnistuu, kyseisen tiedoston muutokset perutaan. Työkalu huolehtii `BEGIN`- ja `COMMIT`-komennoista.
- Tee korjaukset aina uudessa tiedostossa. Työkalu tallentaa ajetun tiedoston SHA-256-tarkistussumman `schema_migrations`-tauluun ja keskeyttää ajon, jos tiedosto on muuttunut.
- Paikalliset palvelinosoitteet ovat `localhost`, `127.0.0.1` ja `database`. Kun kohde on muu palvelin, kirjoittavat komennot vaativat `--confirm=<tietokannan nimi>`.
- Azuressa migraatiot ajetaan käsin. GitHub Actions julkaisee sovelluksen erikseen.

## Projektin migraatiot

| Tiedosto | Muutos |
| --- | --- |
| `001_users_movies_reviews.sql` | Käyttäjät, elokuvat, genret ja arvostelut. Arvostelut anonymisoidaan tilin poistossa. |
| `002_watchlists_groups.sql` | Toivelistat, niiden elokuvat, ryhmät ja jäsenyydet. Sisältää ryhmien ensimmäiset triggerit. |
| `003_group_admin_concurrency.sql` | Korjaa ylläpitäjän vaihdon ja tyhjän ryhmän poiston, kun jäsenyyksiä muutetaan samaan aikaan. |
| `004_private_group_requests.sql` | Lisää liittymispyynnöt ja varmistaa yksityisten ryhmien nimien yksilöllisyyden. |
| `005_watchlist_shares.sql` | Mahdollistaa toivelistan jakamisen ryhmään. |
| `006_watchlist_shares_owner_leaves.sql` | Poistaa listan jaon ryhmästä, kun listan omistajan jäsenyys päättyy. |
| `007_group_messages.sql` | Lisää ryhmän keskustelun viestit. Vain uusi taulu, joten vanha backend toimii myös migraation jälkeen. |

## Komennot

Aja komennot `api`-kansiossa. Dockerissa voit ajaa saman komennon esimerkiksi muodossa `docker compose exec backend npm run db:status`.

| Komento | Mitä se tekee |
| --- | --- |
| `npm run db:status` | Näyttää ajetut ja odottavat migraatiot. |
| `npm run db:migrate` | Ajaa odottavat migraatiot. |
| `npm run db:seed` | Lisää demodatan ja ohittaa jo olemassa olevat rivit. |
| `npm run db:check` | Testaa tietokannan rajoitteet ja triggerit ja peruu testimuutokset `ROLLBACK`-komennolla. |

Työkalu lukee yhteysasetukset `DB_*`-ympäristömuuttujista. Puuttuvat arvot luetaan projektin juuren `.env`-tiedostosta. Tarkista tulosteen `Target:`-riviltä palvelin ja tietokannan nimi ennen muutoksia. Paikallinen käynnistys on kuvattu [kehitysympäristön ohjeessa](../kehitys/kehitysymparisto.md).

## Migraatioiden ajaminen Azuressa

Tämän projektin tuotantotietokanta on `cinema_db`. Salli oman koneesi IP-osoite PostgreSQL-palvelimen *Networking*-asetuksissa, kuten DBeaver-yhteyttä varten. Jätä `mydb` ja `api/init.sql` tämän ajon ulkopuolelle. `init.sql` sisältää komennon, joka poistaa `test`-taulun.

### 1. Aseta yhteys ja tarkista kohde

Aloita projektin juuresta PowerShellissä. Aseta kaikki kuusi `DB_*`-muuttujaa, jotta paikallisen `.env`-tiedoston arvot eivät sekoitu Azure-yhteyteen. Salasana annetaan piilotettuna.

```powershell
cd api
$env:DB_HOST = '<palvelin>.postgres.database.azure.com'
$env:DB_PORT = '5432'
$env:DB_NAME = 'cinema_db'
$env:DB_USER = '<käyttäjä>'
$env:DB_SSL = 'true'
$secure = Read-Host 'cinema_db password' -AsSecureString
$env:DB_PASSWORD = [System.Net.NetworkCredential]::new('', $secure).Password

npm run db:status
```

Varmista `Target:`-riviltä, että palvelin on oikea, tietokanta on `cinema_db` ja SSL on käytössä. Katso myös, mitkä migraatiot odottavat ajoa.

### 2. Aja migraatiot ja tarkista tulos

```powershell
npm run db:migrate -- --confirm=cinema_db
```

Kun ajo onnistuu, tarkista tila ja poista yhteysasetukset PowerShell-istunnosta.

```powershell
npm run db:status
Remove-Item Env:DB_PASSWORD, Env:DB_HOST, Env:DB_PORT, Env:DB_NAME, Env:DB_USER, Env:DB_SSL
Remove-Variable secure
```

Tavoite on `0 pending`. Tarkista lopuksi, että julkaistun sovelluksen `/api/health` palauttaa `200`.

Jos uusi backend tarvitsee uuden taulun, aja migraatio ennen julkaisua silloin, kun nykyinen backend toimii myös uuden skeeman kanssa. Jos muutos rikkoo yhteensopivuuden, sovi migraation ja julkaisun järjestys tiimin kanssa ennen ajoa.

## Jos migraatio pysähtyy

### 003 – Ryhmässä ei ole ylläpitäjää

Migraatio 003 pysähtyy, jos kannassa on tyhjä ryhmä tai ryhmä, jolla on jäseniä mutta ei ylläpitäjää. Seuraava kysely näyttää molemmat tapaukset.

```sql
SELECT g.id, g.name, g.created_by, count(m.user_id) AS member_count
FROM groups g
LEFT JOIN group_members m ON m.group_id = g.id
GROUP BY g.id, g.name, g.created_by
HAVING count(*) FILTER (WHERE m.role = 'admin') = 0;
```

Jos tuloksia tulee, sopikaa tiimin kanssa, kenestä tehdään ryhmän ylläpitäjä tai poistetaanko tyhjä ryhmä. Aja migraatio uudelleen, kun tiedot on korjattu.

### 004 – Yksityisillä ryhmillä on sama nimi

Migraatio 004 pysähtyy, jos yksityisillä ryhmillä on sama nimi, kun kirjainkoko ja nimen alussa ja lopussa olevat välilyönnit jätetään huomiotta.

```sql
SELECT lower(btrim(name)) AS normalized_name,
       array_agg(id ORDER BY id) AS group_ids,
       array_agg(name ORDER BY id) AS names
FROM groups
WHERE visibility = 'private'
GROUP BY lower(btrim(name))
HAVING count(*) > 1;
```

Sovi uusi nimi ryhmän ylläpitäjän kanssa ja aja migraatio uudelleen, kun nimet on korjattu.

## Demodata

`npm run db:seed` ajaa tiedoston `api/db/seeds/demo_seed.sql`. Se lisää 9 genreä, 6 elokuvaa oikeilla TMDB-tunnisteilla, 3 demokäyttäjää, 6 arvostelua, 2 toivelistaa ja 2 ryhmää jäsenineen. Komennon voi ajaa uudelleen, sillä se ohittaa olemassa olevat rivit.

Demokäyttäjillä ei ole toimivaa salasanaa. Luo käyttöliittymässä oma testitili, jos haluat kokeilla kirjautumista. Julisteet ja TMDB-arviot täydennetään erikseen. Katso [TMDB-ohje](tmdb.md).