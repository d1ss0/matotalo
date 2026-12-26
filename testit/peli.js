// Testien yhteiset apurit: pelin avaaminen ja pelimaailman napauttaminen.
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const OSOITE = 'http://matotalo.test/';
export const TAIVAS = 3; // SKY: maanpinnan yläpuolella olevat ruudut

// Peli tarjoillaan suoraan levyltä. Muut pyynnöt (fontti, kuvakkeet) estetään, joten verkkoa ei tarvita.
// Asetukset: selaimen lisäasetukset (esim. kosketusnäyttö) ja muokkaa, jolla testi voi muuttaa sivun HTML:ää.
export async function avaaPeli(t, koko = { width: 1280, height: 800 }, { selainAsetukset = {}, muokkaa = h => h } = {}) {
  const html = muokkaa(await readFile(new URL('../index.html', import.meta.url), 'utf8'));
  const selain = await chromium.launch();
  t.after(() => selain.close());
  const sivu = await selain.newPage({ viewport: koko, ...selainAsetukset });
  sivu.setDefaultTimeout(10_000);
  const virheet = [];
  sivu.on('pageerror', e => virheet.push(e.message));
  await sivu.route('**/*', reitti =>
    reitti.request().url() === OSOITE
      ? reitti.fulfill({ contentType: 'text/html; charset=utf-8', body: html })
      : reitti.abort());
  await sivu.goto(OSOITE);
  return { sivu, virheet };
}

// Siirtää kameran pelimaailman kohtaan (x, y) ja napauttaa sitä hiirellä.
export async function napautaKohtaa(sivu, x, y) {
  const p = await sivu.evaluate(([x, y]) => {
    window.__mt.lookAt(x, y);
    const { camX, camY, S } = window.__mt.cam;
    const alue = document.getElementById('cv').getBoundingClientRect();
    return { x: alue.left + x * S - camX, y: alue.top + y * S - camY };
  }, [x, y]);
  await sivu.mouse.click(p.x, p.y);
}
