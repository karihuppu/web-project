# Vaatimusmäärittely: Elokuvasivu

**Versio:** 1.0
**Päivämäärä:** 15.12.2026
**Laatija:** Ryhmä 13
**Tila:** Elokuvapalvelu

## Projektiryhmä

| Nimi | GitHub | Vastuualue |
| --- | --- | --- |
| Marco Kinnunen | `karihuppu` | Repositorion omistaja; vaatimusmäärittelyn pohja ja backlog (GitHub-issuet #1–#14) |
| Lucas Salonen | `LucasSal921` | Frontend |
| Aleksandr Starchenkov | `AleksandrCGM` | Backend (Express, API), PostgreSQL-tietokanta ja migraatiot, Azure-julkaisu ja GitHub Actions |

Vastuualueet perustuvat tähänastiseen työhön, ja tiimi voi tarkentaa niitä.

**Liittyvät dokumentit:** [Tietokanta (ERD)](../tekninen/tietokanta.md) · [Arkkitehtuuri](../tekninen/arkkitehtuuri.md) · [Migraatiot](../tekninen/migraatiot.md) · [API](../tekninen/api.md) · [Testaus ja demo](../kehitys/testaus.md)

## 1. Tausta ja tavoite

Elokuvaharrastajien on usein vaikea löytää kiinnostavia elokuvia. Suosituksia ja elokuvien tietoja tallennetaan esimerkiksi puhelimen muistiinpanoihin, joten ne ovat hajallaan ja niitä on vaikea jakaa muiden kanssa.

**Tavoite:** Kehittää elokuvaharrastajille suunnattu verkkopalvelu, jossa käyttäjät voivat selata ja hakea elokuvia, tallentaa niitä omiin toivelistoihinsa sekä arvioida elokuvia. Palvelussa voi myös luoda ryhmiä, joissa jäsenet jakavat elokuvasuosituksia ja näkevät toistensa arvostelut.

**Onnistumisen mittarit (sovittava asiakkaan kanssa):**
- Käyttäjä löytää elokuvan ja näkee sen keskeiset tiedot.
- Käyttäjä pystyy luomaan tilin ja tallentamaan elokuvia omaan toivelistaansa.
- Kirjautunut käyttäjä pystyy arvioimaan elokuvan ja lisäämään siihen kommentin.
- Verkkopalvelua voidaan käyttää sujuvasti myös puhelimen selaimella ilman erillistä asennusta.

## 2. Käyttäjät ja roolit

| Rooli | Tarve | Oikeudet |
| --- | --- | --- |
| Vierailija (ei kirjautunut) | Löytää elokuvia ja lukea arvosteluja | Selata ja hakea elokuvia, avata elokuvan sivun, lukea arvosteluja |
| Rekisteröitynyt käyttäjä | Arvioida elokuvia ja koota omia listoja | Vierailijan oikeudet + arvioida ja kommentoida, hallita omia toivelistoja, luoda ryhmiä ja liittyä niihin, muokata nimimerkkiä, poistaa oma tili |
| Ryhmän ylläpitäjä | Hallinnoida ryhmää | Lisätä ja poistaa jäseniä sekä poistaa ryhmän viestejä (viestien poistoa ei ole vielä toteutettu). Ryhmässä voi olla useita ylläpitäjiä. |

Sivuston laajuista ylläpitäjäroolia ei ole ensimmäisessä versiossa.

**Rajaus:** Palvelu on tarkoitettu elokuvaharrastajille ja heidän muodostamilleen ryhmille. Elokuvien selaaminen ei vaadi käyttäjätiliä, mutta arvostelujen kirjoittaminen ja omien listojen tallentaminen vaativat tilin. Ryhmät voivat olla julkisia tai yksityisiä. Yksityiseen ryhmään pääsee vain kutsulla tai ylläpitäjän hyväksynnällä.

## 3. Käyttötilanne

1. Käyttäjä avaa elokuvasivuston ja selaa etusivulla ajankohtaisia ja suosittuja elokuvia.
2. Käyttäjä hakee elokuvaa nimellä tai selaa elokuvia genren perusteella.
3. Käyttäjä avaa elokuvan sivun ja tutustuu sen kuvaukseen ja muihin tietoihin.
4. Käyttäjä kirjautuu sisään ja lisää elokuvan omaan toivelistaansa.
5. Käyttäjä arvioi elokuvan ja kirjoittaa halutessaan kommentin.
6. Käyttäjä avaa oman elokuvaryhmänsä sivun, jossa muut ryhmän jäsenet näkevät hänen arvostelunsa.
7. Ryhmän ylläpitäjä lisää ryhmään uusia jäseniä tai poistaa niitä.

## 4. Toiminnalliset vaatimukset

Jokaisella vaatimuksella on yksilöllinen tunniste. **Must** tarkoittaa ensimmäisen käyttökelpoisen version kannalta välttämätöntä, **Should** tärkeää mutta lykättävissä olevaa ja **Could** mahdollista lisäominaisuutta. Sarake *Tila 15.12.* kuvaa toteutuksen tilannetta. *Toteutettu* tarkoittaa, että ominaisuus on `main`-haarassa ja julkaistu Azureen.

| ID | Issue | Vaatimus | Prioriteetti | Tila 15.12. |
| --- | --- | --- | --- | --- |
| FR-01 | #1 | Käyttäjä voi hakea elokuvia | Must | Toteutettu: haku nimellä omasta tietokannasta ja TMDB:stä |
| FR-02 | #2 | Etusivulla näkyy ajankohtaisia elokuvia (uusimmat sekä kuukauden suosituimmat TMDB:n mukaan) | Must | Toteutettu: uusimmat omasta tietokannasta julkaisupäivän mukaan sekä TMDB:n suosituimmat viimeisten 30 päivän julkaisuista |
| FR-03 | #3 | Elokuvista näkee tiedot ja kuvat | Must | Toteutettu: tiedot ja julisteet sekä oman tietokannan että TMDB:n elokuville; TMDB-attribuutio sivun alaosassa |
| FR-04 | #4 | Käyttäjä voi luoda ja poistaa tilin sekä muokata nimimerkkiä; käyttäjä voi kirjautua sisään ja ulos | Must | Toteutettu: rekisteröinti, kirjautuminen, uloskirjautuminen, nimimerkin muutos ja tilin poisto salasanalla |
| FR-05 | #5 | Käyttäjä voi tehdä ja poistaa toivelistan sekä lisätä ja poistaa siinä elokuvia | Must | Toteutettu: omat listat, luonti ja poisto, elokuvan lisäys elokuvan sivulta (myös TMDB:n elokuvat) ja poisto listalta |
| FR-06 | #6 | Kirjautunut käyttäjä voi arvioida elokuvan (1–5 tähteä) ja lisätä kommentin ¹ | Must | Toteutettu kirjautuneille: arvion luonti, muokkaus ja poisto |
| FR-07 | #7 | Käyttäjä voi luoda julkisen tai yksityisen ryhmän sekä lisätä ja poistaa siinä henkilöitä | Must | Toteutettu: luonti julkisena tai yksityisenä, roolit ylläpitäjä/jäsen, jäsenten lisäys nimimerkillä ja poisto, eroaminen. Roolia ei voi vaihtaa käsin |
| FR-08 | #8 | Sivu toimii myös puhelimella | Must | Toteutettu: mukautuva ulkoasu. Ryhmän sivu on tarkistettu 375 px:n leveydellä; kaikkien sivujen mittaustuloksia ei ole kirjattu |
| FR-09 | #9 | Käyttäjä voi hakea elokuvia genreittäin | Should | Toteutettu oman tietokannan elokuville |
| FR-10 | #10 | Käyttäjä voi jakaa toivelistan, jonka toinen käyttäjä voi tallentaa | Should | Toteutettu: oman listan voi jakaa ryhmään, ja toinen käyttäjä voi tallentaa siitä oman kopion |
| FR-11 | #11 | Käyttäjä näkee muiden ryhmän jäsenten arvostelut elokuvista | Should | Toteutettu: ryhmän sivulla nykyisten jäsenten arvostelut, näkyvät vain jäsenille |
| FR-12 | #12 | Käyttäjät voivat viestitellä ryhmissä | Should | Toteutettu: tekstiviestit ryhmän jäsenten kesken, uudet viestit haetaan noin 5 sekunnin välein. Ylläpitäjä ei vielä voi poistaa viestejä |
| FR-13 | #13 | Käyttäjä voi hakea ryhmiä ja liittyä tai pyytää liittymistä niihin | Should | Toteutettu: julkisten ryhmien haku ja suora liittyminen; yksityisen ryhmän haku koko nimellä ja liittymispyyntö, jonka ylläpitäjä hyväksyy tai hylkää |
| FR-14 | #14 | Sivu näyttää, missä elokuvateattereissa elokuva pyörii | Could | Ei toteutettu |

¹ **FR-06 muutettu 9.11.2026.** Alkuperäinen muotoilu (myös issuessa #6) oli: "Ei kirjautunut käyttäjä voi arvioida elokuvia (1–5 tähteä) ja kirjautunut voi lisäksi lisätä kommentin." Se oli ristiriidassa lukujen 1, 2 ja 6 kanssa. Tiimi ehdottaa, että ensimmäisessä versiossa arvioi vain kirjautunut käyttäjä ja anonyymi arviointi lisätään tarvittaessa myöhemmin. Asia vahvistetaan asiakkaalta (Q-06).

### 4.1 Tarkemmat hyväksymiskriteerit: FR-03 (Elokuvan tiedot)

- **Kun** käyttäjä avaa elokuvan sivun (`/movies/:id`), **niin** sivulla näkyvät nimi, alkuperäinen nimi (jos eri), julkaisuvuosi, kesto, genret, kuvaus, TMDB-keskiarvo ja juliste.
- **Kun** juliste tai TMDB-keskiarvo puuttuu, **niin** sivu näyttää paikkamerkin tai tekstin "ei saatavilla" eikä keksi arvoa.
- **Kun** elokuvaa ei ole olemassa, **niin** käyttäjä näkee ymmärrettävän ilmoituksen eikä sivu kaadu.
- **Kun** käyttäjä avaa elokuvan sivun suoralla linkillä tai päivittää sivun julkaistussa sovelluksessa, **niin** sama elokuva avautuu.
- **Kun** sivu avataan 360–430 px leveällä puhelinnäytöllä, **niin** vaakasuuntaista vieritystä ei synny.

### 4.2 Tarkemmat hyväksymiskriteerit: FR-06 (Elokuvan arviointi)

- **Kun** kirjautunut käyttäjä valitsee 1–5 tähteä ja tallentaa, **niin** arvio näkyy elokuvan sivulla hänen nimimerkillään. Kommentti on vapaaehtoinen, enintään 2000 merkkiä.
- **Kun** sama käyttäjä arvioi saman elokuvan uudelleen, **niin** aiempaa arviota muokataan; käyttäjällä on enintään yksi arvio elokuvaa kohden.
- **Kun** ei-kirjautunut käyttäjä yrittää arvioida, **niin** sovellus pyytää kirjautumaan eikä tallenna arviota.
- **Kun** käyttäjä yrittää muuttaa tai poistaa toisen käyttäjän arvion, **niin** sovellus estää toiminnon.
- **Kun** käyttäjä poistaa tilinsä, **niin** hänen arvosanansa säilyvät, kommentit poistuvat ja tekijäksi näytetään "Poistettu käyttäjä".

## 5. Ei-toiminnalliset vaatimukset

Numeeriset rajat ovat **tavoitteita**, jotka sovitaan asiakkaan kanssa ja testataan.

| ID | Vaatimus | Todentaminen |
| --- | --- | --- |
| NFR-01 | Etusivu ja elokuvien hakutulokset latautuvat enintään 3 sekunnissa sovitussa testiympäristössä. | Suorituskykytesti |
| NFR-02 | Sovellusta voidaan käyttää 360–430 pikselin levyisellä puhelinnäytöllä ilman vaakasuuntaista vieritystä. | Käyttöliittymätesti |
| NFR-03 | Salasanat tallennetaan vain turvallisella yksisuuntaisella salasanatiivisteellä (esim. bcrypt). | Toteutuksen ja tietokannan tarkistus |
| NFR-04 | Käyttäjä ei voi nähdä tai muuttaa muiden käyttäjien yksityisiä tietoja ilman tarvittavia oikeuksia. | API:n käyttöoikeustestit |
| NFR-05 | Tuotantoympäristössä sovellusta käytetään HTTPS-yhteydellä, ja tietokantayhteys on salattu (TLS). | Julkaistun osoitteen ja asetusten tarkistus |
| NFR-06 | Salaisuuksia (tietokannan salasana, TMDB-avain) ei tallenneta koodiin tai repositorioon. | Koodikatselmointi |

## 6. Tiedot ja tietomalli

Toteutettu PostgreSQL-tietomalli (migraatiot `api/db/migrations/`) on kuvattu tarkemmin [tietokanta.md:ssä](../tekninen/tietokanta.md).

- **Käyttäjä:** tunniste, sähköposti ja nimimerkki (kumpikin yksilöllinen kirjainkoosta riippumatta) sekä salasanatiiviste. Sivuston laajuista roolia ei ole; rooli on vain ryhmän jäsenyydessä.
- **Elokuva:** oma tunniste, TMDB-tunniste sekä TMDB:stä tallennetut tiedot: nimi, alkuperäinen nimi, kuvaus, julkaisupäivä, kesto, julisteen polku ja TMDB-keskiarvo (0–10).
- **Genre** ja **elokuvan genre:** TMDB:n genret ja niiden liitos elokuviin.
- **Arvostelu:** tunniste, käyttäjä, elokuva, tähtiarvio (1–5), kommentti, luonti- ja muokkausaika. Jos käyttäjä poistaa tilinsä, arvosana säilyy ilman kommenttia ja tekijää.
- **Toivelista:** tunniste, käyttäjä ja listan nimi (yksilöllinen saman käyttäjän listoissa).
- **Toivelistan elokuva:** toivelista, elokuva ja lisäysaika.
- **Ryhmä:** tunniste, nimi, kuvaus, näkyvyys (julkinen/yksityinen), luoja ja luontiaika.
- **Ryhmän jäsenyys:** käyttäjä, ryhmä, rooli (ylläpitäjä/jäsen) ja liittymisaika. Ryhmän luojasta tulee automaattisesti ylläpitäjä.
- **Ryhmän viesti:** tunniste, ryhmä, kirjoittaja, teksti (1–2 000 merkkiä) ja lähetysaika.

Käyttäjällä voi olla useita arvosteluja, mutta samasta elokuvasta vain yksi.

Elokuvien perustiedot ja julisteet haetaan TMDB-palvelusta palvelimen kautta. Sivustolla näytetään toistaiseksi TMDB:n keskiarvo; omien arvostelujen keskiarvo voidaan lisätä myöhemmin.

## 7. Projektin rajaus

**Ensimmäiseen julkaisuun (MVP) sisältyvät:** elokuvien selaaminen ja hakeminen, käyttäjätilin luominen ja kirjautuminen, elokuvien arviointi ja kommentointi, toivelistat, ryhmien luonti ja jäsenten hallinta, mobiililaitteelle mukautuva käyttöliittymä sekä elokuvien tietojen hakeminen TMDB-palvelusta.

**Ei toteuteta tässä kahdeksan viikon projektissa:** maksulliset lisäpalvelut ja tekoälyyn perustuvat elokuvasuositukset.

Rajaus ja Must-prioriteetit hyväksytetään asiakkaalla. Niitä voidaan muuttaa, kun toteutuksen työmäärä tarkentuu.

## 8. Toteutusjärjestys ja alustava viikkosuunnitelma

Tämä on **tiimin alustava suunnitelma**, ei asiakkaan hyväksymä aikataulu. Ensin rakennetaan toimiva pohja (tietokanta, API, julkaisu), sitten kirjautuminen, jonka varaan kirjoittavat toiminnot tehdään.

| Viikko | Tavoite ja näytettävä tulos | Tila 15.12. |
| --- | --- | --- |
| 1 | Vaatimukset, backlog (GitHub-issuet), tietokantasuunnitelma ja Azure-ympäristö | Tehty; asiakkaan hyväksyntää ei ole kirjattu |
| 2 | Tietokanta migraatioineen, API ja käyttöliittymä: elokuvaluettelo, haku, genre-suodatus ja elokuvasivu arvosteluineen julkaistuna Azuressa. ERD ja arkkitehtuurikaavio. | Tehty |
| 3 | Rekisteröinti ja kirjautuminen (FR-04); arvostelun kirjoittaminen (FR-06) | Tehty |
| 4 | TMDB-integraatio palvelimella: haku, ajankohtaiset ja suositut elokuvat, julisteet (FR-01–FR-03) | Tehty |
| 5 | Toivelistat (FR-05); tilin ja nimimerkin hallinta | Tehty |
| 6 | Ryhmät ja jäsenten hallinta (FR-07), mobiilikäytön tarkistus, tärkeimpien käyttötapausten testit | Tehty; kaikkien sivujen mobiilimittausta ei ole kirjattu |
| 7 | Should-vaatimukset aikataulun salliessa (FR-11, FR-13), viimeistely, dokumentit ja tuotantoversion vakauttaminen | Tehty; lisäksi FR-10 ja FR-12 |
| 8 | Loppuesitys ja toimivan julkaistun sovelluksen esittely | Sovellus julkaistu; loppuesitys 16.12. |

**Huom.** Varhaisissa demoissa käytetään demodataa ja demokäyttäjiä (ilman toimivaa salasanaa). Oikeat käyttöoikeudet ja turvallisuusvaatimukset toteutetaan ennen todellisten käyttäjien käyttöönottoa.

## 9. Definition of Done – milloin vaatimus on valmis?

Vaatimusta ei merkitä valmiiksi vain siksi, että se toimii kehittäjän omalla koneella. Valmis ominaisuus täyttää kaikki seuraavat ehdot:

- [ ] Toteutus vastaa hyväksyttyjä vaatimuksia ja hyväksymiskriteerejä.
- [ ] Koodi on GitHubissa, katselmoitu ja yhdistetty yhteiseen haaraan.
- [ ] Tarvittavat automaattiset testit menevät läpi.
- [ ] Ominaisuus toimii oikean palvelimen ja tietokannan kanssa.
- [ ] Ominaisuus on julkaistu Azureen ja testattu julkaistusta osoitteesta.
- [ ] Tiimi osaa esitellä ja selittää toteutuksen.
- [ ] Tarvittava dokumentaatio on päivitetty.

**Esimerkiksi:** FR-06 on valmis vasta, kun kirjautuneen käyttäjän arvio tallentuu julkaistussa sovelluksessa ja toinen käyttäjä näkee sen elokuvan sivulla, ei silloin, kun tähtien valinta muuttuu paikallisessa React-näkymässä.

## 10. Avoimet kysymykset ja oletukset

| ID | Kysymys asiakkaalle | Tila |
| --- | --- | --- |
| Q-01 | Pitääkö ryhmällä olla oma toivelista? | Avoin |
| Q-02 | Voiko ylläpitäjä lähettää käyttäjälle kutsun liittyä ryhmään? | Avoin (kutsulinkit/-koodit). Toteutettu: ylläpitäjä lisää jäsenen nimimerkillä tai hyväksyy liittymispyynnön (tiimin ehdotus, vahvistettava) |
| Q-03 | Pitääkö jäsenen pystyä liittymään ryhmään ilman käyttäjätiliä? | Avoin; tiimin ehdotus: ei |
| Q-04 | Näytetäänkö vanhat ryhmäviestit ja kuinka kauan niitä säilytetään? | Tiimin ehdotus: jäsen näkee koko historian, ja viestit säilyvät, kunnes ryhmä poistetaan. Tilin poiston jälkeen viesti jää nimettömäksi; vahvistettava |
| Q-05 | Voiko ryhmässä olla useita ylläpitäjiä? | Tiimin ehdotus: kyllä (tietokanta sallii); vahvistettava |
| Q-06 | Saako ei-kirjautunut käyttäjä arvioida elokuvia (FR-06, issue #6)? | Tiimin ehdotus: ei ensimmäisessä versiossa; vahvistettava |
| Q-07 | Mitä "kuukauden suosituin" tarkoittaa (FR-02)? | Toteutettu tiimin ehdotuksena: viimeisten 30 päivän aikana julkaistut elokuvat TMDB:n suosion mukaan; vahvistettava |
| Q-08 | Mitä ryhmälle tapahtuu, kun viimeinen ylläpitäjä lähtee? | Tiimin ehdotus: pisimpään ollut jäsen nousee ylläpitäjäksi, tyhjä ryhmä poistetaan; vahvistettava |
| Q-09 | Mitä käyttäjän arvosteluille tapahtuu, kun hän poistaa tilinsä? | Tiimin ehdotus: arvosana säilyy, kommentti poistuu ("Poistettu käyttäjä"); vahvistettava |

**Oletukset, jotka pitää varmistaa:** elokuvien selaaminen ei vaadi tiliä; sähköposti-ilmoitukset eivät ole MVP:n välttämätön osa; TMDB:n rajapintaa saa käyttää opintoprojektissa sen käyttöehtojen mukaisesti (lähdemaininta ja oma API-avain).

## 11. Hyväksyntä ja muutosten hallinta

Vaatimusmäärittely käydään asiakkaan kanssa läpi **ennen varsinaisen toteutuksen etenemistä**. Hyväksynnässä tarkistetaan erityisesti tavoitteet, ensimmäisen version rajaus, Must-vaatimukset ja avoimet kysymykset.

| Kenttä | Arvo |
| --- | --- |
| Asiakkaan edustaja | _________________________ |
| Hyväksytty versio | _________________________ |
| Hyväksynnän päivämäärä | _________________________ |
| Mahdolliset ehdot | _________________________ |

Muutokset kirjataan dokumentin versiohistoriaan ja GitHubin backlogiin. Asiakas ja tiimi arvioivat yhdessä niiden vaikutuksen aikatauluun ja prioriteetteihin.

## 12. Versiohistoria

| Versio | Päivä | Muutos |
| --- | --- | --- |
| 0.1 | 30.10.2026 | Alustava vaatimusmäärittely |
| 0.2 | 2.11.2026 | Vaatimuksia tarkennettu ja tavoitteet lisätty |
| 0.3 | 9.11.2026 | Projektiryhmä lisätty; roolit tarkennettu; FR-06 tarkennettu (Q-06); vaatimuksiin issue-numerot ja toteutuksen tila; hyväksymiskriteerit 4.1–4.2 kirjoitettu tälle projektille; tietomalli päivitetty toteutuksen mukaiseksi; NFR-06 lisätty; viikkosuunnitelma päivitetty; avoimet kysymykset Q-06–Q-09 lisätty |
| 0.4 | 23.11.2026 | Toteutuksen tila päivitetty: FR-04 (nimimerkin muutos, tilin poisto) ja FR-06 (arvostelujen kirjoitus); Q-08 ja Q-09 toteutettu tietokannassa tiimin ehdotuksen mukaisesti, asiakkaan vahvistus puuttuu |
| 0.5 | 25.11.2026 | FR-07 ja FR-13 tila päivitetty (ryhmien luonti, roolit, liittyminen, eroaminen, jäsenten lisäys/poisto); Q-02: väliaikainen ratkaisu kirjattu |
| 0.6 | 25.11.2026 | FR-13: yksityisen ryhmän haku koko nimellä ja liittymispyynnöt (hyväksyntä/hylkäys) toteutettu; Q-02 päivitetty |
| 0.7 | 25.11.2026 | FR-03: julisteet ja puuttuvat kuvaukset TMDB:stä olemassa oleville elokuville; TMDB-attribuutio |
| 0.8 | 25.11.2026 | FR-05: toivelistat toteutettu (PR #21) |
| 0.9 | 15.12.2026 | FR-11 (ryhmän jäsenten arvostelut) ja FR-12 (ryhmän keskustelu) toteutettu; Q-04: tiimin ehdotus kirjattu |
| 1.0 | 15.12.2026 | Kaikkien vaatimusten ja viikkosuunnitelman tila päivitetty loppuesitystä varten; Q-07 päivitetty toteutuksen mukaiseksi |
