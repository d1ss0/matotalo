// Tarkistaa aiemmin korjatut virheet, jotta ne eivät palaa.
import test from 'node:test';
import assert from 'node:assert/strict';
import { avaaPeli, TAIVAS } from './peli.js';

const AVAIN = 'matotalo-v6';

async function aloita(sivu) {
  await sivu.locator('#bGo').click();
  await sivu.locator('#tutSkip').click();
}

// Kelaa minuutin niin, että madot näkevät nälkää. Palauttaa, näkyikö varoitus.
const naannyta = sivu => sivu.evaluate(() => {
  const { G, step } = window.__mt;
  document.getElementById('banner').textContent = ''; // edellisen pelin varoitus ei kelpaa
  for (let t = 0; t < 60; t += .05) {
    G.nextEvent = 1e6;
    for (const w of G.worms) { w.needs.ruoka = 0; w.needs.terveys = 100; }
    step(.05);
    if (document.getElementById('banner').textContent.includes('näkee nälkää')) return true;
  }
  return false;
});

test('tallennus, jota ei saada auki, jää talteen', { timeout: 60_000 }, async t => {
  const rikki = '{"grid":[[1]],"vanha":"talo"}';
  const { sivu, virheet } = await avaaPeli(t, undefined, rikki);
  assert.match(await sivu.locator('#card').innerText(), /Vanhaa taloa ei saatu auki/);
  const talteen = () => sivu.evaluate(k => [k, k + '-talteen', k + '-talteen2'].map(a => localStorage.getItem(a)), AVAIN);
  await sivu.evaluate(() => window.__mt.save());
  let [nyt, eka, toka] = await talteen();
  assert.notEqual(nyt, rikki, 'Uusi peli ei tallentunut');
  assert.deepEqual([eka, toka], [rikki, null]);

  // Toinenkin rikkinäinen tallennus säilyy, eikä se korvaa ensimmäistä.
  await sivu.evaluate(k => { Storage.prototype.setItem.call(localStorage, k, 'x'); Storage.prototype.setItem = () => {}; }, AVAIN);
  await sivu.reload();
  [nyt, eka, toka] = await talteen();
  assert.deepEqual([eka, toka], [rikki, 'x']);
  assert.deepEqual(virheet, []);
});

test('jos talteenotto ei onnistu, vanhaa tallennusta ei korvata', { timeout: 60_000 }, async t => {
  const { sivu } = await avaaPeli(t, undefined, '{}');
  await sivu.addInitScript(k => {
    Storage.prototype.setItem.call(localStorage, k, 'rikki');
    const aseta = Storage.prototype.setItem;
    Storage.prototype.setItem = function (a, v) { if (a.includes('-talteen')) throw new Error('täynnä'); aseta.call(this, a, v); };
  }, AVAIN);
  await sivu.reload();
  await sivu.evaluate(() => window.__mt.save());
  assert.equal(await sivu.evaluate(k => localStorage.getItem(k), AVAIN), 'rikki');
});

test('tallennuksen teksti ei pääse sivulle HTML:nä', { timeout: 60_000 }, async t => {
  const { sivu } = await avaaPeli(t);
  await aloita(sivu);
  const s = await sivu.evaluate(k => {
    const m = window.__mt; m.G.worms[0].name = '<img src=x onerror="window.osui=1">Matti'; m.save(); return localStorage.getItem(k);
  }, AVAIN);
  const { sivu: toinen } = await avaaPeli(t, undefined, s);
  await toinen.locator('#bGo').click();
  await toinen.evaluate(() => {
    const m = window.__mt, w = m.G.worms.find(w => w.name.includes('Matti'));
    m.tool = 'katso'; m.tap(w.x * m.cam.S, (w.y - .2) * m.cam.S);
  });
  assert.match(await toinen.locator('#info').innerText(), /Matti/);
  assert.equal(await toinen.locator('#info img[src="x"]').count(), 0);
});

