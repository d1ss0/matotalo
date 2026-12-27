// Pelaa opastuksen läpi oikeilla napautuksilla ja tarkistaa, että talo säilyy sivun uudelleenlatauksessa.
import test from 'node:test';
import assert from 'node:assert/strict';
import { avaaPeli, napautaKohtaa, TAIVAS } from './peli.js';

const ASKELIA = 8;

async function valitse(sivu, tyokalu) {
  const nappi = sivu.locator(`.tool[data-id="${tyokalu}"]`);
  if (!await nappi.count()) await sivu.locator(`.ttab[data-tab="${tyokalu === 'tikkaat' ? 'tyo' : 'koti'}"]`).click();
  await nappi.click();
}

const napautaRuutua = (sivu, rivi, sarake) => napautaKohtaa(sivu, sarake + .5, TAIVAS + rivi + .6);

async function odotaAskelta(sivu, n) {
  await sivu.waitForFunction(teksti => document.querySelector('#tut .n')?.textContent === teksti, `${n}/${ASKELIA}`)
    .catch(async () => {
      const nyt = await sivu.locator('#tut').innerText();
      assert.fail(`Opastuksen piti olla askeleessa ${n}/${ASKELIA}, mutta ruudulla on: "${nyt || '(ei opastusta)'}"`);
    });
}

async function vihje(sivu, tyokalu) {
  await sivu.locator(`.tool.hint[data-id="${tyokalu}"]`).waitFor()
    .catch(() => assert.fail(`Opastus ei korosta työkalua "${tyokalu}"`));
}

// Napauttaa pudonneita lehtiä ja kelaa peliä, kunnes mato on vienyt lehden keittiöön.
async function haeLehti(sivu) {
  await valitse(sivu, 'katso');
  let napautettu = false;
  for (let i = 0; i < 120; i++) {
    const tila = await sivu.evaluate(() => {
      const m = window.__mt;
      if (m.G.stats.leafIn) return { valmis: true };
      for (let k = 0; k < 20; k++) m.step(.05); // sekunti peliaikaa
      const lehti = m.leaves.find(l => l.landed && !l.dead && !l.prio);
      return { lehti: lehti && { x: lehti.x, y: lehti.y } };
    });
    if (tila.valmis) break;
    if (tila.lehti && !napautettu) {
      await napautaKohtaa(sivu, tila.lehti.x, tila.lehti.y);
      napautettu = await sivu.evaluate(() => window.__mt.leaves.some(l => l.prio));
    }
  }
  assert.ok(napautettu, 'Lehden napauttaminen ei pyytänyt matoa hakemaan sitä');
}

// Talon pysyvä sisältö. Matojen paikat ja tarpeet muuttuvat koko ajan, joten niitä ei verrata.
const talo = sivu => sivu.evaluate(() => {
  const { G } = window.__mt;
  return {
    huoneet: G.rooms.map(h => `${h.type} ${h.r},${h.c}`),
    ruudukko: G.grid.map(rivi => rivi.map(q => q.t + (q.lad ? '+tikkaat' : '')).join(' ')),
    madot: G.worms.map(m => m.id),
    opastus: G.tut,
  };
});

test('opastus menee läpi ja talo säilyy uudelleenlatauksessa', { timeout: 120_000 }, async t => {
  const { sivu, virheet } = await avaaPeli(t);
  await sivu.locator('#bGo').click();

  // Kivet arvotaan vasta riviltä 3 alaspäin, joten riveille 0–2 voi aina rakentaa.
  await t.test('opastuksen askeleet', async () => {
    await odotaAskelta(sivu, 1);
    await vihje(sivu, 'ulos');
    await valitse(sivu, 'ulos');
    await napautaRuutua(sivu, 1, 15);

    await odotaAskelta(sivu, 2);
    await vihje(sivu, 'kaiva');
    await valitse(sivu, 'kaiva');
    for (const sarake of [17, 18, 19]) await napautaRuutua(sivu, 1, sarake);

    await odotaAskelta(sivu, 3);
    await vihje(sivu, 'keittio');
    await valitse(sivu, 'keittio');
    await napautaRuutua(sivu, 1, 18);

    await odotaAskelta(sivu, 4);
    await vihje(sivu, 'makuu');
    await valitse(sivu, 'makuu');
    await napautaRuutua(sivu, 1, 13);

    await odotaAskelta(sivu, 5);
    await haeLehti(sivu);

    await odotaAskelta(sivu, 6);
    await vihje(sivu, 'kaivo');
    await valitse(sivu, 'kaivo');
    await napautaRuutua(sivu, 0, 23);
    await valitse(sivu, 'kaiva');
    for (const rivi of [1, 2]) await napautaRuutua(sivu, rivi, 23);

    await odotaAskelta(sivu, 7);
    await vihje(sivu, 'kylpy');
    await valitse(sivu, 'kylpy');
    await napautaRuutua(sivu, 1, 11);

    await odotaAskelta(sivu, 8);
    await vihje(sivu, 'kaiva');
    await valitse(sivu, 'kaiva');
    await napautaRuutua(sivu, 2, 17);
    await valitse(sivu, 'tikkaat');
    await napautaRuutua(sivu, 2, 17);

    await sivu.locator('#tut').waitFor({ state: 'hidden' });
    assert.match(await sivu.locator('#banner').innerText(), /matotalo on asuttu/, 'Opastus ei päättynyt onnitteluun');
  });

  await t.test('talo säilyy uudelleenlatauksessa', async () => {
    // Automaattitallennus (8 s välein) toimii ilman sivun sulkemistakin.
    await sivu.waitForFunction(() => JSON.parse(localStorage.getItem('matotalo-v6'))?.tut === -1, null, { timeout: 20_000 })
      .catch(() => assert.fail('Peli ei tallentunut itsestään 20 sekunnissa'));

    // Juuri ennen sivun sulkemista tehty muutos tallentuu sulkemishetkellä.
    await valitse(sivu, 'kaiva');
    await napautaRuutua(sivu, 2, 18);
    const ennen = await talo(sivu);
    assert.deepEqual(ennen.huoneet, ['ulos 1,15', 'keittio 1,18', 'makuu 1,13', 'kylpy 1,11']);
    assert.equal(ennen.ruudukko[2].split(' ')[18], 'tun', 'Viimeinen kaivettu ruutu puuttuu jo ennen latausta');

    await sivu.reload();
    assert.deepEqual(await talo(sivu), ennen, 'Talo muuttui uudelleenlatauksessa');
    await sivu.getByRole('button', { name: 'Jatka peliä' }).click();
    assert.equal(await sivu.locator('#overlay').isVisible(), false, 'Aloitusruutu ei sulkeutunut');
    assert.equal(await sivu.locator('#tut').isVisible(), false, 'Opastus alkoi uudelleen');
  });

  assert.deepEqual(virheet, [], 'Sivulla tapahtui JavaScript-virheitä');
});
