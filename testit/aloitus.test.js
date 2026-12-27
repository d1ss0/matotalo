// Tarkistaa aloitusruudun: ensimmäisellä kerralla alkaa uusi peli, myöhemmin voi jatkaa taloa tai aloittaa alusta.
import test from 'node:test';
import assert from 'node:assert/strict';
import { avaaPeli } from './peli.js';

const nappi = (sivu, name) => sivu.getByRole('button', { name, exact: true });
const huoneita = sivu => sivu.evaluate(() => window.__mt.G.rooms.length);

test('aloitusruutu: jatka tai aloita uusi peli', { timeout: 60_000 }, async t => {
  const { sivu, virheet } = await avaaPeli(t);

  // Ensimmäisellä kerralla ei ole mitään jatkettavaa, ei myöskään jos sivu ladataan ennen aloittamista.
  await sivu.reload();
  assert.equal(await nappi(sivu, 'Jatka peliä').count(), 0);
  await nappi(sivu, 'Aloita uusi peli').click();
  await sivu.locator('#tutSkip').click();
  await sivu.evaluate(() => { window.__mt.addRoom('keittio', 1, 15); });

  // Peli odottaa aloitusruudun takana, ja Jatka palaa samaan taloon.
  await sivu.reload();
  assert.match(await sivu.locator('#card').innerText(), /Kevät, päivä 1\s*4 matoa, 1 huone/);
  assert.equal(await sivu.locator('#stats').isVisible(), false, 'Yläpalkki näkyy aloitusruudun takana');
  const aika = () => sivu.evaluate(() => window.__mt.G.time);
  const ennen = await aika();
  await sivu.waitForTimeout(300);
  assert.equal(await aika(), ennen, 'Peli kulkee aloitusruudun takana');
  await nappi(sivu, 'Jatka peliä').click();
  assert.equal(await sivu.locator('#stats').isVisible(), true);
  await sivu.waitForFunction(e => window.__mt.G.time > e, ennen);
  assert.equal(await huoneita(sivu), 1);

  // Kaksoisnapautus tai peruminen ei hävitä taloa.
  await sivu.reload();
  await nappi(sivu, 'Uusi peli').dblclick();
  assert.equal(await huoneita(sivu), 1, 'Kaksoisnapautus hävitti talon');
  if (await nappi(sivu, 'Takaisin').count()) await nappi(sivu, 'Takaisin').click();
  await nappi(sivu, 'Uusi peli').click();
  await nappi(sivu, 'Aloita uusi peli').click();
  assert.equal(await sivu.locator('#overlay').isVisible(), false);
  assert.equal(await huoneita(sivu), 0);
  await sivu.locator('#tut', { hasText: '1/8' }).waitFor(); // opastus alkaa alusta
  assert.deepEqual(virheet, []);
});