test('nälkävaroitus näkyy myös uudessa pelissä', { timeout: 60_000 }, async t => {
  const { sivu } = await avaaPeli(t);
  await aloita(sivu);
  await sivu.evaluate(() => { window.__mt.G.time = 3000; });
  assert.ok(await naannyta(sivu), 'Varoitus puuttui jo ensimmäisestä pelistä');
  await sivu.locator('#bHelp').click();
  await sivu.locator('#bNew').click();
  await sivu.locator('#bNew').click();
  await sivu.locator('#tutSkip').click();
  assert.ok(await naannyta(sivu), 'Varoitus puuttui uudesta pelistä');
});

test('kuolleen madon varaama aarre vapautuu', { timeout: 60_000 }, async t => {
  const { sivu } = await avaaPeli(t);
  await aloita(sivu);
  const tulos = await sivu.evaluate(k => {
    const m = window.__mt, { G } = m;
    for (let c = 5; c <= 25; c++) G.grid[1][c].t = 'tun';
    m.addRoom('ulos', 1, 14); m.addRoom('aarre', 1, 5);
    G.worms.length = 0; G.stats.firstDone = true;
    const w = m.spawnWorm(1, 8, false); w.age = 200; w.life = 1e6;
    G.treasures = [{ id: 9999, r: 1, c: 24, k: 'kide', claim: 0 }];
    for (let i = 0; i < 600 && G.treasures[0].claim !== w.id; i++) {
      G.nextEvent = 1e6; for (const n in w.needs) w.needs[n] = 90; m.step(.05);
    }
    const varattu = G.treasures[0].claim === w.id;
    m.killWorm(w, 'myyra');
    const vapaa = G.treasures[0].claim === 0;
    // vanhoissa tallennuksissa aarre voi olla jo jumissa
    G.worms.length = 0; m.spawnWorm(1, 20, false); G.treasures[0].claim = w.id; m.save();
    return { varattu, vapaa, tallennus: localStorage.getItem(k) };
  }, AVAIN);
  assert.deepEqual([tulos.varattu, tulos.vapaa], [true, true]);
  const { sivu: toinen } = await avaaPeli(t, undefined, tulos.tallennus);
  assert.notEqual(await toinen.evaluate(() => window.__mt.G.treasures[0]?.claim), JSON.parse(tulos.tallennus).treasures[0].claim);
});

test('kortin sulkeminen ei lopeta taukoa', { timeout: 60_000 }, async t => {
  const { sivu } = await avaaPeli(t);
  await aloita(sivu);
  const kulkee = async () => {
    const aika = () => sivu.evaluate(() => window.__mt.G.time), a = await aika();
    await sivu.waitForTimeout(400);
    return await aika() > a;
  };
  await sivu.locator('#bQuest').click();
  await sivu.locator('#bGo').click();
  assert.equal(await kulkee(), true, 'Peli jäi tauolle kortin jälkeen');
  await sivu.locator('#bSpeed').click();
  await sivu.locator('#bSpeed').click();
  await sivu.locator('#bQuest').click();
  await sivu.locator('#bGo').click();
  assert.equal(await kulkee(), false, 'Tauko päättyi kortin sulkemiseen');
  await sivu.locator('#bHelp').click();
  await sivu.locator('#bNew').click();
  await sivu.locator('#bNew').click();
  assert.equal(await kulkee(), true, 'Uusi peli jäi tauolle');
});

test('kaivoa tai hissiä ei voi tehdä suihkulähteen tai pelättimen alle', { timeout: 60_000 }, async t => {
  const { sivu } = await avaaPeli(t);
  await aloita(sivu);
  const ruudut = await sivu.evaluate(TAIVAS => {
    const m = window.__mt, { G } = m, S = m.cam.S;
    G.multa = 140; G.maxWorms = 8; G.fountains = [4]; G.crows = [8];
    for (const tool of ['kaivo', 'hissi']) for (const c of [4, 8]) { m.tool = tool; m.tap((c + .5) * S, (TAIVAS + .5) * S); }
    m.tool = 'kaivo'; m.tap(12.5 * S, (TAIVAS + .5) * S);
    return [4, 8, 12].map(c => G.grid[0][c].t);
  }, TAIVAS);
  assert.deepEqual(ruudut, ['soil', 'soil', 'well']);
});
