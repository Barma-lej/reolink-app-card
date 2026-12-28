/* README media: screenshots and animations of the real card in a simulated Home Assistant.
   npm run screenshots        README screenshots (images/*.webp)
   npm run screenshots:all    plus the gallery screenshots
   npm run gifs               animations (images/demo/*.gif)
   Options: --lang=en|de|…  --only=name,name   Needs `npm run build` first, ffmpeg for clips/GIFs and Python 3 with Pillow.
   The camera pictures are demo photos in scripts/screenshots/scenes (no private recordings). */
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { ENT } from '../src/entities.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = path.join(ROOT, 'scripts/screenshots');
const CACHE = path.join(SHOTS, '.cache');
const IMAGES = path.join(ROOT, 'images');
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || `--${k}=${d}`).split('=')[1];
const lang = arg('lang', 'en');
const only = arg('only', '').split(',').filter(Boolean);
const ALL = process.argv.includes('--all');
const GIFS = process.argv.includes('--gifs');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.jpg': 'image/jpeg', '.webm': 'video/webm' };

/* ---------- demo clips: a still picture that turns into the event picture (needs ffmpeg) ---------- */
fs.mkdirSync(path.join(CACHE, 'clips'), { recursive: true });
function clip(base, event) {
  const name = event ? `${base}--${event}` : base;
  const out = path.join(CACHE, 'clips', `${name}.webm`);
  if (fs.existsSync(out)) return name;
  const img = (s) => path.join(SHOTS, 'scenes', `${s}.jpg`);
  const zoom = 'scale=960:540,fps=24';
  const args = event
    ? ['-loop', '1', '-t', '8', '-i', img(base), '-loop', '1', '-t', '8', '-i', img(event), '-filter_complex', `[0][1]xfade=transition=fade:duration=1:offset=1.2,${zoom},format=yuv420p`]
    : ['-loop', '1', '-t', '8', '-i', img(base), '-vf', `${zoom},format=yuv420p`];
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args, '-t', '8', '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '42', '-deadline', 'good', '-cpu-used', '5', out]);
  return name;
}

