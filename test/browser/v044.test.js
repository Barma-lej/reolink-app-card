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

/* ---------- Reihenfolge der Bereiche (order) ---------- */
const ORD_STATES = { ...CAM_STATES, 'siren.garten_sirene': 'off', 'select.reolink_hub_szenenmodus': ['home', { options: ['off', 'disarm', 'home', 'away'] }], 'sensor.reolink_hub_sd_0_speicher': ['37', { unit_of_measurement: '%' }], 'switch.garten_aufzeichnen': 'on' };
const ordCfg = (extra = {}) => ({ cameras: [{ name: 'Garten', prefix: 'garten', media_name: 'Garten' }, { name: 'Eingang', prefix: 'eingang' }], auto_live: false, ...extra });
const tops = (c) => c.run(() => {
  const r = window.__card.shadowRoot, y = (el) => Math.round(el.getBoundingClientRect().top);
  const parts = { tabs: r.querySelector('.top'), mode: r.getElementById('hub'), camera: r.getElementById('stage'), switch: r.querySelector('.seg'), controls: r.getElementById('ctrls'), settings: r.getElementById('more') };
  return Object.entries(parts).filter(([, el]) => el && el.getBoundingClientRect().height > 0).sort((a, b) => y(a[1]) - y(b[1])).map(([k]) => k);
});

test('order: Bereiche in eigener Reihenfolge, Standard unverändert, ungültige Namen fallen weg', async () => {
  let c = await openCard(browser, server, { config: ordCfg(), hass: { states: ORD_STATES, mediaCameras: ['Garten'], files: ['08:00:00 0:00:30 Person'] } });
  assert.deepEqual(await tops(c), ['tabs', 'mode', 'camera', 'switch', 'controls', 'settings']);
  assert.equal(await c.run(() => window.__card.shadowRoot.querySelector('ha-card').classList.contains('ordered')), false);
  await c.close();

  c = await openCard(browser, server, { config: ordCfg({ order: ['controls', 'camera', 'quatsch', 'tabs'] }), hass: { states: ORD_STATES, mediaCameras: ['Garten'], files: ['08:00:00 0:00:30 Person'] } });
  assert.deepEqual(await tops(c), ['controls', 'camera', 'tabs', 'mode', 'switch', 'settings'], 'fehlende hinten, Einstellungen bleiben unten');
  // Wiedergabe: Bedienpanel weg, Aufnahmen unten
  await c.click('#m-play');
  await wait(400);
  const t = await tops(c);
  assert.ok(!t.includes('controls'));
  assert.deepEqual(t, ['camera', 'tabs', 'mode', 'switch']);
  const below = await c.run(() => { const r = window.__card.shadowRoot; return r.getElementById('pane-play').getBoundingClientRect().top >= r.querySelector('.seg').getBoundingClientRect().bottom - 1; });
  assert.ok(below, 'Aufnahmen unter allem');
  assert.deepEqual(c.errors, []);
  await c.close();
});

test('order mit Seitenleiste: Reihenfolge in der Bildspalte', async () => {
  const c = await openCard(browser, server, { config: ordCfg({ order: ['camera', 'controls', 'tabs', 'mode'] }), hass: { states: ORD_STATES, mediaCameras: ['Garten'], files: ['08:00:00 0:00:30 Person'] } });
  await c.page.setViewportSize({ width: 1140, height: 900 });
  await c.run(() => { document.getElementById('wrap').style.width = '1100px'; });
  await wait(600);
  assert.equal(await c.run(() => window.__card.shadowRoot.querySelector('ha-card').dataset.layout), 'right');
  const t = (await tops(c)).filter((k) => k !== 'switch' && k !== 'settings');
  assert.deepEqual(t, ['camera', 'controls', 'tabs', 'mode']);
  // Zurück auf schmal: wieder untereinander in derselben Reihenfolge
  await c.run(() => { document.getElementById('wrap').style.width = '420px'; });
  await wait(600);
  assert.deepEqual(await tops(c), ['camera', 'controls', 'tabs', 'mode', 'switch', 'settings']);
  assert.deepEqual(c.errors, []);
  await c.close();
});

test('order im Editor: Pfeile verschieben, Standard wird nicht gespeichert', async () => {
  const c = await openCard(browser, server, { config: ordCfg(), hass: { states: ORD_STATES } });
  await c.run(async (cfg) => {
    const ed = document.createElement('reolink-app-card-editor');
    document.body.appendChild(ed);
    ed.hass = window.__hass;
    ed.addEventListener('config-changed', (e) => { window.__edCfg = e.detail.config; ed.setConfig(e.detail.config); });
    ed.setConfig(cfg);
    await new Promise((r) => setTimeout(r, 100));
    window.__ed = ed;
  }, ordCfg());
  const rows = () => c.run(() => [...window.__ed.shadowRoot.querySelectorAll('#ord .brow')].map((r) => r.dataset.o));
  const tapOrd = (k, a) => c.run(([key, act]) => window.__ed.shadowRoot.querySelector(`#ord .brow[data-o="${key}"] button[data-a="${act}"]`).click(), [k, a]);
  assert.deepEqual(await rows(), ['tabs', 'mode', 'camera', 'switch', 'controls']);
  await tapOrd('controls', 'up');
  await wait(100);
  assert.deepEqual(await c.run(() => window.__edCfg.order), ['tabs', 'mode', 'camera', 'controls', 'switch']);
  assert.deepEqual(await rows(), ['tabs', 'mode', 'camera', 'controls', 'switch']);
  await tapOrd('controls', 'down');
  await wait(100);
  assert.equal(await c.run(() => window.__edCfg.order), undefined);
  assert.deepEqual(c.errors, []);
  await c.close();
});
