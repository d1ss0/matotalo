// Tarkistaa ohjekirjan haun ja aiheet sekä sen, että uuden pelin saa valikosta ilman ohjeiden selaamista.
import test from 'node:test';
import assert from 'node:assert/strict';
import { avaaPeli } from './peli.js';

const RUUDUT = { tabletti: [1180, 820], 'puhelin pysty': [390, 844], 'pieni puhelin': [360, 640], 'puhelin vaaka': [844, 390] };

async function aloita(t, koko) {
  const peli = await avaaPeli(t, koko);
  await peli.sivu.locator('#bGo').click();
  await peli.sivu.locator('#tutSkip').click();
  return peli;
}

test('ohjekirjan haku', { timeout: 60_000 }, async t => {
  const { sivu, virheet } = await aloita(t);
  await sivu.locator('#bHelp').click();
  const hae = async sana => {
    await sivu.locator('#hSearch').fill(sana);
    return sivu.locator('.hitem > div > b').allInnerTexts();
  };
  // [haku, otsikko, jonka pitää löytyä]: taivutus, puuttuvat ääkköset, kysymys ja hakusana, jota teksti ei sisällä
  for (const [sana, otsikko] of [['myyrä', 'Myyrä'], ['MYYRA', 'Myyrä'], ['kaivolla', 'Kaivo'], ['vesi', 'Kaivo'], ['miten saan lisää multaa?', 'Multa'],
    ['tulva', 'Vettä käytävissä'], ['lintu', 'Rastas'], ['wc', 'Vessa ja sotku'], ['sienitarha', 'Sienitarha'], ['uusi peli', 'Uusi peli']])
    assert.ok((await hae(sana)).includes(otsikko), `Haku "${sana}" ei löytänyt kohtaa ${otsikko}`);
  assert.equal((await hae('myyrä'))[0], 'Myyrä', 'Otsikko-osuma ei ole ensimmäisenä');
  assert.match(await sivu.locator('#hBody mark').first().innerText(), /myyrä/i);
  assert.ok(!(await hae('ilo')).includes('Salakäytävä'), 'Lyhyt sana löytyi keskeltä toista sanaa (piilo)');
  assert.deepEqual(await hae('qwertyqwerty'), []);
  assert.match(await sivu.locator('#hBody').innerText(), /ei löytynyt/);
  assert.deepEqual(await hae('<img src=x onerror=1>'), []);

  await sivu.locator('#hClear').click();
  assert.equal(await sivu.locator('.topic').count(), 8);
  await sivu.locator('.topic', { hasText: 'Rakennukset' }).click();
  assert.match(await sivu.locator('#hBody').innerText(), /Hissi\s+30 🟫 · avautuu, kun talossa on asunut 8 matoa/);
  await sivu.locator('#hBack').click();
  assert.equal(await sivu.locator('.topic').count(), 8);
  await sivu.locator('#bGo').click();
  assert.equal(await sivu.locator('#overlay').isVisible(), false);
  assert.deepEqual(virheet, []);
});

for (const [nimi, [width, height]] of Object.entries(RUUDUT)) {
  test(`valikko ja uusi peli: ${nimi}`, { timeout: 60_000 }, async t => {
    const { sivu, virheet } = await aloita(t, { width, height });
    const mahtuu = async kohta => assert.deepEqual(await sivu.evaluate(() => {
      const viat = [];
      for (const e of document.querySelectorAll('#overlay button, #hud .panel, #hud button')) {
        if (!e.offsetParent) continue;
        const b = e.getBoundingClientRect();
        if (b.left < 0 || b.right > innerWidth + .5 || (!e.closest('#hBody') && (b.top < 0 || b.bottom > innerHeight + .5))) viat.push(e.id || e.className);
        if (e.scrollWidth > e.clientWidth + 1) viat.push(`${e.id || e.className}: sisältö ei mahdu`);
      }
      return viat;
    }), [], kohta);
    await mahtuu('yläpalkki');
    await sivu.evaluate(() => { window.__mt.addRoom('keittio', 1, 15); });

    // Ohjekirjasta palataan valikkoon ja valikosta peliin.
    await sivu.locator('#bMenu').click();
    await mahtuu('valikko');
    await sivu.locator('#bGuide').click();
    await mahtuu('ohjekirja');
    await sivu.locator('#bGo').click();
    const aanet = await sivu.locator('#bSnd').innerText();
    await sivu.locator('#bSnd').click();
    assert.notEqual(await sivu.locator('#bSnd').innerText(), aanet);
    await sivu.locator('#bGo').click();
    assert.equal(await sivu.locator('#overlay').isVisible(), false);

    // Kaksoisnapautus ei hävitä taloa. Uusi peli alkaa suoraan opastuksesta.
    const huoneita = () => sivu.evaluate(() => window.__mt.G.rooms.length);
    await sivu.locator('#bMenu').click();
    await sivu.locator('#bNew').dblclick();
    assert.equal(await huoneita(), 1);
    if (await sivu.locator('#bBack').count()) await sivu.locator('#bBack').click();
    await sivu.locator('#bNew').click();
    await sivu.locator('#bYes').click();
    assert.equal(await sivu.locator('#overlay').isVisible(), false);
    assert.equal(await huoneita(), 0);
    await sivu.locator('#tut', { hasText: '1/8' }).waitFor();
    assert.deepEqual(virheet, []);
  });
}
