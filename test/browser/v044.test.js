import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { CAM_STATES, launch, openCard, startServer, wait } from './helpers.js';

let browser, server;
before(async () => { server = await startServer(); browser = await launch(); });
after(async () => { await browser.close(); await server.close(); });

/* ---------- Start an der Erkennung (playback_start) ---------- */
const FILES = ['06:00:00 0:00:30 Person', '12:00:00 0:00:20 Vehicle', '18:00:00 0:01:00'];
const STATES = { ...CAM_STATES, 'binary_sensor.garten_person': 'off', 'binary_sensor.garten_bewegung': 'off' };
const openPlay = async (extra = {}, history = {}) => {
  const c = await openCard(browser, server, {
    config: { cameras: [{ name: 'Garten', prefix: 'garten', media_name: 'Garten' }], auto_live: false, show_hub: false, ...extra },
    hass: { states: STATES, mediaCameras: ['Garten'], files: FILES }, test: { history },
  });
  await c.click('#m-play');
  await wait(400);
  return c;
};
const playStart = (c, start) => c.run(async (s) => { const k = window.__card; await k._play(k._files.find((f) => f.start === s)); await new Promise((r) => setTimeout(r, 200)); return { seek: k._detSeek, hist: window.__R.hist || null }; }, start);

test('Start an der Erkennung: Clip springt 3 s vor die erste Erkennung aus dem Verlauf', async () => {
  const c = await openPlay({}, { 'binary_sensor.garten_person': [12, 20] });
  const r = await playStart(c, 6 * 3600);
  assert.equal(r.seek, 9);
  assert.deepEqual(r.hist.entity_ids, ['binary_sensor.garten_person']);
  // Zeitraum = der Clip (lokale Zeit des Tages + Startzeit, 30 s)
  const span = (Date.parse(r.hist.end_time) - Date.parse(r.hist.start_time)) / 1000;
  assert.equal(span, 30);
  assert.equal(new Date(r.hist.start_time).getHours(), 6);
  assert.deepEqual(c.errors, []);
  await c.close();
});

test('Start an der Erkennung: ohne passenden Sensor Bewegung, ohne Treffer und bei Daueraufnahme am Anfang', async () => {
  let c = await openPlay({}, { 'binary_sensor.garten_bewegung': [8] });
  // Fahrzeug-Sensor fehlt: Bewegung zählt
  let r = await playStart(c, 12 * 3600);
  assert.deepEqual(r.hist.entity_ids, ['binary_sensor.garten_bewegung']);
  assert.equal(r.seek, 5);
  // Daueraufnahme ohne Erkennung: kein Verlauf, kein Sprung
  await c.run(() => { window.__R.hist = null; });
  r = await playStart(c, 18 * 3600);
  assert.equal(r.hist, null);
  assert.equal(r.seek, 0);
  await c.close();

  // Erkennung gleich am Anfang (Vorlauf schon im Clip): kein Sprung
  c = await openPlay({}, { 'binary_sensor.garten_person': [2] });
  assert.equal((await playStart(c, 6 * 3600)).seek, 0);
  await c.close();

  // playback_start: beginning schaltet es ab
  c = await openPlay({ playback_start: 'beginning' }, { 'binary_sensor.garten_person': [12] });
  r = await playStart(c, 6 * 3600);
  assert.equal(r.hist, null);
  assert.equal(r.seek, 0);
  assert.deepEqual(c.errors, []);
  await c.close();
});

/* ---------- Farben des Bedienpanels (controls_style) ---------- */
const barColors = (c) => c.run(() => {
  const r = window.__card.shadowRoot, cs = (el) => getComputedStyle(el);
  const bar = r.getElementById('ctrls'), btn = r.querySelector('#ctrls .tbn:not(.big)');
  return { bg: cs(bar).backgroundColor, fg: btn ? cs(btn).color : null };
});
const camCfg = (extra = {}, cam = {}) => ({ cameras: [{ name: 'Garten', prefix: 'garten', ...cam }, { name: 'Eingang', prefix: 'eingang' }], auto_live: false, show_hub: false, ...extra });

