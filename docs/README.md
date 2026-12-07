# Dokumentaatio

Tähän kansioon on koottu Elokuvailta-projektin (Ryhmä 13) dokumentit. Jaoimme ne kolmeen osaan:
**projekti** (mitä teemme ja miksi), **kehitys** (miten koodissa liikutaan ja miten sitä ajetaan)
ja **tekninen** (miten osat on rakennettu).

## Mistä aloittaa?

- **Uusi tiimissä tai palaat pitkän tauon jälkeen:** lue ensin [koodikartta](kehitys/koodikartta.md),
  sitten [kehitysympäristö](kehitys/kehitysymparisto.md).
- **Haluat tietää, mitä sovelluksen pitäisi tehdä:** [vaatimusmäärittely](projekti/vaatimusmaarittely.md).
- **Teet uuden reitin tai muutat tietokantaa:** [API](tekninen/api.md), [tietokanta](tekninen/tietokanta.md)
  ja [migraatiot](tekninen/migraatiot.md).
- **Valmistaudut esittelyyn:** [testaus ja esittely](kehitys/testaus.md).

## Kaikki dokumentit

| Kansio | Dokumentti | Sisältö |
| --- | --- | --- |
| `projekti/` | [vaatimusmaarittely.md](projekti/vaatimusmaarittely.md) | Tavoite, käyttäjät, vaatimukset FR/NFR, avoimet kysymykset |
| | [paatokset.md](projekti/paatokset.md) | Tiimin tekemät päätökset, tunnetut rajaukset ja avoimet riskit |
| `kehitys/` | [koodikartta.md](kehitys/koodikartta.md) | Mistä mikäkin löytyy: kansiot, tiedostot, reitit ja niiden kulku |
| | [kehitysymparisto.md](kehitys/kehitysymparisto.md) | Docker, `.env`, käynnistys, lokit ja yleiset ongelmat |
| | [testaus.md](kehitys/testaus.md) | Automaattiset testit ja esittelyn tarkistuslistat |
| `tekninen/` | [arkkitehtuuri.md](tekninen/arkkitehtuuri.md) | Azure, GitHub Actions, Docker Compose ja pyynnön kulku kaavioina |
| | [tietokanta.md](tekninen/tietokanta.md) | Taulut (ERD), säännöt, triggerit ja lukitus |
| | [migraatiot.md](tekninen/migraatiot.md) | Migraatiotyökalu, komennot, Azure-ajot ja demodata |
| | [api.md](tekninen/api.md) | Kaikki `/api`-reitit, vastaukset ja virheet |
| | [tmdb.md](tekninen/tmdb.md) | TMDB-haku, elokuvien tuonti ja käsin ajettavat synkronointikomennot |

## Kirjoitusohjeet

- Dokumentit kirjoitetaan suomeksi. Taulujen, kenttien, reittien ja koodin nimet pidetään englanniksi.
- Kun muutat koodia, päivitä samaan PR:ään se dokumentti, jota muutos koskee (esim. uusi reitti → `api.md`).
- Älä kirjoita dokumentteihin salasanoja, tokeneita tai `.env`-tiedoston oikeita arvoja.
- Vanhojen muutoslokien (`auth-muutokset.md` ym.) sisältö on siirretty näihin dokumentteihin. Alkuperäiset
  löytyvät Git-historiasta.
- Migraatioiden 003 ja 004 virheilmoitukset viittaavat vanhaan polkuun `docs/tietokanta.md`. Samat ohjeet ovat
  nyt tiedostossa [tekninen/migraatiot.md](tekninen/migraatiot.md). Ajettuja migraatioita ei muokata, joten
  viittaus jää ennalleen. Samoin migraation 003 kommentit viittaavat tiedostoihin `docs/erd.md` ja
  `docs/ryhmat-kehittajalle.md`; niiden sisältö on nyt tiedostossa [tekninen/tietokanta.md](tekninen/tietokanta.md).
