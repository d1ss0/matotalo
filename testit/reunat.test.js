// Tarkistaa, ettei kartan yli jäävällä kaistaleella näy kaivoa tai muuta, mitä kartalla ei ole:
// reunimmaiseen sarakkeeseen kaivettu kaivo ei saa muuttaa kartan ulkopuolista maata.
import test from 'node:test';
import assert from 'node:assert/strict';
import { avaaPeli, TAIVAS } from './peli.js';

test('kaivo ei peilaudu kartan ulkopuolelle', { timeout: 60_000 }, async t => {
  const { sivu, virheet } = await avaaPeli(t, { width: 390, height: 844 });
  await sivu.locator('#bGo').click();
  await sivu.locator('#tutSkip').click();

  // Kaistaleiden kuvapisteet oikealta (kartan vieressä) ja alhaalta (viimeisen sarakkeen alla).
  const kaistaleet = () => sivu.evaluate(async taivas => {
    const m = window.__mt, W = m.G.grid[0].length, H = m.G.grid.length + taivas, cv = document.getElementById('cv');
    m.G.time = 30; m.G.nextEvent = 1e6;
    m.lookAt(W + 5, H + 5);
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))));
    const { camX, camY, S, viewW, viewH } = m.cam, k = cv.width / viewW, c = cv.getContext('2d');
    const x = W * S - camX, y = H * S - camY;
    if (viewW - x < 20 || viewH - y < 20) throw new Error('Kartan ulkopuoli ei ole näkyvissä');
    const lue = (x, y, w, h) => [...c.getImageData(x * k, y * k, w * k, h * k).data];
    return { oikea: lue(x + 8, y - 4 * S, viewW - x - 8, 4 * S), ala: lue(x - S, y + 8, S, viewH - y - 8) };
  }, TAIVAS);
  const ero = (a, b) => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length;

  const ennen = await kaistaleet();
  await sivu.evaluate(() => {
    const { G, syncTerrain } = window.__mt, sarake = G.grid[0].length - 1;
    for (const rivi of G.grid) rivi[sarake].t = 'well';
    syncTerrain();
  });
  const jalkeen = await kaistaleet();
  for (const puoli of ['oikea', 'ala'])
    assert.ok(ero(ennen[puoli], jalkeen[puoli]) < 1.5, `Kaivo näkyy kartan ulkopuolella (${puoli}, ero ${ero(ennen[puoli], jalkeen[puoli]).toFixed(1)})`);
  assert.deepEqual(virheet, []);
});
