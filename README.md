# Elokuvailta · Ryhmä 13

Elokuvaharrastajien verkkopalvelu, jonka teimme Oamkin Advanced Web Applications -kurssin ryhmätyönä.
Palvelussa voi selata ja hakea elokuvia, kirjoittaa arvosteluja, koota toivelistoja ja jakaa niitä ryhmissä.
Elokuvatiedot ja julisteet tulevat [TMDB](https://www.themoviedb.org):stä.

## Mitä sovelluksella voi tehdä

- Selata omaa elokuvavalikoimaa, suodattaa genren mukaan ja hakea nimellä
- Hakea elokuvia myös TMDB:stä ja nähdä etusivulla ajankohtaiset elokuvat
- Rekisteröityä, kirjautua, vaihtaa nimimerkkiä ja poistaa tilin
- Arvostella elokuvia (1–5 tähteä ja kommentti)
- Tehdä toivelistoja ja lisätä niille elokuvia (myös suoraan TMDB-hausta)
- Luoda julkisia ja yksityisiä ryhmiä, liittyä niihin ja hyväksyä liittymispyyntöjä
- Jakaa toivelistan ryhmään ja tallentaa toisen jäsenen listan omaksi

## Tekniikat

| Osa | Mitä käytämme |
| --- | --- |
| Frontend | React 19, Vite, Axios |
| Backend | Node.js 24, Express 5 |
| Tietokanta | PostgreSQL 18 (`pg`, ei ORMia), omat SQL-migraatiot |
| Kirjautuminen | JWT + bcrypt |
| Kehitys | Docker Compose |
| Julkaisu | GitHub Actions → Azure App Service, Azure Database for PostgreSQL |

## Nopea aloitus

Tarvitset Gitin, Docker Desktopin ja Node.js 24:n.

```powershell
Copy-Item .env.example .env
docker compose up --build
```

Toisessa terminaalissa (myös jokaisen `git pull`in jälkeen):

```powershell
docker compose exec backend npm run db:migrate
docker compose exec backend npm run db:seed
```

Sovellus: <http://localhost:5173> · API: <http://localhost:3000/api/health>

Tarkemmat ohjeet ja yleisimmät ongelmat: [docs/kehitys/kehitysymparisto.md](docs/kehitys/kehitysymparisto.md).

## Dokumentaatio

Kaikki dokumentit ovat kansiossa [docs/](docs/README.md). Tärkeimmät:

- [Koodikartta](docs/kehitys/koodikartta.md): mikä tiedosto tekee mitä
- [Vaatimusmäärittely](docs/projekti/vaatimusmaarittely.md) ja [päätökset](docs/projekti/paatokset.md)
- [API](docs/tekninen/api.md), [tietokanta](docs/tekninen/tietokanta.md), [arkkitehtuuri](docs/tekninen/arkkitehtuuri.md)
- [Testaus ja demo](docs/kehitys/testaus.md)

## Tiimi

| Nimi | GitHub |
| --- | --- |
| Marco Kinnunen | `karihuppu` |
| Lucas Salonen | `LucasSal921` |
| Aleksandr Starchenkov | `AleksandrCGM` |

Projekti pohjautuu kurssin Docker-esimerkkiin (`docker_sample`).

---

This product uses the TMDB API but is not endorsed or certified by TMDB.
