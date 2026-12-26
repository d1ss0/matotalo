// Tarkistaa, ettei selain zoomaa sivua nipistyksestä eikä tuplanapautuksesta, mutta pelin oma nipistyszoomaus toimii.
// Safari ei noudata viewportin zoomauskieltoa, joten kielto poistetaan testin sivulta: muiden estojen pitää riittää.
import test from 'node:test';
import assert from 'node:assert/strict';
import { avaaPeli } from './peli.js';

test('selain ei zoomaa sivua, peli zoomaa karttaa', { timeout: 60_000 }, async t => {
  const { sivu, virheet } = await avaaPeli(t, { width: 1180, height: 820 }, {
    selainAsetukset: { hasTouch: true, isMobile: true },
    muokkaa: html => {
      const ilman = html.replace(/, maximum-scale=1, user-scalable=no/, '');
      assert.notEqual(ilman, html, 'Viewportin zoomauskieltoa ei löytynyt');
      return ilman;
    },
  });
  const cdp = await sivu.context().newCDPSession(sivu);
  const nipista = (x, y) => cdp.send('Input.synthesizePinchGesture', { x, y, scaleFactor: 2, relativeSpeed: 800, gestureSourceType: 'touch' });
  const keskelta = async valitsin => {
    const b = await sivu.locator(valitsin).boundingBox();
    return [b.x + b.width / 2, b.y + b.height / 2];
  };
  const sivunZoomi = () => sivu.evaluate(() => visualViewport.scale);
  const pelinZoomi = () => sivu.evaluate(() => window.__mt.cam.S);

  await nipista(590, 410);
  assert.equal(await sivunZoomi(), 1, 'Aloitusikkunan nipistys zoomasi sivua');
  await sivu.locator('#bGo').tap();
  await sivu.locator('#tutSkip').tap();

  for (const valitsin of ['#stats', '.rail']) {
    const ennen = await pelinZoomi();
    await nipista(...await keskelta(valitsin));
    assert.equal(await sivunZoomi(), 1, `Nipistys kohdassa ${valitsin} zoomasi sivua`);
    assert.equal(await pelinZoomi(), ennen, `Nipistys kohdassa ${valitsin} zoomasi peliä`);
  }

  const [x, y] = await keskelta('#clock');
  await sivu.touchscreen.tap(x, y);
  await sivu.touchscreen.tap(x, y);
  await sivu.waitForTimeout(500);
  assert.equal(await sivunZoomi(), 1, 'Tuplanapautus zoomasi sivua');

  const ennen = await pelinZoomi();
  await nipista(700, 500);
  assert.ok(await pelinZoomi() > ennen * 1.2, 'Pelin oma nipistyszoomaus ei toimi');
  assert.equal(await sivunZoomi(), 1, 'Kartan nipistys zoomasi sivua');
  assert.deepEqual(virheet, []);
});
