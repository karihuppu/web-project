# Testaus ja esittely

## 1. Automaattiset testit

Backendin testit ovat integraatiotestejä: ne käynnistävät Express-sovelluksen ja tekevät oikeita HTTP-pyyntöjä
oikeaan PostgreSQL-kantaan. Testikehys on Noden oma `node:test`, joten erillisiä kirjastoja ei tarvita.

| Tiedosto | Testejä | Mitä testataan |
| --- | --- | --- |
| `auth.test.js` | 8 | rekisteröinti, kirjautuminen, `/me`, kelvottomat tokenit |
| `account.test.js` | 12 | nimimerkin vaihto, tilin poisto ja sen seuraukset, vanha token |
| `reviews.test.js` | 11 | oma arvostelu, oikeudet, sivutus, poistetun käyttäjän arvostelu |
| `watchlists.test.js` | 6 | toivelistat ja oikeudet |
| `watchlist-shares.test.js` | 10 | listan jakaminen julkiseen ja yksityiseen ryhmään, kopiointi, omistajan eroaminen |
| `groups.test.js` | 13 | ryhmän luonti, liittyminen, roolit, eroaminen, rinnakkaiset eroamiset |
| `group-requests.test.js` | 12 | yksityisen ryhmän haku ja liittymispyynnöt, rinnakkainen hyväksyntä |
| `concurrency.test.js` | 11 | kaksi tietokantayhteyttä: ryhmätriggerit ja tilin poisto kirjoituksen aikana |
| `tmdb-search.test.js` | 13 | TMDB-haku, ajankohtaiset, elokuvasivu, lisäys listalle, rinnakkaiset lisäykset |
| `tmdb-sync.test.js` | 8 | julisteiden ja kuvausten synkronointi |
| `tmdb-ratings-sync.test.js` | 8 | `--ratings-only` |

TMDB-testit eivät ota yhteyttä oikeaan TMDB:hen: testi käynnistää pienen paikallisen HTTP-palvelimen, joka
vastaa TMDB:n tavoin. Tokenia ei siis tarvita.

Frontendillä ei ole automaattisia testejä. `npm run lint` ja `npm run build` tarkistavat, että koodi kääntyy.

### Testien ajaminen

Testit tarvitsevat **erillisen** tietokannan, johon migraatiot on ajettu. Testit lisäävät ja poistavat dataa,
joten **älä koskaan aja niitä Azuren `cinema_db`:hen**.

Helpoin tapa on väliaikainen PostgreSQL-kontti (PowerShell, projektin juuresta):

```powershell
docker run -d --rm --name cinema-test-db -e POSTGRES_PASSWORD=test_only -e POSTGRES_DB=cinema_test `
  -p 127.0.0.1:55432:5432 postgres:18.6

$env:DB_HOST = 'localhost'; $env:DB_PORT = '55432'; $env:DB_NAME = 'cinema_test'
$env:DB_USER = 'postgres'; $env:DB_PASSWORD = 'test_only'; $env:DB_SSL = 'false'

npm --prefix api run db:migrate
npm --prefix api run db:seed
npm --prefix api run db:check    # rajoitteiden tarkistukset, lopuksi ROLLBACK
npm --prefix api test