/* ---------- local server: page, card bundle, demo photos and clips ---------- */
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let file = path.join(SHOTS, url === '/' ? 'page.html' : url);
  if (url.startsWith('/dist/')) file = path.join(ROOT, url);
  if (url.startsWith('/clips/')) file = path.join(CACHE, url);
  if (!file.startsWith(ROOT) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'accept-ranges': 'none' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

/* ---------- the demo home: three Reolink cameras, a Tapo and a UniFi Protect camera ---------- */
const CAMS = [
  { id: 'front_door', name: 'Front door', brand: 'Reolink', scene: 'entrance', event: 'entrance-visitor', doorbell: true },
  { id: 'garden', name: 'Garden', brand: 'Reolink', scene: 'garden', event: 'garden-person', ptz: true, battery: '86' },
  { id: 'driveway', name: 'Driveway', brand: 'Reolink', scene: 'driveway', event: 'driveway-car' },
  { id: 'terrace', name: 'Terrace', brand: 'Tapo', scene: 'terrace', event: 'terrace-cat', entity: 'camera.terrace_hd_stream', platform: 'tapo_control' },
  { id: 'garage', name: 'Garage', brand: 'UniFi Protect', scene: 'garage', entity: 'camera.garage_high_resolution_channel', platform: 'unifiprotect' },
];
const camCfg = (c) => (c.entity ? { name: c.name, entity: c.entity } : { name: c.name, prefix: c.id, ...(c.doorbell ? { doorbell: `binary_sensor.${c.id}_visitor` } : {}) });
const CARD_CAMS = CAMS.map(camCfg);

function demoStates() {
  const st = (state, attributes = {}) => ({ state, attributes });
  const states = {}, scenes = {}, camOf = {};
  CAMS.forEach((c) => {
    if (c.entity) {
      states[c.entity] = st('idle', { friendly_name: c.name, entity_picture: `/scenes/${c.scene}.jpg` });
      scenes[c.entity] = `scenes/${c.scene}.jpg`; camOf[c.entity] = c.id;
      return;
    }
    Object.entries(ENT).forEach(([key, [domain, de, en]]) => {
      if (key.startsWith('ptz_') && !c.ptz) return;
      if (['visitor', 'quick_reply'].includes(key) && !c.doorbell) return;
      if (['battery', 'battery_state', 'battery_temp', 'sleep'].includes(key) && !c.battery) return;
      if (['cam_tele', 'zoom_num', 'privacy', 'status_led', 'auto_track', 'track_method', 'guard_return', 'guard_time', 'patrol'].includes(key)) return;
      const id = `${domain}.${c.id}_${en || de}`;
      const a = { friendly_name: `${c.name} ${key}` };
      let v = 'off';
      if (domain === 'camera') { v = 'idle'; a.entity_picture = `/scenes/${c.scene}.jpg`; scenes[id] = `scenes/${c.scene}.jpg`; camOf[id] = c.id; }
      if (domain === 'number') { v = { pir_sens: '80', ai_person: '75', ai_vehicle: '60', ai_animal: '50', volume: '70', img_bright: '128', img_contrast: '128', img_sat: '128', img_sharp: '128' }[key] || '50'; Object.assign(a, { min: 0, max: key.startsWith('img_') ? 255 : 100, step: 1 }); }
      if (domain === 'select') {
        const o = { daynight: ['Auto', 'Color', 'Black & white'], anti_flicker: ['Off', '50 Hz', '60 Hz'], fl_mode: ['Off', 'Auto', 'Schedule'], post_rec: ['15 s', '30 s', '1 min'],
          ptz_preset: ['Gate', 'Lawn', 'Shed'], quick_reply: ["I'll be right there", 'Please leave the package at the door', 'Sorry, we are not at home'] }[key] || ['A'];
        a.options = o; v = key === 'quick_reply' ? 'unknown' : o[0];
      }
      if (domain === 'sensor') v = { battery: c.battery, battery_state: 'charging', battery_temp: '21', wifi: '3' }[key] || '0';
      if (domain === 'button') v = 'unknown';
      if (key === 'battery') { a.unit_of_measurement = '%'; a.device_class = 'battery'; }
      if (key === 'battery_temp') a.unit_of_measurement = '°C';
      if (['pir', 'rec', 'push', 'rec_audio', 'ir'].includes(key)) v = 'on';
      states[id] = st(v, a);
    });
  });
  states['select.reolink_hub_scene_mode'] = st('home', { options: ['disarm', 'home', 'away'] });
  states['sensor.reolink_hub_sd_0_storage'] = st('38', { unit_of_measurement: '%' });
  states['light.terrace_string_lights'] = st('on', { friendly_name: 'String lights', icon: 'mdi:string-lights' });
  states['lock.front_door'] = st('locked', { friendly_name: 'Front door lock' });
  states['cover.garage_door'] = st('closed', { friendly_name: 'Garage door', device_class: 'garage' });
  Object.entries(states).forEach(([id, s]) => { s.entity_id = id; });
  return { states, scenes, camOf };
}
const entities = Object.fromEntries(CAMS.filter((c) => c.entity).map((c) => [c.entity, { entity_id: c.entity, platform: c.platform }]));

/* Recordings per camera: [time, duration, tags, picture variant] */
const FILES = {
  front_door: [['14:31:52', '0:00:24', 'Person Doorbell', 'event'], ['12:05:10', '0:00:31', 'Person Package', 'event'], ['10:47:33', '0:00:18', 'Person', 'event'],
    ['09:12:40', '0:00:12', 'Motion', 'base'], ['07:58:02', '0:00:20', 'Person', 'event']],
  garden: [['14:28:15', '0:00:22', 'Person', 'event'], ['13:01:44', '0:00:16', 'Animal', 'base'], ['11:40:09', '0:00:19', 'Person', 'event'], ['08:22:51', '0:00:11', 'Motion', 'base']],
  driveway: [['13:58:30', '0:00:28', 'Vehicle', 'event'], ['12:02:11', '0:00:21', 'Person Vehicle', 'event'], ['08:15:47', '0:00:25', 'Vehicle', 'event'], ['07:31:05', '0:00:14', 'Motion', 'base']],
};
const clips = {};
for (const c of CAMS) if (FILES[c.id]) { clips[c.id] = { event: c.event ? clip(c.scene, c.event) : clip(c.scene), base: clip(c.scene) }; }

/* ---------- browser ---------- */
const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });

