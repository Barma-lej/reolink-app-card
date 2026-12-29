import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { CAM_STATES, launch, openCard, startServer, wait } from './helpers.js';

let browser, server;
before(async () => { server = await startServer(); browser = await launch(); });
after(async () => { await browser.close(); await server.close(); });

/* ---------- grid_focus_position: kleine Kameras neben der grossen ---------- */
const img = ['idle', { entity_picture: '/x.jpg' }];
const MANY = { ...CAM_STATES, 'camera.hof_standardauflosung': img, 'camera.weg_standardauflosung': img, 'camera.tor_standardauflosung': img };
const CAMS = [{ prefix: 'garten' }, { prefix: 'eingang' }, { prefix: 'hof' }, { prefix: 'weg' }, { prefix: 'tor' }];
const layout = (c, width) => c.run(async (w) => {
  const k = window.__card; k.style.display = 'block'; k.style.width = `${w}px`;
  await new Promise((r) => setTimeout(r, 300));
  const g = k.shadowRoot.getElementById('grid'), gr = g.getBoundingClientRect();
  const sel = g.querySelector('.cell.sel').getBoundingClientRect();
  const small = [...g.querySelectorAll('.cell:not(.sel)')].map((x) => x.getBoundingClientRect());
  return { side: g.classList.contains('side'), selLeft: Math.round(sel.left - gr.left), selW: Math.round(sel.width), selH: Math.round(sel.height),
    smallRight: small.every((s) => s.left >= sel.right - 1), smallLeft: small.every((s) => s.right <= sel.left + 1),
    smallBelow: small.every((s) => s.top >= sel.bottom - 1), colH: Math.round(Math.max(...small.map((s) => s.bottom)) - Math.min(...small.map((s) => s.top))) };
}, width);

test('grid_focus_position right: kleine Kameras in einer Spalte rechts, so hoch wie die grosse; schmal darunter', async () => {
  const c = await openCard(browser, server, { hass: { states: MANY }, config: { cameras: CAMS, show_hub: false, start_view: 'grid', grid_focus: true, grid_focus_position: 'right', layout: 'bottom' } });
  await wait(300);
  let r = await layout(c, 900);
  assert.equal(r.side, true);
  assert.equal(r.selLeft, 0);
  assert.ok(r.smallRight, JSON.stringify(r));
  assert.ok(Math.abs(r.colH - r.selH) <= 4, JSON.stringify(r));
  r = await layout(c, 360);
  assert.equal(r.side, false);
  assert.ok(r.smallBelow, JSON.stringify(r));
  assert.deepEqual(c.errors, []);
  await c.close();
});

test('grid_focus_position left: grosse rechts, kleine links; bottom (Standard) wie bisher', async () => {
  const c = await openCard(browser, server, { hass: { states: MANY }, config: { cameras: CAMS, show_hub: false, start_view: 'grid', grid_focus: true, grid_focus_position: 'left', layout: 'bottom' } });
  await wait(300);
  let r = await layout(c, 900);
  assert.ok(r.side && r.smallLeft && r.selLeft > 0, JSON.stringify(r));
  await c.close();
  const d = await openCard(browser, server, { hass: { states: MANY }, config: { cameras: CAMS, show_hub: false, start_view: 'grid', grid_focus: true, layout: 'bottom' } });
  await wait(300);
  r = await layout(d, 900);
  assert.ok(!r.side && r.smallBelow, JSON.stringify(r));
  await d.close();
});

test('grid_focus_position: Auswahl im Editor nur mit grid_focus', async () => {
  const c = await openCard(browser, server, { hass: { states: CAM_STATES }, config: { cameras: [{ prefix: 'garten' }], show_hub: false } });
  const has = (cfg) => c.run(async (x) => {
    const ed = document.createElement('reolink-app-card-editor');
    ed.hass = window.__card._hass; ed.setConfig(x); document.body.appendChild(ed);
    await new Promise((r) => setTimeout(r, 100));
    const s = JSON.stringify([...ed.shadowRoot.querySelectorAll('ha-form')].map((f) => f.schema));
    ed.remove();
    return s.includes('grid_focus_position');
  }, cfg);
  assert.equal(await has({ cameras: [{ prefix: 'garten' }] }), false);
  assert.equal(await has({ cameras: [{ prefix: 'garten' }], grid_focus: true }), true);
  await c.close();
});

