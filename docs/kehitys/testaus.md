# Testaus ja esittely

## Automaattiset testit

Backendin integraatiotestit ovat kansiossa `api/tests/`. Ne käyttävät Noden `node:test`-testikehystä, lähettävät HTTP-pyyntöjä Expressille ja käyttävät PostgreSQL-testikantaa.

Testeissä käydään läpi kirjautuminen, tilin muutokset, arvostelut, toivelistat, listojen jakaminen sekä ryhmät, liittymispyynnöt, ryhmän arvostelut ja ryhmän keskustelu. Osa testeistä tarkistaa, mitä tapahtuu, kun kaksi pyyntöä muuttaa samoja tietoja yhtä aikaa. TMDB-testeissä käytetään paikallista testipalvelinta, joten TMDB-tokenia ei tarvita.

Frontendille ajetaan `npm run lint` ja `npm run build`. GitHub Actions ajaa nämä julkaisun yhteydessä. API:n integraatiotestit ajetaan paikallisesti.

## Testien ajaminen

**Käytä erillistä testikantaa. Testit lisäävät ja poistavat rivejä, joten älä aja niitä Azuren `cinema_db`-kantaan.**

Asenna ensin backendin riippuvuudet komennolla `npm --prefix api ci`, jos niitä ei ole vielä asennettu. Avaa oma PowerShell-istunto testejä varten ja aja projektin juuressa:

```powershell
docker run -d --rm --name cinema-test-db -e POSTGRES_PASSWORD=test_only -e POSTGRES_DB=cinema_test -p 127.0.0.1:55432:5432 postgres:18.6

$env:DB_HOST = 'localhost'
$env:DB_PORT = '55432'
$env:DB_NAME = 'cinema_test'
$env:DB_USER = 'postgres'
$env:DB_PASSWORD = 'test_only'
$env:DB_SSL = 'false'
```

Kun PostgreSQL on käynnistynyt, aja migraatiot ja tarkista tulosteen `Target:`-riviltä, että kohde on `localhost:55432/cinema_test`. Jatka sitten demodataan ja testeihin.

```powershell
npm --prefix api run db:migrate
npm --prefix api run db:seed
npm --prefix api run db:check
npm --prefix api test
```

`db:check` tarkistaa tietokannan rajoitteet ja triggerit ja peruu omat testimuutoksensa. Lopuksi `docker stop cinema-test-db` pysäyttää kontin ja poistaa sen datan. Sulje myös testeille avattu PowerShell-istunto.

## Esittelyn tarkistuslista

Käytä kahta esittelytiliä, **A** ja **B**, eri selaimissa tai tavallisessa ja yksityisessä ikkunassa. Pidä salasanat ja tokenit poissa näytöltä.

### 1. Selaa elokuvia

- [ ] `/api/health` palauttaa `200` ja näyttää tilan `connected`.
- [ ] Etusivulla näkyvät ajankohtaiset elokuvat ja oma valikoima. Hae `Matrix` ja kokeile myös osittaista hakua, kuten `incep`. Tarkista, että oman valikoiman tulokset ja TMDB-tulokset näkyvät.
- [ ] Kokeile genreä ja järjestystä. Tarkista, että valinnat näkyvät osoiterivillä ja palautuvat selaimen Takaisin-painikkeella.
- [ ] Avaa elokuva, jolla on juliste, kuvaus, TMDB-arvio ja arvosteluja. Päivitä sivu ja tarkista, että suora osoite toimii. Kokeile myös tyhjää hakutulosta ja puuttuvaa elokuvaa.
- [ ] Tarkista puhelimen leveydellä (360–430 px), ettei sivua tarvitse vierittää sivusuunnassa.

### 2. Luo tili, arvostelu ja toivelista

- [ ] A rekisteröityy. Nimimerkki näkyy ylävalikossa ja `/account`-sivulla.
- [ ] A antaa elokuvalle tähdet ja kommentin. Arvostelu näkyy listassa, määrä kasvaa ja arvostelu säilyy sivun päivityksen jälkeen.
- [ ] Muokkaa arvostelua ja poista se. Tee uusi arvostelu tilin poiston tarkistusta varten. Kirjautumattomalle näkyy arvostelu ja kirjautumiskehotus.
- [ ] A luo toivelistan ja lisää siihen elokuvan omasta valikoimasta. Hae sitten elokuva, jota valikoimassa ei vielä ole, ja lisää se `/tmdb/…`-sivulta. Uusi lisäys samalle listalle ei tee kaksoiskappaletta.
- [ ] Avaa tuodun elokuvan oma sivu listalta. Se löytyy omasta valikoimasta ja sitä voi arvostella.

### 3. Kokeile ryhmiä ja jaa lista

- [ ] A luo julkisen ja yksityisen ryhmän. B löytää julkisen ryhmän ja liittyy tavalliseksi jäseneksi. Ylläpitotyökalut näkyvät vain A:lle.
- [ ] B kokeilee yksityisen ryhmän suoraa osoitetta ennen liittymistä. Ryhmä ei avaudu. B hakee ryhmää koko nimellä ja pyytää liittymistä. A hyväksyy pyynnön.
- [ ] A jakaa listansa molempiin ryhmiin. B näkee listan ja tallentaa kopion omiin listoihinsa. Kirjautumaton voi avata julkisesti jaetun listan.
- [ ] A eroaa julkisesta ryhmästä. Jako poistuu ryhmästä, B:n kopio säilyy ja B:stä tulee ylläpitäjä. Kun B eroaa viimeisenä jäsenenä, ryhmä poistuu.

### 4. Keskustele ryhmässä

Tee tämä ryhmässä, jossa A ja B ovat molemmat jäseniä.

- [ ] A kirjoittaa viestin ja painaa Enter. Viesti näkyy A:lla oikealla ja B:llä noin viiden sekunnin sisällä vasemmalla ilman sivun päivitystä. B vastaa.
- [ ] Päivitä sivu. Viestit säilyvät.
- [ ] *Ryhmän arvostelut* näyttää A:n ja B:n arvostelut, ja elokuvan nimestä pääsee elokuvan sivulle.
- [ ] Avaa julkinen ryhmä kirjautumattomana. Keskustelu ja jäsenten arvostelut eivät näy.
- [ ] A poistaa B:n ryhmästä. B:n näkymästä keskustelu katoaa viimeistään seuraavassa päivityksessä.

### 5. Muuta nimimerkki ja poista tili

- [ ] A vaihtaa nimimerkin. Uusi nimi näkyy ylävalikossa ja aiemmassa arvostelussa.
- [ ] A yrittää poistaa tilin väärällä salasanalla. Käyttöliittymä näyttää virheen ja tili säilyy.
- [ ] A poistaa tilin oikealla salasanalla. Sovellus palaa etusivulle kirjautumattomana. Arvostelun tähdet näkyvät edelleen nimellä *Poistettu käyttäjä*, ja kommentti on poistunut.

Jos Azure-versio ei ole käytettävissä, saman esittelyn voi tehdä paikallisesti. Katso [kehitysympäristön ohje](kehitysymparisto.md).