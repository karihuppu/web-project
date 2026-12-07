# TMDB

Elokuvailta hakee elokuvatietoja [The Movie Database (TMDB)](https://www.themoviedb.org) -palvelusta. Backend tekee API-pyynnöt TMDB:hen. Selain lataa julisteet suoraan TMDB:n kuvapalvelusta.

## Käyttöönotto

Hae TMDB-tilin kohdasta **Settings → API** pitkä **API Read Access Token**. Sovellus käyttää tätä tokenia.

| Ympäristö | Asetus |
| --- | --- |
| Paikallinen kehitys | Lisää `.env`-tiedostoon `TMDB_READ_TOKEN=…`. |
| Azure | Lisää App Servicen **Environment variables → App settings** -kohtaan `TMDB_READ_TOKEN`. |

Pidä token palvelimen asetuksissa. `VITE_*`-muuttujat näkyvät selaimelle ladattavassa JavaScriptissä.

Jos token puuttuu tai TMDB ei ole käytettävissä, ulkoista hakua tai elokuvatietoja tarvitseva pyyntö palauttaa `503`. Käyttöliittymä näyttää virheen suomeksi. Oman tietokannan elokuvia, listoja ja arvosteluja voi edelleen käyttää. Virheen syy kirjataan palvelimen lokiin ilman tokenia.

## Mitä tietoja haetaan?

| Käyttö sovelluksessa | TMDB:n reitti |
| --- | --- |
| Haku nimellä tai nimen osalla | `GET /search/movie` |
| Elokuvan tietosivu, tuonti ja tietojen päivitys | `GET /movie/{id}` |
| Etusivun ajankohtaiset elokuvat | `GET /discover/movie` |
| Julisteet | `image.tmdb.org/t/p/w500/…` |

Etusivun ajankohtaiset elokuvat ovat viimeisten 30 päivän julkaisuja. Mukaan otetaan elokuvat, joilla on vähintään 10 ääntä, ja ne järjestetään TMDB:n suosioluvun mukaan. Aikuissisältö jätetään pois.

Elokuvan kuvaus haetaan ensin suomeksi (`fi-FI`). Jos suomenkielistä kuvausta ei ole, haetaan englanninkielinen (`en-US`). Sivu kertoo, jos kuvaus on englanniksi. Backend pitää vastauksia muistissa 10 minuuttia, enintään 500 kerrallaan.

## Milloin elokuva tallennetaan omaan kantaan?

Haku ja ulkoisen elokuvan sivun avaaminen eivät tallenna elokuvaa tietokantaan. Elokuva tallennetaan vasta, kun käyttäjä lisää sen omalle toivelistalleen pyynnöllä `POST /api/watchlists/:id/movies` ja antaa rungossa `tmdb_id`:n.

1. Backend tarkistaa, että lista kuuluu kirjautuneelle käyttäjälle.
2. Jos elokuvaa ei vielä ole omassa kannassa, backend hakee sen tiedot TMDB:stä ennen tietokantatransaktiota.
3. Transaktiossa omistaja tarkistetaan uudelleen. Elokuva tallennetaan tarvittaessa, siihen liitetään kannasta löytyvät genret ja se lisätään listalle.

Yksilöllinen `tmdb_id` estää saman elokuvan tallentamisen kahdesti myös samanaikaisissa pyynnöissä. Tallennettu elokuva löytyy omasta valikoimasta, ja sitä voi arvostella. Jos hakutulos löytyy jo omasta kannasta, API palauttaa `local_id`:n ja selain avaa `/movies/:id`. Muuten selain avaa `/tmdb/:tmdbId`.

Katso pyyntöjen ja vastausten kentät [API-kuvauksesta](api.md).

## Tietojen päivittäminen käsin

`tmdb:sync-movie-details` päivittää kannassa olevien elokuvien tietoja. Elokuvien, arvostelujen ja listojen rivit säilyvät.

| Tila | Päivitettävät tiedot |
| --- | --- |
| Oletus | Kelvollinen `poster_path` ja puuttuva `overview`. Aiemmin kirjoitettu kuvaus säilyy, ja puuttuva julistepolku TMDB:ssä jättää vanhan polun ennalleen. |
| `--ratings-only` | `tmdb_vote_average` ja `tmdb_vote_count`. Molemmat päivitetään yhdessä, kun kumpikin arvo on kelvollinen. |

Aja komennot `api`-kansiossa. Paikallisesti käytetään `.env`-tiedoston asetuksia. Azurea varten aseta `DB_*`-muuttujat [migraatio-ohjeen](migraatiot.md#migraatioiden-ajaminen-azuressa) mukaan ja anna TMDB-token PowerShellissä.

```powershell
$secureToken = Read-Host 'TMDB read token' -AsSecureString
$env:TMDB_READ_TOKEN = [System.Net.NetworkCredential]::new('', $secureToken).Password
```

Aja ensin haluamasi tilan `--dry-run`. Se näyttää muutokset kirjoittamatta tietokantaan.

```powershell
# Julisteet ja puuttuvat kuvaukset
npm run tmdb:sync-movie-details -- --dry-run

# Arviot ja äänimäärät
npm run tmdb:sync-movie-details -- --ratings-only --dry-run
```

Jos tulosteen `Target:` osoittaa oikeaan palvelimeen ja tietokantaan, aja vastaava päivitys. Alla ovat komennot Azurelle. Paikallisessa kannassa `--confirm=cinema_db` jätetään pois.

```powershell
npm run tmdb:sync-movie-details -- --confirm=cinema_db
npm run tmdb:sync-movie-details -- --ratings-only --confirm=cinema_db
```

Voit lisätä kumpaan tahansa komentoon esimerkiksi `--only=603,27205`, jos haluat päivittää vain nämä kaksi TMDB-tunnistetta. Yksittäisen elokuvan hakuvirhe jättää sen tiedot ennalleen ja ajo jatkuu. TMDB:n `401` keskeyttää ajon. Tarkista lopuksi päivitettyjen elokuvien ja virheiden määrä. Jos asetit tokenin PowerShellissä, poista se ajon jälkeen.

```powershell
Remove-Item Env:TMDB_READ_TOKEN
Remove-Variable secureToken
```

## Lähdemaininta

Sivun alalaidassa on TMDB:n logo (`public/tmdb-logo.svg`) ja lähdemaininta:

> This product uses the TMDB API but is not endorsed or certified by TMDB.