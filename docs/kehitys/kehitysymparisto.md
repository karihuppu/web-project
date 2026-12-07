# Kehitysympäristö

Paikallinen sovellus käynnistetään Docker Composella. Se käynnistää Viten, Expressin ja PostgreSQL:n.

## Ensimmäinen käynnistys

Käynnistä [Docker Desktop](https://www.docker.com/products/docker-desktop/). Aja sitten PowerShellissä:

```powershell
git clone https://github.com/karihuppu/web-project.git
cd web-project
Copy-Item .env.example .env
docker compose up --build
```

`.env.example` sisältää paikallisen kehityksen oletusasetukset. Selaa omaa elokuvavalikoimaa myös ilman TMDB-tokenia. Jos haluat käyttää TMDB-hakua, lisää token [TMDB-ohjeen](../tekninen/tmdb.md) mukaan.

Avaa toinen terminaali projektin juuressa ja luo taulut sekä demodata:

```bash
docker compose exec backend npm run db:migrate
docker compose exec backend npm run db:seed
```

- **Sovellus** [localhost:5173](http://localhost:5173)
- **API** [localhost:3000/api/movies](http://localhost:3000/api/movies)
- **Terveystarkistus** [localhost:3000/api/health](http://localhost:3000/api/health)

Luo oma testitili rekisteröitymällä. Demokäyttäjillä ei voi kirjautua.

## Päivittäinen käyttö

| Tilanne | Komento |
| --- | --- |
| Käynnistä taustalle | `docker compose up -d` |
| Aja uudet migraatiot `git pull`in jälkeen | `docker compose exec backend npm run db:migrate` |
| Backendin riippuvuudet muuttuivat | `docker compose up --build backend` |
| Tarkista konttien tila | `docker compose ps` |
| Seuraa backendin lokia | `docker compose logs -f backend` |
| Pysäytä kontit ja säilytä data | `docker compose down` |

Vite päivittää sivun ja nodemon käynnistää backendin uudelleen, kun lähdekoodi muuttuu. **`docker compose down -v` poistaa paikallisen tietokannan datan.** Tavalliseen pysäytykseen riittää `docker compose down`.

## Tietokantayhteys omalta koneelta

Backend käyttää Dockerin sisällä osoitetta `database:5432`. DBeaver, pgAdmin ja omalta koneelta ajettavat komennot käyttävät osoitetta `localhost:5432` tai `.env`-tiedoston `DB_EXPOSED_PORT`-arvoa. Paikallinen oletustietokanta on `mydb` ja käyttäjä `postgres`.

Jos portti `5432` on jo käytössä, aseta `.env`-tiedostoon `DB_EXPOSED_PORT=5433` ja aja `docker compose up -d`. Käytä omalta koneelta porttia `5433`. Dockerin sisällä backend käyttää edelleen osoitetta `database:5432`.

## Käynnistys ilman Dockeria

Tarvitset Node.js 24:n ja käynnissä olevan PostgreSQL-tietokannan. Aseta `.env`-tiedostoon `DB_HOST=localhost` sekä tietokannan portti, nimi ja tunnukset. Aja projektin juuressa:

```bash
npm ci
npm --prefix api ci
npm --prefix api run db:migrate
npm --prefix api run dev
```

Käynnistä käyttöliittymä toisessa terminaalissa komennolla `npm run dev`. Halutessasi voit ladata demodatan komennolla `npm --prefix api run db:seed`.

## Ennen pull requestia

```bash
npm run lint
npm run build
```

API-testit ajetaan erillisellä testikannalla. Katso [testausohje](testaus.md).

## Jos käynnistys ei onnistu

- **Docker ei vastaa.** Käynnistä Docker Desktop ja tarkista yhteys komennolla `docker version`.
- **Kontti ei käynnisty.** Tarkista tila komennolla `docker compose ps` ja katso lokit komennolla `docker compose logs backend` tai `docker compose logs database`.
- **Kirjautuminen palauttaa `503`.** Tarkista, että `.env`-tiedoston `JWT_SECRET` on vähintään 32 merkkiä.
- **TMDB-haku ei toimi.** Tarkista `TMDB_READ_TOKEN`. Katso [TMDB-ohje](../tekninen/tmdb.md).
- **`api/init.sql`-muutos ei näy.** Tiedosto ajetaan vain tietokannan volyymin ensimmäisellä käynnistyskerralla. Tee sovelluksen taulumuutokset [migraatioilla](../tekninen/migraatiot.md).