async function newPage({ width = 420, height = 1000, theme = 'light', video = null, scale = 2 }) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: video ? 1 : scale, ...(video ? { recordVideo: { dir: video, size: { width, height } } } : {}) });
  const page = await ctx.newPage();
  page.__t0 = Date.now();
  page.__dark = theme === 'dark';
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.__errors = errors;
  await page.goto(`${base}/page.html`);
  await page.waitForFunction(() => window.__iconsReady);
  await page.evaluate(() => document.fonts.ready);
  const demo = demoStates();
  await page.evaluate(({ demo, entities, files, clips, lang, theme, cams0, cardCams }) => {
    window.__CAMS = cams0; window.__CARD_CAMS = cardCams;
    document.body.className = theme;
    Object.assign(window.__scenes, demo.scenes); Object.assign(window.__camOf, demo.camOf);
    const day = (o) => { const d = new Date(); d.setDate(d.getDate() - o); return d; };
    const byName = { 'Front door': 'front_door', Garden: 'garden', Driveway: 'driveway' };
    const cams = window.__CAMS;
    window.__hass = {
      language: lang, locale: { language: lang }, themes: {}, states: demo.states, entities, devices: {}, user: { is_admin: true }, config: { components: [] },
      hassUrl: (x) => x, auth: {}, callService: async () => {},
      fetchWithAuth: (url) => { const m = url.match(/thumbnail\/([a-z_]+)\/(event|base)/); const c = cams.find((x) => x.id === m[1]); return fetch(`scenes/${m[2] === 'event' && c.event ? c.event : c.scene}.jpg`); },
      callWS: async (m) => {
        if (m.type === 'camera/capabilities') return { frontend_stream_types: ['web_rtc'], two_way_audio: true };
        if (m.type === 'history/history_during_period') return {};
        if (m.type === 'media_source/resolve_media') { const [, cam, , kind] = m.media_content_id.split('|'); return { url: `clips/${clips[cam][kind]}.webm`, mime_type: 'video/webm' }; }
        const id = m.media_content_id;
        if (id === 'media-source://reolink') return { children: Object.keys(byName).map((n) => ({ title: n, media_content_id: `R|${byName[n]}`, can_expand: true })) };
        const parts = id.split('|');
        if (parts.length === 2) return { children: [0, 1, 2].map((o) => { const d = day(o); return { title: `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`, media_content_id: `${id}|${d.getFullYear()}|${d.getMonth() + 1}|${d.getDate()}`, can_expand: true }; }) };
        const cam = parts[1];
        return { children: (files[cam] || []).map(([t, d, tag, kind], i) => ({ title: `${t} ${d} ${tag}`, media_content_id: `R|${cam}|f${i}|${kind}`, can_play: true, thumbnail: `/api/reolink/thumbnail/${cam}/${kind}/${i}` })) };
      },
    };
    window.__cards = [];
    window.__setState = (id, state) => {
      const h = window.__hass;
      window.__hass = { ...h, states: { ...h.states, [id]: { ...(h.states[id] || { attributes: {} }), state } } };
      window.__cards.forEach((c) => { c.hass = window.__hass; });
    };
  }, { demo, entities, files: FILES, clips, lang, theme, cams0: CAMS, cardCams: CARD_CAMS });
  return page;
}

/* Put a card into a container (default #wrap) */
async function mount(page, config, sel = '#wrap') {
  /* Light pages: control panel in the theme colours (as most users with a light theme would set it) */
  if (!page.__dark && !('controls_style' in config)) config = { controls_style: 'theme', ...config };
  await page.evaluate(({ config, sel }) => {
    const c = document.createElement('reolink-app-card');
    c.setConfig({ cameras: window.__CARD_CAMS, ...config });
    document.querySelector(sel).appendChild(c);
    c.hass = window.__hass;
    window.__cards.push(c);
    window.__c = window.__c || c;
  }, { config, sel });
  await page.waitForTimeout(600);
}
const run = (page, fn, a) => page.evaluate(fn, a);
const card = (page, i = 0) => page.evaluateHandle((n) => window.__cards[n], i);
const hideToast = (page) => run(page, () => window.__cards.forEach((c) => c.shadowRoot.getElementById('toast').classList.remove('show')));

