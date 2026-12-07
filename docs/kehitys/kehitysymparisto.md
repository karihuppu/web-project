# Kehitysympäristö

Paikallisesti sovellus ajetaan Docker Composella. Se käynnistää kolme konttia: frontend (Vite), backend (Express)
ja tietokanta (PostgreSQL 18.6).

```text
Selain ──► frontend :5173 (Vite)
   └─────► backend  :3000 (Express) ──► database :5432 (PostgreSQL)
```

## 1. Ensimmäinen käynnistys

1. Asenna [Docker Desktop](https://www.docker.com/products/docker-desktop/) ja Node.js 24 (sama versio kuin konteissa ja GitHub Actionsissa).
   Käynnistä Docker Desktop ennen komentoja (tarkistus: `docker version` näyttää sekä Clientin että Serverin).
2. Kloonaa repositorio ja luo `.env` mallista:

   ```powershell
   git clone https://github.com/karihuppu/web-project.git
   cd web-project
   Copy-Item .env.example .env
   ```

   `.env.example`:n arvot toimivat paikallisesti sellaisenaan. `TMDB_READ_TOKEN` jää tyhjäksi, jos sinulla ei ole
   TMDB-tokenia: silloin oma valikoima toimii, mutta TMDB-haku näyttää virheen.
3. Käynnistä kontit:

   ```bash
   docker compose up --build
   ```

   Ensimmäinen käynnistys kestää, koska Docker lataa imaget ja asentaa riippuvuudet.
4. Luo taulut ja demodata toisessa terminaalissa:

   ```bash
   docker compose exec backend npm run db:migrate
   docker compose exec backend npm run db:seed
   ```

5. Avaa selaimessa:

   | Mitä | Osoite |
   | --- | --- |
   | Sovellus | http://localhost:5173 |
   | API | http://localhost:3000/api/movies |
   | Terveystarkistus | http://localhost:3000/api/health |

Demodatan käyttäjät (Anna, Mikko, Laura) eivät voi kirjautua. Luo itsellesi testitili rekisteröitymällä.

## 2. Päivittäinen käyttö

| Tilanne | Komento |
| --- | --- |
| Käynnistä taustalle | `docker compose up -d` |
| `git pull`in jälkeen (uusia migraatioita) | `docker compose exec backend npm run db:migrate` |
| Uusi riippuvuus `api/package.json`:ssa | `docker compose build backend` ja `docker compose up` |
| Konttien tila | `docker compose ps` (backend ja database näyttävät `healthy`) |
| Lokit | `docker compose logs -f backend` |
| Pysäytä | `docker compose down` (data säilyy) |

Lähdekoodi on liitetty kontteihin, joten muutokset näkyvät heti (Vite päivittää selaimen, nodemon käynnistää
backendin uudelleen).

**Varo `docker compose down -v`:** se poistaa tietokannan volyymin ja kaiken datan. Migraatioita varten volyymia ei
tarvitse koskaan poistaa.

## 3. Portit ja yhteydet

Kontit puhuvat toisilleen palvelun nimellä: backend ottaa yhteyden osoitteeseen `database:5432`, ei
`localhost:5432`. Omalta koneelta (esim. DBeaver tai pgAdmin) tietokanta löytyy osoitteesta
`localhost:<DB_EXPOSED_PORT>`, oletuksena `localhost:5432`, tietokanta `mydb`, käyttäjä `postgres`.

Selain hakee sivun Vitesta (5173) ja kutsuu API:a toisesta portista (3000). Siksi backendissä on `cors()`.
Tuotannossa sivu ja API ovat samassa osoitteessa, ks. [arkkitehtuuri.md](../tekninen/arkkitehtuuri.md).

## 4. Ilman Dockeria

Jos PostgreSQL on jo omalla koneella:

```powershell
npm ci
npm --prefix api ci
# .env: DB_HOST=localhost ja DB_PORT oman PostgreSQL:n portti
npm --prefix api run db:migrate
npm --prefix api run dev     # backend, http://localhost:3000
npm run dev                  # frontend toisessa terminaalissa, http://localhost:5173
```

Myös Docker-kantaa voi käyttää omalta koneelta ajetulla komennolla, kun ohitat isäntänimen:

```powershell
cd api
$env:DB_HOST = 'localhost'
$env:DB_PORT = '5432'   # sama kuin .env:n DB_EXPOSED_PORT
npm run db:status
```

## 5. Ennen PR:ää

```bash
npm run lint
npm run build
npm --prefix api test     # vaatii testikannan, ks. testaus.md
```

GitHub Actions ajaa lintin ja buildin julkaisun yhteydessä. Jos lint epäonnistuu, Azureen ei julkaista mitään.

## 6. Yleisiä ongelmia

**Docker ei vastaa.** Käynnistä Docker Desktop ja kokeile `docker version`.

**Kontti ei käynnisty.** Katso `docker compose ps` ja `docker compose logs backend` (tai `database`).

**Portti 5432 on jo käytössä.** Koneella on todennäköisesti oma PostgreSQL. Joko pysäytä se
(PowerShell: `Get-Service *postgres*` ja `Stop-Service <nimi>`, tarvittaessa järjestelmänvalvojana) tai vaihda
`.env`:ssä `DB_EXPOSED_PORT=5433` ja käynnistä kontit uudelleen. Backendin ei tarvitse muuttua, koska se käyttää
yhä osoitetta `database:5432`.

**Kirjautuminen vastaa 503.** `.env`:stä puuttuu `JWT_SECRET` tai se on alle 32 merkkiä.

**TMDB-haku näyttää virheen.** `TMDB_READ_TOKEN` puuttuu tai on väärä, ks. [tmdb.md](../tekninen/tmdb.md).

**Muutin `api/init.sql`:ää, mutta mikään ei muuttunut.** `init.sql` ajetaan vain, kun volyymi luodaan ensimmäisen
kerran. Sovelluksen taulut tulevat joka tapauksessa migraatioista, joten `init.sql`:ää ei yleensä tarvitse muuttaa.