test('controls_style: dunkel (Standard), wie das Design, eigene Farben (Karte und pro Kamera)', async () => {
  const states = { ...CAM_STATES, 'siren.garten_sirene': 'off', 'siren.eingang_sirene': 'off' };
  let c = await openCard(browser, server, { config: camCfg(), hass: { states } });
  assert.deepEqual(await barColors(c), { bg: 'rgb(31, 31, 33)', fg: 'rgb(242, 242, 242)' });
  await c.close();

  // Wie das Design: Farben aus den Variablen von Home Assistant
  c = await openCard(browser, server, { config: camCfg({ controls_style: 'theme' }), hass: { states } });
  await c.run(() => { const h = window.__card.shadowRoot.querySelector('ha-card'); h.style.setProperty('--secondary-background-color', 'rgb(240, 240, 240)'); h.style.setProperty('--primary-text-color', 'rgb(33, 33, 33)'); });
  assert.deepEqual(await barColors(c), { bg: 'rgb(240, 240, 240)', fg: 'rgb(33, 33, 33)' });
  await c.close();

  // Eigene Farben: [r, g, b] aus dem Editor oder #hex; pro Kamera vor der Karte
  c = await openCard(browser, server, { config: camCfg({ controls_style: 'custom', controls_color: [10, 60, 120], controls_icon_color: '#ffcc00' }, { controls_color: '#204020' }), hass: { states } });
  assert.deepEqual(await barColors(c), { bg: 'rgb(32, 64, 32)', fg: 'rgb(255, 204, 0)' });
  await c.run(() => window.__card._select(1));
  await wait(200);
  assert.deepEqual(await barColors(c), { bg: 'rgb(10, 60, 120)', fg: 'rgb(255, 204, 0)' });
  // Ungültige Werte werden ignoriert (Standardfarbe)
  await c.run(() => window.__card.setConfig({ ...window.__card._config, controls_color: 'red;background:url(x)', cameras: [{ name: 'Garten', prefix: 'garten' }] }));
  await wait(300);
  assert.equal((await barColors(c)).bg, 'rgb(31, 31, 33)');
  assert.deepEqual(c.errors, []);
  await c.close();
});

test('controls_style im Editor: Farbwähler nur bei „Eigene Farben“, Farben werden beim Zurückstellen entfernt', async () => {
  const c = await openCard(browser, server, { config: camCfg(), hass: { states: CAM_STATES } });
  await c.run(async (cfg) => {
    const ed = document.createElement('reolink-app-card-editor');
    document.body.appendChild(ed);
    ed.hass = window.__hass;
    ed.addEventListener('config-changed', (e) => { window.__edCfg = e.detail.config; });
    ed.setConfig(cfg);
    await new Promise((r) => setTimeout(r, 100));
    window.__ed = ed;
  }, camCfg());
  const names = () => c.run(() => { const f = window.__ed.shadowRoot.querySelector('#gen ha-form'); const n = (s) => s.flatMap((x) => (x.schema ? n(x.schema) : [x.name])); return n(f.schema); });
  const change = (v) => c.run((val) => { const f = window.__ed.shadowRoot.querySelector('#gen ha-form'); f.dispatchEvent(new CustomEvent('value-changed', { detail: { value: { ...f.data, ...val } } })); return window.__edCfg; }, v);
  let n = await names();
  assert.ok(n.includes('controls_style') && !n.includes('controls_color'));
  let cfg = await change({ controls_style: 'custom' });
  assert.equal(cfg.controls_style, 'custom');
  n = await names();
  assert.ok(n.includes('controls_color') && n.includes('controls_icon_color'));
  cfg = await change({ controls_style: 'custom', controls_color: [1, 2, 3] });
  assert.deepEqual(cfg.controls_color, [1, 2, 3]);
  cfg = await change({ controls_style: 'dark', controls_color: [1, 2, 3] });
  assert.equal(cfg.controls_style, undefined, 'Standard wird nicht gespeichert');
  assert.equal(cfg.controls_color, undefined);
  assert.ok(!(await names()).includes('controls_color'));
  assert.deepEqual(c.errors, []);
  await c.close();
});
