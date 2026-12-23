# Matotalo – yhteinen

Selainpeli, jossa rakennetaan matojen talo maan alle. Perustuu lapsen piirrokseen.

- Yksi tiedosto: `index.html` (ei taustapalvelinta, ei käännösvaihetta)
- Peli tallentuu selaimen localStorageen laite- ja osoitekohtaisesti
- Fontti (Patrick Hand) ladataan Google Fontsista; ilman verkkoa käytetään varafonttia

## Ajaminen

Avaa `index.html` selaimessa tai tarjoile se millä tahansa staattisella web-palvelimella:

```
python3 -m http.server 8080
```

## Docker

```
git pull
docker compose up -d --build
```

Portit ja verkot kuuluvat omaan tiedostoosi `docker-compose.override.yml`, jota ei viedä repoon.
Docker Compose yhdistää sen automaattisesti. Esimerkiksi portin julkaisu:

```
services:
  matotalo:
    ports:
      - "8080:80"
```

Tabletilla: avaa osoite selaimessa ja valitse "Lisää Koti-valikkoon", niin peli
aukeaa omasta kuvakkeestaan koko näytöllä.

## Testi

Selaintesti pelaa opastuksen läpi ja tarkistaa, että talo säilyy sivun uudelleenlatauksessa.
Tarvitset Node.js:n (versio 20 tai uudempi). Peli itse ei tarvitse testin paketteja.

Ensimmäisellä kerralla:

```
cd testit
npm install
npx playwright install chromium
```

Testin ajo `testit`-kansiossa (kestää noin 15 sekuntia):

```
npm test
```

## Sisältö tällä hetkellä

- 31 x 16 ruudun puutarha ja metsä, josta putoaa lehtiä, vapaa kamera (veto, nipistys, 🔍, 🏠)
- Kaivaminen napauttamalla tai pitkällä painalluksella ja vedolla: maa lohkeaa paloiksi ja kasautuu, ja multa, savi ja syvämaa käyttäytyvät eri tavoin
- Vuorokausi ja valaistus, neljä vuodenaikaa (2 pelipäivää / vuodenaika)
- Tapahtumat: sade, kuivuus, rastas, myyrä
- Huoneet: keittiö, ruokakomero, makuuhuone, kylpyhuone, lastenhuone, lääkäri, olohuone, askarteluhuone, takkahuone, salainen huone
- Talvi: pakkasraja, suojasää ja ankarat talvet, lumikasat
- Talvijuhla toisen talvipäivän iltana: pelaaja koristelee juhlahuoneen, tekee lumikasoista lumilyhtyjä ja kokkauttaa juhlaruokaa; juhlassa madot tanssivat ja taivasta napauttamalla saa ilotulituksen
- Peli alkaa pinnalta: madot saapuvat, ja opastus neuvoo askel kerrallaan (portaat, käytävä, keittiö, makuuhuone, lehti, kaivo, kellari ja kylpyhuone)
- Tikkaat rakennetaan itse kerrosten väliin (Tikkaat-työkalu); vuoroja ei ole, madot nukkuvat yleensä yöllä
- Sadevesi: sade täyttää pelaajan kaivamat kaivot, ja kaivoissa oleva fyysinen vesi on vesivarasto
- Isot rakennukset avautuvat matomäärän mukaan: hissi (8), suurkeittiö ja makuusali (15), suurvarasto (20), Multatorni (22), sienitarha (25), juhlasali (30)
- Multatorni: viisikerroksinen torni nurmelle, johon ylimääräinen multa viedään. Sienitarha muuttaa multaa ruoaksi ilman lehtiä
- Tehtäviä riittää 40 matoon asti
- Ääniefektit WebAudiolla (ei äänitiedostoja), mykistys 🔊-napista

## Seuraavaksi

- Yhdyskunnan kasvu ja virstanpylväät
- Lisää petoja ja viimeistelyä
