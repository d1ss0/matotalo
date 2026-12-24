// Tarkistaa, että juhannus juhlitaan kokolla, hyvin valmisteltu juhla palkitsee pidemmällä juhlamielellä,
// ilotulitus ilahduttaa myös muita kuin juhlijoita ja madot pysähtyvät ihailemaan taulua.
import test from 'node:test';
import assert from 'node:assert/strict';
import { avaaPeli, napautaKohtaa, TAIVAS } from './peli.js';

const PAIVA = 170, VUODENAIKA = 2 * PAIVA, KOKKO = 18;

// Pieni valmis talo, jossa on kuusi matoa. Vaaroja ei tule, ja tarpeet pidetään kunnossa kelauksen aikana.
async function rakennaTalo(sivu, aika) {
  await sivu.locator('#bGo').click();
  await sivu.locator('#tutSkip').click();
  await sivu.evaluate(aika => {
    const { G, addRoom, spawnWorm } = window.__mt;
    for (const r of [1, 2]) for (let c = 9; c <= 20; c++) G.grid[r][c].t = 'tun';
    G.grid[1][12].lad = true;
    addRoom('ulos', 1, 14); addRoom('keittio', 2, 9); addRoom('olo', 2, 16);
    G.worms.length = 0;
    for (let i = 0; i < 6; i++) { const m = spawnWorm(2, 10 + i, false); m.age = 200; m.life = 1e6; }
    G.time = aika; G.nextEvent = 1e6; G.stats.firstDone = true;
    window.__mt.step(.05);
    window.kelaa = (s, joka = () => {}) => {
      for (let t = 0; t < s; t += .05) {
        for (const m of G.worms) { Object.assign(m.needs, { ruoka: 90, kosteus: 90, terveys: 100, lepo: 90 }); m.wc = 0; }
        G.nextEvent = 1e6; window.__mt.step(.05); joka();
      }
    };
  }, aika);
}

async function juhannus(t, valmistele) {
  const { sivu, virheet } = await avaaPeli(t);
  await rakennaTalo(sivu, VUODENAIKA + 5);
  await sivu.locator('.ttab[data-tab="hyva"]').click();
  await sivu.locator('.tool[data-id="juhannus"]').click();
  await napautaKohtaa(sivu, KOKKO + .5, TAIVAS - .5);
  assert.equal(await sivu.evaluate(() => window.__mt.fest().place), KOKKO, 'Kokko ei tullut napautettuun kohtaan');
  if (valmistele) {
    for (let i = 0; i < 40; i++) {
      const x = await sivu.evaluate(() => { window.kelaa(4); return window.__mt.fest().items[0]?.x; });
      if (x !== undefined) await napautaKohtaa(sivu, x, TAIVAS - .25);
      if (await sivu.evaluate(() => { const f = window.__mt.fest(); return f.puu >= 5 && f.kukka >= 3; })) break;
    }
    await sivu.evaluate(() => { const { G, fest } = window.__mt; G.stats.cookTot = fest().cook0 + fest().meals; });
  }
  else await sivu.evaluate(() => { window.__mt.fest().meals = 999; }); // madot eivät ehdi kokata itse tarpeeksi
  const tulos = await sivu.evaluate(() => {
    const m = window.__mt, f = m.fest(), aarteet = m.G.aarteet || 0;
    let enint = 0;
    while (f.phase !== 'ohi' && m.seasonI() === 1) window.kelaa(1, () => { enint = Math.max(enint, m.G.worms.filter(m.feasting).length); });
    const w = m.G.worms[0], ilo = w.needs.ilo, kesto = (w.mieliT - m.G.time) / 170;
    return { enint, ilo, kesto, vieraat: f.guests, palkinto: m.G.aarteet - aarteet, vaiheet: m.festSteps(f).map(q => q.ok) };
  });
  assert.deepEqual(virheet, [], 'Sivulla tapahtui JavaScript-virheitä');
  return tulos;
}

test('hyvin valmisteltu juhannus antaa pidemmän juhlamielen', { timeout: 120_000 }, async t => {
  const hieno = await juhannus(t, true), vaatimaton = await juhannus(t, false);
  assert.deepEqual(hieno.vaiheet, [true, true, true, true]);
  for (const j of [hieno, vaatimaton]) {
    assert.equal(j.vieraat, 6, 'Kaikki madot eivät tulleet kokolle');
    assert.equal(j.enint, 6, 'Kaikki madot eivät olleet kokolla yhtä aikaa');
    assert.ok(j.ilo > 99, `Juhlijan ilo ei noussut täyteen (${j.ilo})`);
  }
  assert.equal(hieno.palkinto, 4);
  assert.equal(vaatimaton.palkinto, 1);
  assert.ok(Math.abs(hieno.kesto - 2) < .02 && Math.abs(vaatimaton.kesto - .5) < .02, `Juhlamielen kestot: ${hieno.kesto} ja ${vaatimaton.kesto}`);
});

test('raketti ja taulu ilahduttavat', { timeout: 60_000 }, async t => {
  const { sivu, virheet } = await avaaPeli(t);
  await rakennaTalo(sivu, 40);
  const tulos = await sivu.evaluate(() => {
    const m = window.__mt, [valveilla, nukkuja] = m.G.worms;
    m.G.worms.forEach(w => { w.needs.ilo = 50; w.state = 'idle'; w.timer = 99; });
    nukkuja.state = 'sleep'; nukkuja.nap = true; nukkuja.needs.lepo = 30;
    m.rocket(15, 1);
    while (m.rockets.length) m.step(.05);
    const raketti = { valveilla: valveilla.needs.ilo, nukkuja: nukkuja.needs.ilo };
    m.G.rooms.find(h => h.type === 'olo').deco = { taulu: true };
    // Tylsistyneet madot hakeutuvat olohuoneeseen, jossa taulu on.
    let ihailut = 0;
    for (let s = 0; s < 80 && !ihailut; s++) {
      for (const w of m.G.worms) w.needs.ilo = 45;
      window.kelaa(1, () => { ihailut += m.floats.some(f => f.txt.startsWith('Kaunis')) ? 1 : 0; });
    }
    return { raketti, ihailut };
  });
  assert.ok(tulos.raketti.valveilla > 51 && tulos.raketti.nukkuja < 50, `Raketin ilo: ${JSON.stringify(tulos.raketti)}`);
  assert.ok(tulos.ihailut > 0, 'Yksikään mato ei pysähtynyt ihailemaan taulua');
  assert.deepEqual(virheet, [], 'Sivulla tapahtui JavaScript-virheitä');
});