/* ---------- Eigene Knöpfe mit tap_action ---------- */
test('eigene Knöpfe mit tap_action: ohne Entität, Home Assistant führt die Aktion aus, confirm fragt vorher', async () => {
  const c = await openCard(browser, server, { hass: { states: CAM_STATES }, config: { cameras: [{ prefix: 'garten' }], auto_live: false, show_hub: false,
    buttons: ['talk',
      { name: 'Web', icon: 'mdi:web', tap_action: { action: 'url', url_path: 'https://camera.example/' } },
      { name: 'Start', tap_action: { action: 'navigate', navigation_path: '/lovelace/0' } },
      { name: 'Nacht', confirm: true, tap_action: { action: 'perform-action', perform_action: 'script.nacht' } },
      { name: 'Nichts', tap_action: { action: 'none' } }] } });
  await c.run(() => { window.__acts = []; window.addEventListener('hass-action', (e) => window.__acts.push(e.detail)); });
  const btns = await c.run(() => [...window.__card.shadowRoot.querySelectorAll('#ctrls [data-id^="x"]')].map((b) => [b.dataset.id, b.getAttribute('aria-label'), b.querySelector('ha-icon').getAttribute('icon')]));
  // „Nichts“ (action none, ohne Entität) erscheint nicht
  assert.deepEqual(btns.map((b) => b.slice(1)), [['Web', 'mdi:web'], ['Start', 'mdi:arrow-right-circle'], ['Nacht', 'mdi:play-circle']]);
  await c.click(`[data-id="${btns[0][0]}"]`);
  await c.click(`[data-id="${btns[1][0]}"]`);
  await c.click(`[data-id="${btns[2][0]}"]`);
  await wait(50);
  let acts = await c.run(() => window.__acts);
  assert.deepEqual(acts.map((a) => a.config.tap_action.action), ['url', 'navigate']);
  assert.equal(acts[0].action, 'tap');
  assert.ok((await c.info()).dialog, 'Rückfrage bei confirm');
  await c.click('#dyes');
  await wait(50);
  acts = await c.run(() => window.__acts);
  assert.deepEqual(acts[2].config.tap_action, { action: 'perform-action', perform_action: 'script.nacht' });
  assert.deepEqual((await c.rec()).calls, []);
  await c.close();
});

test('eigene Knöpfe mit tap_action und Entität: Zustand und Name der Entität, Aktion an Home Assistant', async () => {
  const c = await openCard(browser, server, { hass: { states: { ...CAM_STATES, 'light.terrasse': ['on', { friendly_name: 'Terrasse' }] } }, config: { cameras: [{ prefix: 'garten' }], auto_live: false, show_hub: false,
    buttons: [{ entity: 'light.terrasse', tap_action: { action: 'more-info' } }] } });
  await c.run(() => { window.__acts = []; window.addEventListener('hass-action', (e) => window.__acts.push(e.detail)); });
  const b = await c.run(() => { const x = window.__card.shadowRoot.querySelector('#ctrls [data-id^="x"]'); return { id: x.dataset.id, label: x.getAttribute('aria-label'), on: x.classList.contains('on') }; });
  assert.deepEqual({ label: b.label, on: b.on }, { label: 'Terrasse', on: true });
  await c.click(`[data-id="${b.id}"]`);
  await wait(50);
  const acts = await c.run(() => window.__acts);
  assert.deepEqual(acts[0].config, { entity: 'light.terrasse', tap_action: { action: 'more-info' } });
  assert.deepEqual((await c.rec()).calls, [], 'kein eigener Dienstaufruf');
  await c.close();
});
