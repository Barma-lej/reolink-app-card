import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { CAM_STATES, launch, openCard, startServer, wait } from './helpers.js';

let browser, server;
before(async () => { server = await startServer(); browser = await launch(); });
after(async () => { await browser.close(); await server.close(); });

const cfg = (extra) => ({ hass: { states: CAM_STATES }, config: { cameras: [{ prefix: 'garten' }], show_hub: false, live_timeout: 30, ...extra } });
/* Restzeit in Sekunden, nachdem das Ende künstlich auf "in 5 s" gesetzt und dann in der Karte getippt wurde */
const leftAfterTap = (c) => c.run(() => {
  const k = window.__card;
  k._liveEnds = Date.now() + 5000;
  k.shadowRoot.getElementById('pic').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }));
  return Math.round((k._liveEnds - Date.now()) / 1000);
});

test('live_timeout_mode: idle – jede Bedienung startet das Live-Limit neu, nur nach hinten', async () => {
  const c = await openCard(browser, server, cfg({ live_timeout_mode: 'idle' }));
  await c.run(() => window.__card._startLive());
  assert.equal(await leftAfterTap(c), 30);
  // Ein späteres Ende (z. B. beim Gegensprechen) wird nicht verkürzt
  const kept = await c.run(() => {
    const k = window.__card; k._liveEnds = Date.now() + 90000;
    k.shadowRoot.getElementById('pic').dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, composed: true }));
    return Math.round((k._liveEnds - Date.now()) / 1000);
  });
  assert.equal(kept, 90);
  await c.close();
});

test('live_timeout_mode: fixed (Standard) – Bedienung ändert das Live-Limit nicht', async () => {
  const c = await openCard(browser, server, cfg({}));
  await c.run(() => window.__card._startLive());
  assert.equal(await leftAfterTap(c), 5);
  await c.close();
});

test('Gegensprechen hält das Livebild offen: fixed mindestens 60 s, idle so lange wie das Live-Limit', async () => {
  for (const [mode, want] of [['fixed', 60], ['idle', 30]]) {
    const c = await openCard(browser, server, cfg({ live_timeout_mode: mode }));
    await c.run(() => { const k = window.__card; k._startLive(); k._mic = 'on'; k._liveEnds = Date.now() + 2000; });
    await new Promise((r) => setTimeout(r, 1300));
    const left = await c.run(() => Math.round((window.__card._liveEnds - Date.now()) / 1000));
    assert.ok(left >= want - 1 && left <= want, `${mode}: ${left}`);
    await c.run(() => { window.__card._mic = 'off'; });
    await c.close();
  }
});

test('Editor: Auswahl „Live-Limit zählt“ neben dem Live-Limit', async () => {
  const c = await openCard(browser, server, cfg({}));
  const labels = await c.run(async () => {
    const ed = document.createElement('reolink-app-card-editor');
    ed.hass = window.__card._hass; ed.setConfig({ type: 'custom:reolink-app-card', cameras: [{ prefix: 'garten' }] });
    document.body.appendChild(ed); await new Promise((r) => setTimeout(r, 300));
    return [ed._l.live_timeout_mode, ed._l.ltm_fixed, ed._l.ltm_idle];
  });
  assert.ok(labels.every((x) => typeof x === 'string' && x.length > 3), JSON.stringify(labels));
  await c.close();
});

/* ---------- Lange Aufnahmen (Daueraufnahme) in Ereignisse aufteilen ---------- */
const H = 3600;
const LONG = ['14:00:00 1:00:00 Person Vehicle', '13:00:00 1:00:00', '12:50:00 0:00:30 Person'];
const DSTATES = { ...CAM_STATES, 'binary_sensor.garten_person': 'off', 'binary_sensor.garten_fahrzeug': 'off', 'binary_sensor.garten_bewegung': 'off' };
const openLong = async (extra = {}, history = {}, files = LONG) => {
  const c = await openCard(browser, server, {
    config: { cameras: [{ name: 'Garten', prefix: 'garten', media_name: 'Garten' }], auto_live: false, show_hub: false, ...extra },
    hass: { states: DSTATES, mediaCameras: ['Garten'], files }, test: { history },
  });
  await c.click('#m-play');
  await wait(700);
  return c;
};
const items = (c) => c.run(() => window.__card._visibleFiles.map((f) => `${f.time} ${f.dur} ${f.types.join('+')}${f.file ? ' @' + f.at : ''}`));

test('Daueraufnahme: 60-Minuten-Datei wird anhand des Sensor-Verlaufs in einzelne Ereignisse aufgeteilt', async () => {
  // Person 14:12:00 (5 s), Fahrzeug 14:37:10 (5 s) und gleichzeitig Bewegung; Bewegung allein um 13:20:00
  const c = await openLong({}, {
    'binary_sensor.garten_person': [14 * H + 720],
    'binary_sensor.garten_fahrzeug': [14 * H + 2230],
    'binary_sensor.garten_bewegung': [14 * H + 2231, 13 * H + 1200],
  });
  assert.deepEqual(await items(c), [
    '14:37:10 6 vehicle @2230', '14:12:00 5 person @720', '13:20:00 5 motion @1200', '12:50:00 30 person',
  ]);
  // Ein Verlaufsabruf für den ganzen Tag
  const h = await c.run(() => window.__R.hist);
  assert.equal(new Date(h.start_time).getHours(), 0);
  // Liste: einzelne Einträge; Zeitleiste: Dateien blass im Hintergrund, Ereignisse darüber
  assert.equal(await c.run(() => window.__card.shadowRoot.querySelectorAll('#list .item').length), 4);
  assert.equal(await c.run(() => window.__card.shadowRoot.querySelectorAll('#tlbar i.cont').length), 2);
  // Filter Person: nur die Person-Ereignisse
  await c.run(() => { window.__card._filter = 'person'; window.__card._update(); });
  assert.deepEqual(await items(c), ['14:12:00 5 person @720', '12:50:00 30 person']);
  assert.deepEqual(c.errors, []);
  await c.close();
});