/* Tap with a visible touch point: element by id or selector inside the card */
async function tap(page, sel, i = 0) {
  const r = await run(page, ({ sel, i }) => {
    const root = window.__cards[i].shadowRoot;
    const el = root.getElementById(sel) || root.querySelector(sel);
    if (!el) return null;
    const b = el.getBoundingClientRect();
    window.__tap(b.left + b.width / 2, b.top + b.height / 2);
    return true;
  }, { sel, i });
  if (!r) throw new Error(`tap: ${sel} not found`);
  await page.waitForTimeout(260);
  await run(page, ({ sel, i }) => { const root = window.__cards[i].shadowRoot; (root.getElementById(sel) || root.querySelector(sel)).click(); }, { sel, i });
}

/* Save a screenshot as WebP (quality 88) */
async function save(page, name, sel = '#wrap') {
  const png = path.join(os.tmpdir(), `rac-${name}.png`);
  await hideToastIfAsked(page);
  await page.locator(sel).first().screenshot({ path: png, animations: 'disabled' });
  fs.mkdirSync(IMAGES, { recursive: true });
  const out = path.join(IMAGES, `${name}.webp`);
  execFileSync('python3', ['-I', '-c', 'import sys;from PIL import Image;Image.open(sys.argv[1]).convert("RGB").save(sys.argv[2],"WEBP",quality=88,method=6)', png, out]);
  fs.rmSync(png);
  if (page.__errors.length) console.warn(name, page.__errors);
  console.log(`images/${name}.webp  ${Math.round(fs.statSync(out).size / 1024)} KB`);
}
async function hideToastIfAsked(page) { if (page.__keepToast) return; await hideToast(page); }

/* ---------- screenshots ---------- */
const frame = (kind, id, w, h) => `<div class="frame ${kind}">${kind === 'desk' ? '<div class="bar-top"><i></i><i></i><i></i></div>' : ''}<div id="${id}" style="width:${w}px${h ? `;height:${h}px` : ''}"></div></div>`;
const layout = (page, html, cls = 'grad') => run(page, ({ html, cls }) => { document.getElementById('root').innerHTML = `<div class="scene ${cls}" id="comp">${html}</div>`; }, { html, cls });

const SHOT_LIST = {
  /* Title picture: desktop dashboard and phone */
  async hero() {
    const page = await newPage({ width: 1600, height: 900 });
    await layout(page, `${frame('desk', 'd', 1040)}${frame('phone', 'p', 380)}`);
    await mount(page, { layout: 'right', auto_live: true }, '#d');
    await mount(page, { auto_live: true, show_settings: false }, '#p');
    await run(page, () => { window.__cards[1]._select(1); window.__sceneOver.garden = 'scenes/garden-person.jpg'; window.__setState('binary_sensor.garden_person', 'on'); });
    await page.waitForTimeout(900);
    await save(page, 'hero', '#comp');
  },
  async live() {
    const page = await newPage({});
    await mount(page, { auto_live: true });
    await run(page, () => { window.__c._select(1); window.__sceneOver.garden = 'scenes/garden-person.jpg'; window.__setState('binary_sensor.garden_person', 'on'); });
    await page.waitForTimeout(800);
    await run(page, () => { window.__c._ptzOpen = true; window.__c._update(); });
    await page.waitForTimeout(300);
    await save(page, 'live');
  },
  async playback() {
    const page = await newPage({});
    await mount(page, { auto_live: false });
    await run(page, () => window.__c._setMode('play'));
    await page.waitForTimeout(900);
    await run(page, () => { const b = window.__c.shadowRoot.querySelector('#list .item[data-i="0"]'); b && b.click(); });
    await page.waitForTimeout(3200);
    await run(page, () => { const v = window.__c.shadowRoot.getElementById('video'); if (v) v.pause(); });
    await save(page, 'playback');
  },
  async grid() {
    const page = await newPage({});
    await mount(page, { auto_live: true, start_view: 'grid' });
    await page.waitForTimeout(600);
    await save(page, 'grid');
  },
  async landscape() {
    const page = await newPage({ width: 1180, height: 800 });
    await run(page, () => { document.getElementById('wrap').style.width = '1140px'; });
    await mount(page, { auto_live: true, layout: 'right' });
    await run(page, () => window.__c._select(2));
    await page.waitForTimeout(1200);
    await save(page, 'landscape');
  },
  async doorbell() {
    const page = await newPage({});
    await mount(page, { auto_live: false });
    await run(page, () => { window.__sceneOver.front_door = 'scenes/entrance-visitor.jpg'; window.__setState('binary_sensor.front_door_visitor', 'on'); });
    await page.waitForTimeout(900);
    await save(page, 'doorbell');
  },
  /* Cameras of different makers in one card */
  async 'multi-brand'() {
    const page = await newPage({ width: 520, height: 1000 });
    const legend = CAMS.map((c) => `<span><b>${c.name}</b> ${c.brand}</span>`).join('');
    await layout(page, `<div><div id="m" style="width:440px"></div><div class="legend">${legend}</div></div>`);
    await mount(page, { auto_live: true, start_view: 'grid', show_settings: false }, '#m');
    await page.waitForTimeout(800);
    await save(page, 'multi-brand', '#comp');
  },
  async dark() {
    const page = await newPage({ theme: 'dark' });
    await mount(page, { auto_live: true });
    await page.waitForTimeout(1600);
    await save(page, 'dark');
  },
  async light() {
    const page = await newPage({ theme: 'light' });
    await mount(page, { auto_live: true, controls_style: 'theme' });
    await page.waitForTimeout(1600);
    await save(page, 'light');
  },
};

