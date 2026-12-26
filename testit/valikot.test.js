// Tarkistaa eri ruuduilla, että peli täyttää ruudun, valikot mahtuvat näkyviin eivätkä mene päällekkäin,
// kartan kulmaruudut saa esiin valikoiden alta ja työkaluvalikko väistyy valinnan jälkeen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { avaaPeli } from './peli.js';

const RUUDUT = { 'tabletti vaaka': [1180, 820], 'tabletti pysty': [820, 1180], 'puhelin pysty': [390, 844], 'puhelin vaaka': [844, 390] };

for (const [nimi, [width, height]] of Object.entries(RUUDUT)) {
  test(`valikot: ${nimi}`, { timeout: 60_000 }, async t => {
    const { sivu, virheet } = await avaaPeli(t, { width, height });
    await sivu.locator('#bGo').click();
    await sivu.locator('#tutSkip').click();
    await sivu.evaluate(() => { const { G } = window.__mt; G.aarteet = 25; G.multa = 140; G.nextEvent = 1e6; });
    await sivu.waitForTimeout(400); // yläpalkki päivittyy neljä kertaa sekunnissa

    const tarkistaPaikat = () => sivu.evaluate(() => {
      const viat = [], alueet = [...document.querySelectorAll('#ui .panel')].filter(e => e.offsetParent && e.id !== 'banner' && !e.contains(document.getElementById('banner')))
        .map(e => ({ nimi: e.id || e.className, b: e.getBoundingClientRect(), e }));
      for (const { nimi, b, e } of alueet) {
        if (b.left < 0 || b.top < 0 || b.right > innerWidth + .5 || b.bottom > innerHeight + .5) viat.push(`${nimi} ei mahdu ruudulle`);
        if (e.scrollWidth > e.clientWidth + 1) viat.push(`${nimi}: sisältö ei mahdu`);
      }
      alueet.forEach((a, i) => alueet.slice(i + 1).forEach(c => {
        if (a.b.left < c.b.right - 1 && c.b.left < a.b.right - 1 && a.b.top < c.b.bottom - 1 && c.b.top < a.b.bottom - 1) viat.push(`${a.nimi} ja ${c.nimi} ovat päällekkäin`);
      }));
      return viat;
    });
    assert.deepEqual(await tarkistaPaikat(), []);
    const alue = await sivu.locator('#cv').boundingBox();
    assert.deepEqual([alue.width, alue.height], [width, height], 'Peli ei täytä ruutua');

    // Kartan kulmaruutujen keskikohdissa päällimmäisenä on peli, kun kamera viedään kulmaan.
    const peitossa = await sivu.evaluate(() => {
      const m = window.__mt, W = m.G.grid[0].length, H = m.G.grid.length + 3;
      return [[.5, .5], [W - .5, .5], [.5, H - .5], [W - .5, H - .5]].filter(([x, y]) => {
        m.lookAt(x, y); const { camX, camY, S } = m.cam;
        return document.elementFromPoint(x * S - camX, y * S - camY)?.id !== 'cv';
      });
    });
    assert.deepEqual(peitossa, [], 'Valikko peittää kartan kulman');

    await sivu.locator('.ttab[data-tab="koti"]').click();
    assert.deepEqual(await tarkistaPaikat(), []);
    await sivu.locator('.tool[data-id="lasten"]').click();
    assert.equal(await sivu.locator('.fly').count(), 0, 'Työkaluvalikko jäi auki');
    assert.match(await sivu.locator('#info').innerText(), /Lastenhuone/);
    assert.deepEqual(await tarkistaPaikat(), []);

    await sivu.locator('#stats').click();
    assert.match(await sivu.locator('#card').innerText(), /Talon tila[\s\S]*Piilopaikat/);
    await sivu.locator('#bGo').click();
    assert.equal(await sivu.locator('#overlay').isVisible(), false);
    assert.deepEqual(virheet, [], 'Sivulla tapahtui JavaScript-virheitä');
  });
}
