# Päätökset ja avoimet asiat

Tähän on koottu päätökset, jotka tiimi on tehnyt toteutuksen aikana, ja asiat, jotka on tarkoituksella jätetty
myöhemmäksi. Asiakkaalle avoimet kysymykset (Q-01–Q-09) ovat [vaatimusmäärittelyssä](vaatimusmaarittely.md#10-avoimet-kysymykset-ja-oletukset).

## 1. Tiimin päätökset

| Aihe | Päätös | Miksi / huom. |
| --- | --- | --- |
| Arvostelut (FR-06, Q-06) | Vain kirjautunut käyttäjä arvioi. Yksi arvio per käyttäjä ja elokuva, 1–5 tähteä, kommentti vapaaehtoinen (enint. 2000 merkkiä). | Vaatimusmäärittelyn luvut 1, 2 ja 6 olivat ristiriidassa issuen #6 kanssa. Anonyymi arviointi vaatisi uuden migraation. |
| Arvosana elokuvan sivulla | Näytetään TMDB:n keskiarvo (0–10). | Omista arvosteluista voi myöhemmin laskea sivuston oman keskiarvon. |
| Tilin poisto (Q-09) | Tähtiarviot jäävät nimettöminä, kommentit poistuvat, tekijäksi "Poistettu käyttäjä". Listat ja jäsenyydet poistuvat. | Toteutettu tietokannan triggerillä. |
| Nimimerkki | 3–20 merkkiä, yksilöllinen kirjainkoosta riippumatta. Sähköposti tallennetaan pienillä kirjaimilla. | Tietokanta sallii 2–30, API on tiukempi. |
| Kirjautuminen | JWT 24 h, säilytetään selaimen `localStorage`ssa. Uloskirjautuminen vain selaimessa. | Yksinkertainen opintoprojektiin. Poistetun tilin token hylätään silti heti. |
| Ryhmän ylläpitäjä lähtee (Q-08) | Pisimpään ollut jäsen nousee ylläpitäjäksi, tyhjä ryhmä poistetaan. Ylläpitäjiä voi olla useita (Q-05). | Tietokannan trigger, joten sääntö pätee myös tilin poistossa. |
| Yksityiseen ryhmään liittyminen (Q-02) | Ylläpitäjä lisää jäsenen nimimerkillä tai hyväksyy liittymispyynnön. Yksityistä ryhmää haetaan koko nimellä. | Kutsulinkkejä ei tehty. Ulkopuoliselle yksityinen ryhmä näyttää siltä kuin sitä ei olisi (404). |
| Jaettu lista | Ryhmässä näkyy listan nykyinen versio. "Tallenna omaksi listaksi" tekee itsenäisen kopion. Kun omistaja eroaa ryhmästä, jako poistuu (migraatio 006). | Kopio ei muutu, vaikka alkuperäinen muuttuu tai poistetaan. |
| TMDB-elokuvat | Haku ja tiedot haetaan TMDB:stä palvelimen kautta. Elokuva tallennetaan omaan kantaan vasta, kun joku lisää sen listalle. | Oma kanta ei täyty turhilla elokuvilla, ja arvostelut tarvitsevat oman `movies.id`:n. |
| TMDB:n kieli | Ensin suomi (`fi-FI`). Jos suomenkielistä kuvausta ei ole, käytetään englantia. | |
| Ajankohtaiset (FR-02, Q-07) | TMDB:n suosituimmat viimeisen 30 päivän aikana julkaistut elokuvat. | Tulkinta "kuukauden suosituimmista", asiakkaan vahvistus puuttuu. |
| Migraatiot Azuressa | Ajetaan käsin, ei GitHub Actionsissa eikä sovelluksen käynnistyessä. | Tietokantaa ei saa muuttaa vahingossa julkaisun yhteydessä. |
| Elokuvan poisto | Estetty, jos elokuvalla on arvosteluja tai se on jollakin listalla. | Sovelluksessa ei ole elokuvien poistoa. |
| Sivuston ylläpitäjä | Ei ole. Rooli on vain ryhmän sisällä. | Vaatimuksissa ei ole sivuston ylläpitäjää. |

## 2. Tunnetut rajaukset ja riskit

- Kirjautumisyrityksiä ei rajoiteta (ei rate limitiä). `cors()` sallii kaikki alkuperät.
- Token `localStorage`ssa on alttiimpi XSS-hyökkäyksille kuin httpOnly-eväste. Hyväksytty opintoprojektissa.
- API-testit eivät aja GitHub Actionsissa, koska niille tarvitaan PostgreSQL.
- Frontendillä ei ole automaattisia testejä.
- Azure Free F1: ensimmäinen pyyntö tauon jälkeen on hidas, ja suorittimen käyttöä on rajoitettu.
  Web App (Sweden Central) ja tietokanta (North Europe) ovat eri alueilla, mikä lisää viivettä.
- TMDB-välimuisti on palvelimen muistissa, joten se tyhjenee jokaisessa uudelleenkäynnistyksessä.
- Vanha esimerkkitaulu `test` ja reitti `/api/tests` ovat yhä olemassa. Poistosta päätetään erikseen.

## 3. Jatkokehitys

| Tehtävä | Issue | Huom. |
| --- | --- | --- |
| Ryhmän viestit | #12 | Uusi migraatio (seuraava vapaa numero 007). Vain jäsenet näkevät viestit. |
| Ryhmän jäsenten arvostelut | #11 | Käyttää olemassa olevia tauluja `reviews` ja `group_members`. |
| Elokuvateatterit | #14 | Could-vaatimus, tietolähde pitää valita ensin. |
| Roolien vaihto ryhmässä | #7 | Tietokanta tukee useita ylläpitäjiä, API:ssa ei ole reittiä. |
| Kirjautumisyritysten rajoitus | – | Liian monta yritystä → 429. |
| API-testit GitHub Actionsiin | – | PostgreSQL-palvelukontti workflowhun. |
| Anonyymi arviointi | #6 | Vain, jos asiakas haluaa (Q-06). |