/* Gallery (screenshots:all) */
const GALLERY = {
  async tablet() {
    const page = await newPage({ width: 1100, height: 900 });
    await layout(page, frame('tablet', 't', 980));
    await mount(page, { auto_live: true, start_view: 'grid', layout: 'right', grid_focus: true }, '#t');
    await page.waitForTimeout(1000);
    await save(page, 'tablet', '#comp');
  },
  async talk() {
    const page = await newPage({});
    await mount(page, { auto_live: true });
    await run(page, () => { window.__sceneOver.front_door = 'scenes/entrance-visitor.jpg'; });
    await page.waitForTimeout(500);
    await run(page, () => window.__c._toggleTalk());
    await page.waitForTimeout(2600);
    await save(page, 'talk');
  },
  async detection() {
    const page = await newPage({});
    page.__keepToast = true;
    await mount(page, { auto_live: true, start_view: 'grid' });
    await run(page, () => { window.__sceneOver.driveway = 'scenes/driveway-car.jpg'; window.__setState('binary_sensor.driveway_vehicle', 'on'); });
    await page.waitForTimeout(900);
    await save(page, 'detection');
  },
  async editor() {
    const page = await newPage({ width: 480, height: 1500 });
    await layout(page, '<div class="edwrap"><div id="e"></div></div>', '');
    await run(page, (cams) => {
      window.__openGroups = ['grp_display'];
      const ed = document.createElement('reolink-app-card-editor');
      ed.hass = window.__hass;
      ed.setConfig({ type: 'custom:reolink-app-card', cameras: cams, controls_style: 'theme' });
      document.getElementById('e').appendChild(ed);
      window.__ed = ed;
    }, CARD_CAMS);
    await page.waitForTimeout(500);
    await run(page, () => { const r = window.__ed.shadowRoot; r.getElementById('btnhead').click(); });
    await page.waitForTimeout(300);
    await save(page, 'editor', '.edwrap');
  },
  async buttons() {
    const page = await newPage({});
    const buttons = ['siren', 'light', { entity: 'lock.front_door', name: 'Door opener', service: 'lock.open', icon: 'mdi:door-open' }, 'talk', 'snap',
      { entity: 'light.terrace_string_lights', icon: 'mdi:string-lights' }, { entity: 'cover.garage_door', icon: 'mdi:garage' }];
    await mount(page, { auto_live: true, buttons });
    await page.waitForTimeout(600);
    await save(page, 'buttons');
  },
};

