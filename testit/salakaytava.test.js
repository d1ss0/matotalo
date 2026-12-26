// Tarkistaa, että kahden salaisen huoneen välille avautuu salakäytävä, jota madot käyttävät oikotienä,
// ettei sen purku jätä matoa loukkuun ja että napautus vain hidastaa myyrää, joten piilosta on hyötyä.
import test from 'node:test';
import assert from 'node:assert/strict';
import { avaaPeli, napautaKohtaa, TAIVAS } from './peli.js';

// Kaksi käytävää eri kerroksissa ilman tikkaita: vain salakäytävä yhdistää ne.
async function rakennaTalo(sivu) {
  await sivu.locator('#bGo').click();
  await sivu.locator('#tutSkip').click();
  await sivu.evaluate(() => {
    const { G, addRoom } = window.__mt;
    for (const [r, a, b] of [[1, 6, 15], [2, 16, 25]]) for (let c = a; c <= b; c++) G.grid[r][c].t = 'tun';
    addRoom('ulos', 1, 14); addRoom('salainen', 1, 6);
    G.worms.length = 0; G.multa = 100; G.nextEvent = 1e6; G.time = 40; G.stats.firstDone = true;
    window.uusiMato = (r, c) => { const m = window.__mt.spawnWorm(r, c, false); m.age = 200; m.life = 1e6; m.timer = 1e6; return m; };
    window.kelaa = (s, joka = () => {}) => { for (let t = 0; t < s; t += .05) { window.__mt.step(.05); joka(); } };
    window.__mt.syncTerrain();
  });
}

test('salakäytävä yhdistää salaiset huoneet', { timeout: 60_000 }, async t => {
  const { sivu, virheet } = await avaaPeli(t);
  await rakennaTalo(sivu);
  const ennen = await sivu.evaluate(() => { const m = window.uusiMato(1, 9); return window.__mt.route(m, (r, c) => r === 2 && c === 20); });
  assert.equal(ennen, null, 'Käytävien välillä ei pitäisi olla reittiä ennen toista salaista huonetta');

  const matka = await sivu.evaluate(() => {
    const m = window.__mt, w = m.G.worms[0];
    m.addRoom('salainen', 2, 24);
    w.path = m.route(w, (r, c) => r === 2 && c === 20); w.state = 'walk';
    const tilat = new Set(); let aika = 0;
    window.kelaa(30, () => { if (w.path.length || w.state !== 'idle') aika += .05; tilat.add(w.state); if (w.state === 'idle') w.timer = 1e6; });
    return { tilat: [...tilat], aika, r: Math.floor(w.y - 3), c: Math.floor(w.x) };
  });
  assert.deepEqual([matka.r, matka.c], [2, 20], 'Mato ei päässyt salakäytävää pitkin perille');
  assert.ok(matka.tilat.includes('sala'), 'Mato ei kulkenut salakäytävässä');
  assert.ok(matka.aika < 14, `Oikotie kesti liian kauan (${matka.aika} s)`);

  // Mato on nyt paikassa, josta pääsee kotiin vain salakäytävää pitkin.
  await sivu.evaluate(() => { window.__mt.tool = 'purku'; });
  await napautaKohtaa(sivu, 7, TAIVAS + 1.5);
  const salaisia = () => sivu.evaluate(() => window.__mt.G.rooms.filter(h => h.type === 'salainen').length);
  assert.equal(await salaisia(), 2, 'Purku jätti madon loukkuun');
  await sivu.evaluate(() => { const w = window.__mt.G.worms[0]; w.x = 9.5; w.y = 3 + 1.94; w.path = []; w.state = 'idle'; w.timer = 1e6; });
  await napautaKohtaa(sivu, 7, TAIVAS + 1.5);
  assert.equal(await salaisia(), 1, 'Salaista huonetta ei voinut purkaa, vaikka kukaan ei jäänyt loukkuun');
  assert.deepEqual(virheet, [], 'Sivulla tapahtui JavaScript-virheitä');
});

test('napautus hidastaa myyrää, ja piilossa madot ovat turvassa', { timeout: 60_000 }, async t => {
  const { sivu, virheet } = await avaaPeli(t);
  await rakennaTalo(sivu);
  const tulos = await sivu.evaluate(() => {
    const m = window.__mt, { G } = m;
    const madot = [9, 10, 11].map(c => window.uusiMato(1, c));
    const napauta = () => { const { S } = m.cam; m.tap(m.mole.x * S, m.mole.y * S); };
    G.ev = { type: 'myyra', phase: 'warn', t: .01 };
    window.kelaa(.1);
    window.kelaa(8, () => { if (m.mole?.slowT > 0) throw new Error('Myyrä hidastui ilman napautusta'); });
    napauta();
    const hidas = m.mole.slowT;
    window.kelaa(1);
    for (let i = 0; i < 10; i++) napauta();
    const { slowT, leave } = m.mole, piilossa = madot.filter(w => w.state === 'hide').length;
    window.kelaa(30);
    return { hidas, slowT, leave, piilossa, myyra: m.mole, voitot: G.stats.moleOff, terveys: madot.map(w => w.needs.terveys) };
  });
  assert.ok(tulos.hidas > 0, 'Napautus ei hidastanut myyrää');
  assert.ok(tulos.slowT < tulos.hidas - .9, 'Hidastuksen voi venyttää napauttamalla uudelleen');
  assert.equal(tulos.leave, false, 'Myyrä lähti napauttamalla');
  assert.equal(tulos.piilossa, 3, 'Kaikki madot eivät päässeet piiloon');
  assert.equal(tulos.myyra, null, 'Myyrä ei lähtenyt itsestään');
  assert.equal(tulos.voitot, 1, 'Torjuttua myyrää ei laskettu tehtävään');
  assert.ok(tulos.terveys.every(v => v > 90), `Myyrä osui piiloutuneeseen matoon: ${tulos.terveys}`);
  assert.deepEqual(virheet, [], 'Sivulla tapahtui JavaScript-virheitä');
});
