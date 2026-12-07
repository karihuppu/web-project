# TMDB

Elokuvien tiedot, julisteet ja haku tulevat [The Movie Database (TMDB)](https://www.themoviedb.org) -palvelusta.
Kaikki kutsut TMDB:hen tehdään **palvelimella**, joten TMDB-token ei koskaan päädy selaimeen.

## 1. Token

TMDB vaatii tokenin (*API Read Access Token*, pitkä arvo, joka alkaa `eyJ`). Sen saa TMDB-tililtä:
Settings → API. Lyhyt *API Key* ei kelpaa.

| Missä | Muuttuja |
| --- | --- |
| Paikallisesti | `.env`: `TMDB_READ_TOKEN=…` |
| Azure | App Service → Environment variables → App settings: `TMDB_READ_TOKEN` |

Tokenia ei koskaan laiteta `VITE_*`-muuttujaan, koska Vite leipoo ne selaimelle lähtevään JavaScriptiin.

Ilman tokenia sovellus toimii muuten normaalisti (oma valikoima, listat, arvostelut), mutta TMDB-reitit vastaavat
503, ja käyttöliittymä näyttää suomenkielisen virheen.

## 2. Mitä TMDB:stä käytetään

| TMDB-kutsu | Missä sovelluksessa | Koodi |
| --- | --- | --- |
| `GET /search/movie` | Haku etusivulla, nimellä tai sen osalla | `tmdbClient.searchMovies` |
| `GET /movie/{id}` | TMDB-elokuvan sivu `/tmdb/:tmdbId`, tuonti listalle, synkronointi | `tmdbClient.getMovie` |
| `GET /discover/movie` | Etusivun ajankohtaiset: viimeisen 30 päivän julkaisut suosituimmasta alkaen (`popularity.desc`, vähintään 10 ääntä) | `tmdbClient.discoverMovies` |
| `image.tmdb.org/t/p/w500/…` | Julisteet (selain hakee kuvat suoraan) | `Poster` tiedostossa `src/App.jsx` |

Aikuissisältö jätetään aina pois (`include_adult=false`).

**Kieli:** ensin suomi (`fi-FI`). Jos suomenkielistä kuvausta ei ole, haetaan englanninkielinen (`en-US`), ja
sivulla kerrotaan, että kuvaus on englanniksi.

**Välimuisti:** vastaukset pidetään palvelimen muistissa 10 minuuttia (enintään 500 kappaletta). Välimuisti
tyhjenee, kun sovellus käynnistyy uudelleen.

**Virheet:** jos TMDB ei vastaa (aikakatkaisu 8 s), palauttaa virheen tai token on väärä, API vastaa 503.
Syy kirjoitetaan palvelimen lokiin, mutta tokenia ei koskaan.

## 3. Miten TMDB-elokuva päätyy omaan kantaan

Haun tulokset ja `/tmdb/:tmdbId`-sivu tulevat suoraan TMDB:stä, eikä niitä tallenneta. Elokuva tallennetaan
`movies`-tauluun vasta, kun joku lisää sen listalleen (`POST /api/watchlists/:id/movies` `{ tmdb_id }`):

1. Tarkistetaan, että lista on käyttäjän oma. Vieraan listan kohdalla TMDB:tä ei kutsuta ollenkaan.
2. Jos elokuvaa ei vielä ole kannassa, sen tiedot haetaan TMDB:stä **ennen** transaktiota.
3. Transaktiossa tarkistetaan listan omistaja uudelleen, elokuva tallennetaan (`ON CONFLICT (tmdb_id) DO NOTHING`),
   liitetään sen genret (vain ne, jotka ovat jo `genres`-taulussa) ja lisätään listalle.

Jos kaksi käyttäjää lisää saman elokuvan yhtä aikaa, kantaan tulee silti vain yksi rivi (`movies_tmdb_id_uq`).
Tämän jälkeen elokuvalla on oma sivu `/movies/:id`, jolla sitä voi arvostella, ja se löytyy omasta valikoimasta.
Kun hakutulos on jo omassa kannassa, API palauttaa sen `local_id`:n ja käyttöliittymä avaa suoraan `/movies/:id`.

TMDB-arvot tarkistetaan ennen tallennusta (`api/services/tmdbValues.js` ja `tmdbMovies.js`): esimerkiksi
julistepolun pitää olla muotoa `/abc.jpg` ja keskiarvon 0–10. Kelvoton arvo tallennetaan `NULL`:ksi.

## 4. Synkronointi käsin

Komento `tmdb:sync-movie-details` päivittää **jo kannassa olevat** elokuvat TMDB:stä. Se ei lisää eikä poista
elokuvia, eikä se koske arvosteluihin tai listoihin. Komento ajetaan käsin, esimerkiksi demodatan julisteiden
hakemiseen tai TMDB-arvioiden päivittämiseen.

| Tila | Mitä päivitetään |
| --- | --- |
| oletus | `poster_path` (vain kelvollinen polku, vanhaa ei koskaan tyhjennetä) ja **tyhjä** `overview` (ensin suomi, sitten englanti). Olemassa olevaa kuvausta ei korvata. |
| `--ratings-only` | Vain `tmdb_vote_average` ja `tmdb_vote_count`. Molempien arvojen pitää olla kelvollisia, muuten molemmat vanhat arvot säilyvät. |

Valinnat:

- `--dry-run` näyttää muutokset kirjoittamatta mitään. `--ratings-only` näyttää jokaisesta elokuvasta vanhat ja
  uudet arvot, esim. `would set  #4 "Inception" (tmdb 27205): 8.3 / 30000 votes -> 8.4 / 37412 votes`.
- `--only=603,27205` rajaa ajon näihin TMDB-tunnisteisiin.
- `--confirm=cinema_db` vaaditaan, kun kirjoitetaan ei-paikalliseen kantaan.

Jos TMDB vastaa virheellä tai ei vastaa, kyseisen elokuvan tiedot jäävät ennalleen ja ajo jatkuu. Väärä token
(401) pysäyttää ajon heti ennen kirjoituksia. Lopuksi tulostetaan yhteenveto (päivitetty / ennallaan / virheet).

```powershell
cd api
# DB_* kuten migraatiot.md:n luvussa 4 (Azure) tai paikallinen .env
$tok = Read-Host 'TMDB read token' -AsSecureString
$env:TMDB_READ_TOKEN = [System.Net.NetworkCredential]::new('', $tok).Password

npm run tmdb:sync-movie-details -- --dry-run
npm run tmdb:sync-movie-details -- --confirm=cinema_db
npm run tmdb:sync-movie-details -- --ratings-only --dry-run
npm run tmdb:sync-movie-details -- --ratings-only --confirm=cinema_db

Remove-Item Env:TMDB_READ_TOKEN
```

## 5. Lähdemaininta

TMDB:n käyttöehdot vaativat lähdemaininnan. Sivun alalaidassa on TMDB:n logo (`public/tmdb-logo.svg`) ja teksti
"This product uses the TMDB API but is not endorsed or certified by TMDB." Logo on pienempi kuin oma logomme,
kuten TMDB edellyttää.