/* ---------- animations ---------- */
async function record(name, opts, flow, seconds) {
  const dir = path.join(CACHE, 'video', name);
  fs.rmSync(dir, { recursive: true, force: true });
  const page = await newPage({ ...opts, video: dir });
  // Slowly moving camera picture only where the GIF stays small enough
  if (opts.anim) await run(page, () => document.body.classList.add('anim'));
  await flow(page);
  const start = (page.__flowStart - page.__t0) / 1000;
  const ctx = page.context();
  await page.close(); await ctx.close();
  const webm = fs.readdirSync(dir).find((f) => f.endsWith('.webm'));
  fs.mkdirSync(path.join(IMAGES, 'demo'), { recursive: true });
  const out = path.join(IMAGES, 'demo', `${name}.gif`);
  const w = opts.gifWidth || opts.width || 420;
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(start), '-t', String(seconds), '-i', path.join(dir, webm),
    '-vf', `fps=10,scale=${w}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle`, out]);
  if (page.__errors.length) console.warn(name, page.__errors);
  console.log(`images/demo/${name}.gif  ${Math.round(fs.statSync(out).size / 1024)} KB`);
}
const begin = async (page) => { await page.waitForTimeout(400); page.__flowStart = Date.now(); };
const pause = (page, ms) => page.waitForTimeout(ms);

