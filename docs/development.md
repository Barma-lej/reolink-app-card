# Development

[← README](../README.md) · [Features](features.md) · [Configuration](configuration.md) · [Examples](examples.md) · [Camera compatibility](camera-compatibility.md) · [Notifications](notifications.md) · [Blueprints](blueprints.md) · [Troubleshooting](troubleshooting.md) · [Gallery](gallery.md) · [Development](development.md)

The source code lives in `src/` and is bundled into `dist/` with esbuild; there are unit and browser tests. Project layout, commands and conventions are in [CONTRIBUTING.md](../CONTRIBUTING.md).

**Help testing:** every pull request comes with a ready-to-use test file that you can try in your own Home Assistant next to the stable version, and switch back with one tap. See [TESTING.md](../TESTING.md).

## Commands

| Command | What it does |
| ------- | ------------ |
| `npm run build` | Bundle `src/` into `dist/reolink-app-card.js` |
| `npm test` | Unit tests |
| `npm run test:browser` | Browser tests against a simulated Home Assistant (Playwright) |
| `npm run check` | All of the above |
| `npm run screenshots` | README screenshots (`images/*.webp`) |
| `npm run screenshots:all` | README screenshots plus the gallery |
| `npm run gifs` | Animations (`images/demo/*.gif`) |

## Screenshots and animations

All README media are made from the real card, so they can be renewed for every release:

1. `npm run build`
2. `npm run screenshots:all` and `npm run gifs`

Requirements: Playwright's Chromium (installed with `npm install`), **ffmpeg** (demo clips and GIFs) and **Python 3 with Pillow** (WebP conversion). The fonts load from Google Fonts, so the first run needs internet access.

How it works:

- `scripts/screenshots/page.html` is a small simulated Home Assistant: `ha-card`, `ha-icon`, the camera player and a simplified `ha-form` are stand-ins, the card itself is the real `dist/reolink-app-card.js`.
- `scripts/screenshots.mjs` builds a demo home with five cameras (three Reolink, one Tapo, one UniFi Protect), their entities, recordings and thumbnails, and drives the card like a user. Animations are recorded as video and converted to GIF with ffmpeg (10 fps, 128 colours).
- The camera pictures are demo photos in `scripts/screenshots/scenes/` (no private recordings): `entrance`, `garden`, `terrace`, `garage`, `driveway` and event versions (`entrance-visitor`, `garden-person`, `terrace-cat`, `driveway-car`). Clips for playback are made from them with ffmpeg and cached in `scripts/screenshots/.cache/` (not committed).
- Options: `--lang=de` for another card language, `--only=hero,live` for single pictures.

Formats: screenshots are WebP (about 70–450 KB each), animations GIF (about 0.5–2.7 MB each). GitHub and the Home Assistant Marketplace both show the README in a browser, where WebP and GIF work everywhere. Videos in the repository would not play inline in a GitHub README, which is why the animations are GIFs. The README loads only the title picture, a few screenshots and one GIF; the rest is in the [Gallery](gallery.md).

## Statistics

The card itself sends **no** telemetry and never will. What can be seen about the project comes from GitHub:

| What | Where | Kept for |
| ---- | ----- | -------- |
| Release downloads | Shields.io badge in the README (`github/downloads/…/total`), or the GitHub API | Forever; counts downloads of the release file, not active installations (Marketplace updates download again, manual installs are not counted) |
| Stars, forks, watchers | Repository page, badge | Forever |
| Views, unique visitors | *Insights → Traffic* (repository owner only) | 14 days |
| Clones | *Insights → Traffic* | 14 days |
| Referring sites, popular content | *Insights → Traffic*; popular content lists single files, so `README.md` and `README.de.md` show up separately when they are among the top 10 | 14 days |

**Keeping traffic data longer (optional, not set up):** a scheduled GitHub Actions workflow could read `GET /repos/{owner}/{repo}/traffic/views`, `…/clones`, `…/popular/referrers` and `…/popular/paths` once a day and append the aggregated numbers (no IP addresses or user data are available there anyway) to a CSV file in a separate branch. Caveats:

- The traffic API needs push access. The workflow's built-in `GITHUB_TOKEN` cannot read it, so a fine-grained personal access token with *Administration: read* for this repository only has to be stored as an Actions secret.
- Data in a public branch is visible to everybody; keep only totals.
- Alternatives without a token in the repository: check *Insights → Traffic* every two weeks, or use an external service that stores the numbers for you.
