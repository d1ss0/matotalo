// Tarkistaa, ettei selain zoomaa sivua nipistyksestä eikä tuplanapautuksesta, mutta pelin oma nipistyszoomaus toimii.
// Safari ei noudata viewportin zoomauskieltoa, joten kielto poistetaan testin sivulta: muiden estojen pitää riittää.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const OSOITE = 'http://matotalo.test/';

test('selain ei zoomaa sivua, peli zoomaa karttaa', { timeout: 60_000 }, async t => {
  const alkuperainen = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const html = alkuperainen.replace(', maximum-scale=1, user-scalable=no', '');
  assert.notEqual(html, alkuperainen, 'Viewportin zoomauskieltoa ei löytynyt');
  const selain = await chromium.launch();
  t.after(() => selain.close());
  const sivu = await selain.newPage({ viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: true });
  sivu.setDefaultTimeout(10_000);
  const virheet = [];
  sivu.on('pageerror', e => virheet.push(e.message));
  await sivu.route('**/*', reitti =>
    reitti.request().url() === OSOITE
      ? reitti.fulfill({ contentType: 'text/html; charset=utf-8', body: html })
      : reitti.abort());
  await sivu.goto(OSOITE);

  // Kaksi sormea loittonee toisistaan kohdan (x, y) ympärillä. Liikkeen pitää olla leveä: Chromium ei pidä alle parinsadan pikselin elettä nipistyksenä.
  const cdp = await sivu.context().newCDPSession(sivu);
  const kosketa = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  const nipista = async (x, y, pysty = false) => {
    const sormet = d => [-d, d].map((s, id) => pysty ? { x, y: y + s, id } : { x: x + s, y, id });
    await kosketa('touchStart', sormet(50));
    for (let d = 60; d <= 180; d += 10) {
      await kosketa('touchMove', sormet(d));
      await sivu.waitForTimeout(16);
    }
    await kosketa('touchEnd', []);
    await sivu.waitForTimeout(300);
  };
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
    await nipista(...await keskelta(valitsin), valitsin === '.rail');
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