const GIF_LIST = {
  /* Live view, switching cameras, grid */
  overview: [{ width: 420, height: 560 }, async (p) => {
    await mount(p, { auto_live: true, show_settings: false });
    await begin(p);
    await pause(p, 1800);
    await tap(p, '#tabs button:nth-child(2)'); await pause(p, 1800);
    await tap(p, '#tabs button:nth-child(4)'); await pause(p, 1800);
    await tap(p, 'gridbtn'); await pause(p, 2200);
    await tap(p, '#grid .cell[data-i="2"]'); await pause(p, 900);
    await tap(p, '#grid .cell[data-i="2"]'); await pause(p, 1800);
  }, 12],
  /* Timeline, event selection and zoom */
  playback: [{ width: 420, height: 700 }, async (p) => {
    await mount(p, { auto_live: false, show_settings: false });
    await begin(p);
    await pause(p, 700);
    await tap(p, 'm-play'); await pause(p, 1400);
    await tap(p, '#list .item[data-i="1"]'); await pause(p, 3000);
    const tl = await run(p, () => { const b = window.__c.shadowRoot.getElementById('tl').getBoundingClientRect(); return { x: b.left + b.width * 0.55, y: b.top + b.height / 2 }; });
    await p.mouse.move(tl.x, tl.y);
    for (let i = 0; i < 6; i++) { await p.mouse.wheel(0, -240); await pause(p, 220); }
    await pause(p, 1200);
    await tap(p, '#list .item[data-i="0"]'); await pause(p, 2200);
  }, 10],
  /* Incoming call, answer, talk */
  doorbell: [{ width: 420, height: 470 }, async (p) => {
    await mount(p, { auto_live: true, show_settings: false });
    await begin(p);
    await pause(p, 1200);
    await run(p, () => { window.__sceneOver.front_door = 'scenes/entrance-visitor.jpg'; window.__setState('binary_sensor.front_door_visitor', 'on'); });
    await pause(p, 2400);
    await tap(p, '.rb.yes'); await pause(p, 4400);
  }, 8],
  /* Person detected: the card jumps to the camera */
  detection: [{ width: 420, height: 470 }, async (p) => {
    p.__keepToast = true;
    await mount(p, { auto_live: true, show_settings: false });
    await begin(p);
    await pause(p, 1500);
    await run(p, () => { window.__sceneOver.garden = 'scenes/garden-person.jpg'; window.__setState('binary_sensor.garden_person', 'on'); });
    await pause(p, 4500);
  }, 6],
  /* Visual editor and own buttons */
  customization: [{ width: 900, height: 860, gifWidth: 760 }, async (p) => {
    await layout(p, '<div class="edwrap" style="height:780px;overflow:hidden"><div id="e"></div></div><div id="c" style="width:400px"></div>', '');
    await mount(p, { auto_live: true, show_settings: false }, '#c');
    await run(p, (cams) => {
      const ed = document.createElement('reolink-app-card-editor');
      ed.hass = window.__hass;
      ed.addEventListener('config-changed', (e) => { const cfg = e.detail.config; ed.setConfig(cfg); window.__c.setConfig(cfg); window.__c.hass = window.__hass; });
      ed.setConfig({ type: 'custom:reolink-app-card', cameras: cams, show_settings: false });
      document.getElementById('e').appendChild(ed);
      window.__ed = ed;
    }, CARD_CAMS);
    await begin(p);
    await pause(p, 900);
    // open "Control panel"
    await run(p, () => { const w = document.querySelector('.edwrap'); const b = window.__ed.shadowRoot.getElementById('btnbox'); w.scrollTo({ top: b.offsetTop - 200, behavior: 'smooth' }); }); await pause(p, 900);
    const hb = await run(p, () => { const b = window.__ed.shadowRoot.getElementById('btnhead').getBoundingClientRect(); return { x: b.left + 60, y: b.top + b.height / 2 }; });
    await run(p, (b) => window.__tap(b.x, b.y), hb); await pause(p, 250);
    await run(p, () => window.__ed.shadowRoot.getElementById('btnhead').click()); await pause(p, 400);
    await run(p, () => { const w = document.querySelector('.edwrap'); const b = window.__ed.shadowRoot.getElementById('btnbox'); w.scrollTo({ top: b.offsetTop - 20, behavior: 'smooth' }); }); await pause(p, 1000);
    // move "Light" up twice, hide "Siren"
    for (const [k, s] of [['light', 'button[data-a="up"]'], ['light', 'button[data-a="up"]'], ['siren', 'input']]) {
      const b = await run(p, ([k2, s2]) => { const e = window.__ed.shadowRoot.querySelector(`#btns .brow[data-b="${k2}"] ${s2}`).getBoundingClientRect(); return { x: e.left + e.width / 2, y: e.top + e.height / 2 }; }, [k, s]);
      await run(p, (bb) => window.__tap(bb.x, bb.y), b); await pause(p, 250);
      await run(p, ([k2, s2]) => window.__ed.shadowRoot.querySelector(`#btns .brow[data-b="${k2}"] ${s2}`).click(), [k, s]);
      await pause(p, 1300);
    }
    // own colours for the control panel
    await run(p, () => { const cfg = { ...window.__c._config, controls_style: 'custom', controls_color: [21, 57, 94], controls_icon_color: [255, 214, 10] }; window.__ed.setConfig(cfg); window.__c.setConfig(cfg); window.__c.hass = window.__hass; });
    await pause(p, 2400);
  }, 10],
  /* Cameras from different integrations */
  'multi-brand': [{ width: 420, height: 520 }, async (p) => {
    await mount(p, { auto_live: true, show_settings: false });
    await run(p, () => { const s = document.createElement('div'); s.id = 'brand'; s.style.cssText = 'position:fixed;left:12px;bottom:12px;padding:6px 12px;border-radius:14px;background:rgba(127,127,127,.25);font:600 14px Roboto,sans-serif;color:#fff'; document.body.appendChild(s); });
    const brand = (t) => run(p, (x) => { document.getElementById('brand').textContent = x; }, t);
    await begin(p);
    for (let i = 0; i < CAMS.length; i++) {
      if (i) await tap(p, `#tabs button:nth-child(${i + 1})`);
      await brand(`${CAMS[i].name} · ${CAMS[i].brand}`);
      await pause(p, 1500);
    }
  }, 8],
  /* Desktop, tablet, phone */
  responsive: [{ width: 1200, height: 700, gifWidth: 720 }, async (p) => {
    await run(p, () => { const w = document.getElementById('wrap'); w.style.cssText = 'width:1160px;margin:20px auto'; });
    await mount(p, { auto_live: true, show_settings: false });
    await begin(p);
    await pause(p, 2400);
    await run(p, () => { document.getElementById('wrap').style.width = '820px'; }); await pause(p, 2600);
    await run(p, () => { document.getElementById('wrap').style.width = '400px'; }); await pause(p, 3000);
  }, 8],
};

/* ---------- run ---------- */
const pick = (list) => Object.entries(list).filter(([n]) => !only.length || only.includes(n));
try {
  if (!GIFS) {
    for (const [, fn] of pick(SHOT_LIST)) await fn();
    if (ALL || only.length) for (const [, fn] of pick(GALLERY)) await fn();
  } else {
    for (const [name, [opts, flow, sec]] of pick(GIF_LIST)) await record(name, opts, flow, sec);
  }
} finally {
  await browser.close();
  server.close();
}