test('Daueraufnahme: Ereignis antippen spielt die Datei 3 s vor der Erkennung, nur dieses Ereignis ist markiert', async () => {
  const c = await openLong({}, { 'binary_sensor.garten_person': [14 * H + 720], 'binary_sensor.garten_fahrzeug': [14 * H + 2230] });
  await c.run(() => window.__card.shadowRoot.querySelector('#list .item[data-i="1"]').click());
  await wait(500);
  const r = await c.run(() => {
    const k = window.__card, r = k.shadowRoot;
    return { seek: k._detSeek, res: window.__R.resolved.at(-1), sel: [...r.querySelectorAll('#list .item.sel')].map((b) => b.dataset.i), cur: r.querySelectorAll('#tlbar i.cur').length };
  });
  assert.equal(r.seek, 717);
  assert.match(r.res, /\|f0$/);
  assert.deepEqual(r.sel, ['1']);
  assert.equal(r.cur, 1);
  assert.deepEqual(c.errors, []);
  await c.close();
});

test('Daueraufnahme: ohne Verlauf, mit split_recordings: false und bei kurzen Clips bleibt alles wie bisher', async () => {
  let c = await openLong({}, {});
  assert.deepEqual(await items(c), ['14:00:00 3600 person+vehicle', '13:00:00 3600 other', '12:50:00 30 person']);
  await c.close();
  c = await openLong({ split_recordings: false }, { 'binary_sensor.garten_person': [14 * H + 720] });
  assert.deepEqual(await items(c), ['14:00:00 3600 person+vehicle', '13:00:00 3600 other', '12:50:00 30 person']);
  assert.equal(await c.run(() => window.__R.hist || null), null);
  await c.close();
});

test('Daueraufnahme aus einem Ordner (media_folder, andere Kamera): Länge aus dem Abstand der Dateien, Sensoren über entities:', async () => {
  const pad = (n) => String(n).padStart(2, '0');
  const d = new Date(), ds = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const dir = 'media-source://media_source/local/tapo';
  const files = [10, 11, 12].map((h) => ({ title: `${ds}_${pad(h)}-00-00.mp4`, media_content_id: `${dir}/${ds}_${pad(h)}.mp4`, can_play: true, media_class: 'video' }));
  const c = await openCard(browser, server, {
    config: { cameras: [{ name: 'Terrasse', entity: 'camera.terrasse', media_folder: '/media/tapo', entities: { det_person: 'binary_sensor.terrasse_person' } }], auto_live: false, show_hub: false },
    hass: { states: { 'camera.terrasse': ['idle', { access_token: 't' }], 'binary_sensor.terrasse_person': 'off' }, localMedia: { [dir]: files } },
    test: { history: { 'binary_sensor.terrasse_person': [11 * H + 600] } },
  });
  await c.click('#m-play');
  await wait(700);
  assert.deepEqual(await items(c), ['12:00:00 0 other', '11:10:00 5 person @600', '10:00:00 0 other']);
  assert.deepEqual(c.errors, []);
  await c.close();
});

/* ---------- Gegensprechen prüfen: Verbindung HTTPS / HTTP mit Companion-App / HTTP im Browser ---------- */
const talkRows = async (opts, before) => {
  const c = await openCard(browser, server, { config: { cameras: [{ prefix: 'garten' }], auto_live: false, show_hub: false }, hass: { states: CAM_STATES, ...opts.hass }, insecure: opts.insecure });
  if (before) await c.run(before);
  const rows = await c.run(async () => (await window.__card._checkTalk()).map(([ok, x]) => `${ok}|${x}`));
  await c.close();
  return rows;
};

test('Gegensprechen prüfen: HTTPS, HTTP mit Companion-App, alte App über HTTP und Browser über HTTP', async () => {
  let r = await talkRows({});
  assert.ok(r.includes('true|HTTPS: Der Browser (bzw. die Seite in der App) stellt das Mikrofon'), r.join('\n'));
  assert.ok(r.includes('null|Knopf halten zum Sprechen, loslassen zum Zuhören'), r.join('\n'));
  r = await talkRows({ insecure: true, hass: { appMic: true } });
  assert.ok(r.includes('true|HTTP in der Companion-App: Die App sendet das Mikrofon selbst'), r.join('\n'));
  assert.ok(r.includes('null|Auf den Hörer tippen zum Anrufen, nochmals tippen zum Auflegen'), r.join('\n'));
  r = await talkRows({ insecure: true }, () => { window.__card._hass.auth.external = { config: {} }; });
  assert.ok(r.some((x) => x.startsWith('false|HTTP in der Companion-App: Diese App-Version')), r.join('\n'));
  r = await talkRows({ insecure: true });
  assert.ok(r.some((x) => x.startsWith('false|HTTP im Browser: Browser sperren das Mikrofon')), r.join('\n'));
});
