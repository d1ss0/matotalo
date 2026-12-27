# Matotalo – yhteinen

Selainpeli, jossa rakennetaan matojen talo maan alle. Perustuu lapsen piirrokseen.

- Yksi tiedosto: `index.html` (ei taustapalvelinta, ei käännösvaihetta)
- Peli tallentuu selaimen localStorageen laite- ja osoitekohtaisesti
- Fontit (Nunito ja Patrick Hand) ladataan Google Fontsista; ilman verkkoa käytetään varafontteja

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
Toinen testi juhlii juhannuksen ja tarkistaa, että juhlat, ilotulitus ja taulut ilahduttavat matoja.
Kolmas testi tarkistaa, että valikot mahtuvat tabletin ja puhelimen ruudulle eivätkä peitä kartan reunoja.
Neljäs testi tarkistaa korjattuja virheitä: rikkinäisen tallennuksen talteenoton, uuden pelin varoitukset, aarteet, tauon ja kaivon paikan.
Aloitusruudun testi tarkistaa, että tallessa olevaa taloa voi jatkaa ja uusi peli alkaa vasta vahvistuksesta.
Tarvitset Node.js:n (versio 20 tai uudempi). Peli itse ei tarvitse testin paketteja.

Ensimmäisellä kerralla:

```
cd testit
npm install
npx playwright install chromium
```

Testin ajo `testit`-kansiossa (kestää noin 20 sekuntia):

```
npm test
```

Myös salakäytävällä ja myyrän hidastamisella on oma testinsä (`salakaytava.test.js`).
Testi `reunat.test.js` tarkistaa, ettei kaivo näy peilikuvana kartan ulkopuolella.

## Sisältö tällä hetkellä

- 31 x 16 ruudun puutarha ja metsä, josta putoaa lehtiä, vapaa kamera (veto, nipistys, suurennuslasi- ja kohdistusnappi)
- Peli täyttää koko ruudun, ja valikot leijuvat sen päällä: työkalut vasemmalla (pystyruudulla alhaalla), talon luvut ylhäällä. Lukuja napauttamalla aukeaa Talon tila, ja työkaluvalikko sulkeutuu valinnan jälkeen
- Aloitusruutu: pelin avautuessa voi jatkaa tallessa olevaa taloa tai aloittaa uuden pelin
- Peli alkaa pinnalta: madot saapuvat, ja opastus neuvoo kahdeksan askelta (sisäänkäynti, käytävä, keittiö, makuuhuone, lehti, kaivo, kylpyhuone ja alakerta tikkaineen)
- Yläpalkin valikosta voi jatkaa peliä, avata ohjekirjan, vaihtaa äänet ja aloittaa uuden pelin. Uusi peli alkaa suoraan opastuksesta
- Ohjekirjassa on haku ja aiheet. Haku ymmärtää taivutettuja sanoja ja puuttuvia ääkkösiä, ja rakennusten hinnat tulevat pelin omista tiedoista (testi `ohjekirja.test.js`)
- Ääniefektit WebAudiolla (ei äänitiedostoja), mykistys valikosta tai (isolla ruudulla) yläpalkin kaiutinnapista
- Selaimen oma nipistys- ja tuplanapautuszoomaus on estetty (testi `zoomaus.test.js`); kartan nipistys zoomaa vain peliä

### Kaivaminen ja syvyydet

- Kaivaminen napauttamalla tai pitkällä painalluksella ja vedolla: maa lohkeaa paloiksi ja kasautuu, ja multa, savi ja syvämaa käyttäytyvät eri tavoin
- Syvemmällä kaivaminen maksaa enemmän: multa 1 🟫, savi 2 🟫 (5. kerroksesta alkaen) ja syvämaa 3 🟫 (10. kerroksesta alkaen)
- Savessa on kaksi kätkettyä kristalliluolaa ja lähellä pohjaa muinaisen matokaupungin rauniot
- Tikkaat rakennetaan itse kerrosten väliin (Tikkaat-työkalu)
- Sadevesi: sade täyttää pelaajan kaivamat kaivot, ja kaivoissa oleva fyysinen vesi on vesivarasto. Syvään kaivoon tihkuu hitaasti myös pohjavettä, ja käytävän voi viedä kaivon yli siltaa pitkin
- Käytäviin valuneen veden voi kauhoa ämpärillä takaisin kaivoon