docker stop cinema-test-db       # --rm poistaa kontin ja datan
```

Testit siivoavat omat käyttäjänsä ja elokuvansa lopuksi (testikäyttäjien sähköpostit päättyvät `….example`).

Testit eivät vielä aja GitHub Actionsissa, koska siellä ei ole PostgreSQL:ää. Se on mahdollinen jatkokehitys
(ks. [paatokset.md](../projekti/paatokset.md)).

## 2. Esittelyn tarkistuslistat

Näillä listoilla tarkistetaan julkaistu versio ennen esittelyä. Käytä aina erillisiä esittelytilejä (esim. **A**
ja **B**, kaksi selainta tai tavallinen + yksityinen ikkuna). **Älä näytä tai kirjoita ylös salasanoja tai
tokeneita.**

### Selaaminen ja haku

- [ ] `/api/health` palauttaa 200 ja `connected`.
- [ ] Etusivulla näkyvät ajankohtaiset elokuvat (TMDB) ja oma valikoima.
- [ ] Haku `Matrix` löytää oman The Matrixin ja sen alla muita tuloksia TMDB:stä.
- [ ] Osittainen haku (esim. `incep`) toimii.
- [ ] Genre-suodatus ja järjestys toimivat, ja ne näkyvät osoiterivillä (Takaisin-painike palauttaa ne).
- [ ] Elokuvan sivulla näkyvät juliste, kuvaus, TMDB-arvio ja arvostelut.
- [ ] Suora linkki elokuvaan toimii myös sivua päivitettäessä (F5).
- [ ] Olematon elokuva tai hakusana näyttää selvän viestin eikä kaada sivua.
- [ ] Puhelimen levyisellä näytöllä (360–430 px) ei synny vaakavieritystä.

### Tili ja arvostelut

1. [ ] **A** luo tilin → ylävalikossa ja `/account`-sivulla näkyy nimimerkki.
2. [ ] **A** avaa elokuvan, antaa tähdet ja kommentin → arvio näkyy listassa, arvostelujen määrä kasvaa.
3. [ ] F5 → arvio on tallessa ja lomake on muokkaustilassa. Muokkaus ja poisto toimivat.
4. [ ] Kirjautumaton ikkuna: arvio näkyy, lomakkeen tilalla on kehotus kirjautua.
5. [ ] **A** vaihtaa nimimerkin → uusi nimi näkyy ylävalikossa ja arviossa.
6. [ ] Tilin poisto väärällä salasanalla → "Salasana on väärä.", tili säilyy.
7. [ ] Tilin poisto oikealla salasanalla → etusivu kirjautumattomana. Arvio näkyy tekijällä "Poistettu käyttäjä"
       ilman kommenttia.

### Toivelistat ja TMDB-elokuvat

1. [ ] **A** luo listan `/watchlists`-sivulla.
2. [ ] **A** lisää oman elokuvan listalle elokuvan sivulta.
3. [ ] **A** hakee elokuvaa, jota ei ole omassa valikoimassa, avaa sen (`/tmdb/…`) ja lisää listalle.
4. [ ] Sama lisäys uudelleen → "Elokuva on jo tällä listalla."
5. [ ] Linkki "Avaa elokuvan sivu" vie elokuvan omalle sivulle, jossa sen voi arvostella.

### Ryhmät

1. [ ] **A** luo julkisen ryhmän → "Roolisi: Ylläpitäjä". **A** luo myös yksityisen ryhmän.
2. [ ] **B** näkee julkisen ryhmän listassa, mutta ei yksityistä. Yksityinen suoralla osoitteella → "Ryhmää ei löytynyt".
3. [ ] **B** liittyy julkiseen ryhmään → "Roolisi: Jäsen", ei ylläpitotyökaluja.
4. [ ] **B** hakee yksityistä ryhmää koko nimellä → **Pyydä liittymistä** → **A** hyväksyy pyynnön → **B** on jäsen.
5. [ ] **A** eroaa julkisesta ryhmästä → **B**:stä tulee ylläpitäjä.
6. [ ] **B** eroaa viimeisenä jäsenenä → ryhmä poistuu.

### Jaetut listat

1. [ ] **A** jakaa listansa julkiseen ja yksityiseen ryhmään listan sivulla.
2. [ ] **B** (jäsen) näkee listan ryhmän sivulla ja tallentaa sen omaksi listakseen → kopio on **B**:n listoissa.
3. [ ] Kirjautumaton näkee julkisen ryhmän listan, mutta ei yksityisen.
4. [ ] **A** eroaa ryhmästä → listan jako poistuu ryhmästä. **B**:n kopio säilyy.

Varasuunnitelma, jos julkaisu ei toimi: sama kulku paikallisesti ([kehitysympäristö](kehitysymparisto.md)).