### Huoneet ja rakennelmat

- Koti: sisäänkäynti, keittiö, makuuhuone, kaivo, kylpyhuone, ruokakomero, vessa, lastenhuone
- Hyvinvointi: lääkäri, olohuone, askarteluhuone, takkahuone, salainen huone, linnunpelätin
- Salaiseen huoneeseen mahtuu neljä matoa myyrältä piiloon. Kun salaisia huoneita on vähintään kaksi, niiden välillä kulkee salakäytävä, jota madot käyttävät oikotienä
- Osa rakennuksista avautuu matomäärän mukaan: linnunpelätin (5), hissi (8), suurkeittiö ja makuusali (15), suurvarasto (20), Multatorni (22), sienitarha (25), juhlasali (30)
- Multatorni: viisikerroksinen torni nurmelle, johon ylimääräinen multa viedään. Sienitarha muuttaa multaa ruoaksi ilman lehtiä

### Madot

- Madoilla on viisi tarvetta: ruoka, kosteus, lepo, ilo ja terveys. Ne toimivat itse, mutta niitä voi pyytää hakemaan lehtiä tai kokkaamaan
- Nälkäinen mato syö lehden raakana, jos valmista ruokaa ei ole
- Vuoroja ei ole, madot nukkuvat yleensä yöllä
- Lastenhuoneessa syntyy vauvoja, ja madot vanhenevat. Mato voi kuolla vanhuuteen, nälkään, kylmään tai petoihin, ja peli päättyy, jos kaikki madot kuolevat

### Vuodenajat ja tapahtumat

- Vuorokausi ja valaistus, neljä vuodenaikaa (2 pelipäivää / vuodenaika). Kesällä on valoisaa suurimman osan vuorokaudesta, talvella yö on päivää pidempi
- Tapahtumat: sade, kuivuus, rastas, myyrä. Rastas ajetaan pois napauttamalla. Myyrä on sitkeämpi: napautus hidastaa sitä vain hetkeksi, joten madot tarvitsevat piilon. Myyrän rikkomat paikat korjataan Korjaa-työkalulla
- Talvi: pakkasraja, suojasää ja ankarat talvet, lumikasat. Suihkulähteet jäätyvät talveksi ja tippuvat suojasäällä
- Juhannus toisen kesäpäivän iltana: pelaaja valitsee kokolle paikan nurmelta, kerää oksia ja kukkakimppuja ja kokkauttaa juhlaruokaa; madot juhlivat kokon ympärillä seppeleet päässä
- Talvijuhla toisen talvipäivän iltana: pelaaja koristelee juhlahuoneen, tekee lumikasoista lumilyhtyjä ja kokkauttaa juhlaruokaa; juhlassa madot tanssivat ja taivasta napauttamalla saa ilotulituksen
- Mitä paremmin juhla on valmisteltu, sitä kauemmin juhlijoiden juhlamieli kestää (puolesta päivästä kahteen): sen aikana ilo ei kulu itsestään. Ilotulitus ilahduttaa kaikkia hereillä olevia matoja

### Aarteet ja tehtävät

- Kaivaessa löytyy aarteita, jotka madot kantavat aarrekammioon. Niillä rakennetaan taulu (2 💰), kristallikruunu (5 💰) ja suihkulähde (8 💰). Madot pysähtyvät välillä ihailemaan taulua tai kruunua ja ilahtuvat
- Yläpalkin tehtävänappi näyttää kolme tehtävää kerrallaan, ja palkintona saa aarteita. Matomäärätavoitteita on 40 matoon asti, ja kun valmiit tehtävät loppuvat, peli keksii uusia

## Seuraavaksi

- Lisää petoja ja viimeistelyä
