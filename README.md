<p align="center"><img src="https://raw.githubusercontent.com/niondevelop/reolink-app-card/main/images/logo.png" width="128" alt="Reolink App Card logo"></p>

# Reolink App Card

**Reolink, Tapo, UniFi & more. One app-like experience. Inside Home Assistant.**

**English** · [Deutsch](README.de.md)

[![HACS Default](https://img.shields.io/badge/HACS-Default-41BDF5.svg)](https://github.com/hacs/default)
[![Release](https://img.shields.io/github/v/release/niondevelop/reolink-app-card)](https://github.com/niondevelop/reolink-app-card/releases)
[![Downloads](https://img.shields.io/github/downloads/niondevelop/reolink-app-card/total?label=downloads)](https://github.com/niondevelop/reolink-app-card/releases)
[![Stars](https://img.shields.io/github/stars/niondevelop/reolink-app-card?style=flat)](https://github.com/niondevelop/reolink-app-card/stargazers)
[![License: MIT](https://img.shields.io/github/license/niondevelop/reolink-app-card)](LICENSE)
[![Validate](https://github.com/niondevelop/reolink-app-card/actions/workflows/validate.yml/badge.svg)](https://github.com/niondevelop/reolink-app-card/actions/workflows/validate.yml)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-support-FFDD00?logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/nion_zh)

<img src="https://raw.githubusercontent.com/niondevelop/reolink-app-card/main/images/hero.webp" alt="Reolink App Card on a desktop dashboard and on a phone" width="100%">

A modern, all-in-one camera card for Home Assistant. Watch your cameras, browse recordings, answer your doorbell and control your devices – all from one intuitive interface.

Originally inspired by the Reolink app, designed for any Home Assistant camera entity. **No Reolink camera required.**

[![Open in the Marketplace](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=niondevelop&repository=reolink-app-card&category=plugin)

> [!NOTE]
> The card is still a work in progress. If something doesn't work, please [open an issue](https://github.com/niondevelop/reolink-app-card/issues/new/choose). 🐛

## One card. Multiple camera brands.

**Reolink** · **Tapo** · **UniFi Protect** · **Hikvision** · **ONVIF** · **any Home Assistant camera**

- **Every camera in Home Assistant:** live view, grid, zoom, snapshot, picture in picture, own buttons, recordings from a media folder; two-way audio where Home Assistant supports it.
- **Reolink cameras additionally:** camera settings, SD card playback with events, detections, pan, tilt & zoom, siren, spotlight, quick replies.
- **Tested on real hardware:** so far Reolink only. Details and what can be added with `entities:`: **[compatibility matrix](docs/camera-compatibility.md)**.

<img src="https://raw.githubusercontent.com/niondevelop/reolink-app-card/main/images/demo/overview.gif" width="320" alt="Live view, switching cameras and grid view"> <img src="https://raw.githubusercontent.com/niondevelop/reolink-app-card/main/images/multi-brand.webp" width="320" alt="Reolink, Tapo and UniFi Protect cameras in one card">

## Why this card?

The standard camera card of Home Assistant shows one picture. This card is a complete camera app:

- **Live view that saves battery:** starts when the card is visible, pauses after 5 minutes or when you leave; the red **LIVE** only shows while the video really runs.
- **Recordings with a timeline:** day picker, filters for person, vehicle, animal and more, a zoomable 24-hour timeline, thumbnails, speeds and download.
- **Pan, tilt & zoom:** arrows, zoom and saved positions for PTZ cameras, right below the picture.
- **Doorbell like a phone call:** Decline, Quick reply or Answer – answering starts two-way audio right away.
- **Smart detection:** when a camera sees a person, vehicle or animal, the card jumps to it.
- **All cameras at once:** grid view; on wide screens a sidebar with events and settings.
- **Your own control panel:** built-in buttons in any order, plus your door opener or patio light; colours from your theme or your own.
- **Set up in a minute:** the visual editor finds your cameras; no YAML needed.
- **Seven languages:** English, German, French, Croatian, Polish, Russian and Slovenian.

All features: **[docs/features.md](docs/features.md)**

| Pan, tilt & zoom | Playback | Doorbell |
| :-: | :-: | :-: |
| <img src="https://raw.githubusercontent.com/niondevelop/reolink-app-card/main/images/live.webp" width="250" alt="Pan, tilt and zoom with saved positions"> | <img src="https://raw.githubusercontent.com/niondevelop/reolink-app-card/main/images/playback.webp" width="250" alt="Playback with timeline"> | <img src="https://raw.githubusercontent.com/niondevelop/reolink-app-card/main/images/doorbell.webp" width="250" alt="Doorbell call screen"> |
| **Light theme** | **Dark theme** | **Grid** |
| <img src="https://raw.githubusercontent.com/niondevelop/reolink-app-card/main/images/light.webp" width="250" alt="Light theme"> | <img src="https://raw.githubusercontent.com/niondevelop/reolink-app-card/main/images/dark.webp" width="250" alt="Dark theme"> | <img src="https://raw.githubusercontent.com/niondevelop/reolink-app-card/main/images/grid.webp" width="250" alt="Grid view"> |

**Phone, tablet and desktop:** narrow cards stack everything, wide cards get a sidebar.

<img src="https://raw.githubusercontent.com/niondevelop/reolink-app-card/main/images/landscape.webp" width="100%" alt="Wide card with sidebar">

More pictures and all animations (playback, doorbell, detection, customization, responsive layout): **[Gallery](docs/gallery.md)**

<sub>Screenshots show the real card in a simulated Home Assistant with demo photos.</sub>

## Installation

### Marketplace / HACS

[![Open in the Marketplace](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=niondevelop&repository=reolink-app-card&category=plugin)

1. Open **Settings → Marketplace** (Home Assistant 2026.11 and later; on older versions open **HACS**)
2. Search for “Reolink App Card” and select **Install**
3. Reload your browser (in the Companion app: Settings → *Reset frontend cache*)

The card is part of the default Marketplace / HACS catalog, so no custom repository is needed. If you added it as a custom repository before, you can remove that entry; the installed card stays.

The Marketplace adds the dashboard resource for you (`/local/community/reolink-app-card/reolink-app-card.js`). If you manage resources in YAML, add it there yourself.

### Manual installation

Copy `dist/reolink-app-card.js` to `/config/www/` and add it under **Settings → Dashboards → Resources** as a JavaScript module with the URL `/local/reolink-app-card.js`.

## Configuration

Add the card with **Add card → Reolink App Card** and pick your cameras in the visual editor. Or in YAML:

```yaml
type: custom:reolink-app-card
cameras:
  - name: Front door
    entity: camera.front_door_fluent       # Reolink
  - name: Terrace
    entity: camera.terrace_hd_stream       # Tapo, UniFi Protect, ONVIF … work the same way
```

Under *Add to dashboard* on a Reolink camera, the card is also offered ready configured.

## Two-way audio

1. **Turn on the Labs feature** (once, for all devices): in Home Assistant 2026.11 or later under *Settings → System → Labs → Two-way audio* (admin account). Without it Home Assistant reports two-way audio for no camera, and the handset stays greyed out.
2. **The camera stream** must report two-way audio and play over **WebRTC**.
3. **Open Home Assistant** the way the table shows.

Not needed with `talk_app: true` (the handset opens the Reolink app) or `talk_url` (your own link).

| Opened in | Address | Works? | Who provides the microphone | How to talk |
| --- | --- | :-: | --- | --- |
| Browser (PC, phone) | **HTTPS** (Nabu Casa, reverse proxy, own certificate) | ✅ | The browser, through Home Assistant's WebRTC player (asks once for permission) | Hold to talk (default) or `talk_mode: open` |
| Browser | **HTTP** (e.g. `http://homeassistant.local:8123`) | ❌ | Browsers block the microphone without HTTPS | – |
| Companion app | **HTTPS** (e.g. external URL via Nabu Casa) | ✅ | The page in the app, like in a browser (the app needs microphone permission) | Hold to talk or `talk_mode: open` |
| Companion app | **HTTP** (local internal URL) | ✅ recent apps | The app itself sends the microphone | Tap to call, tap again to hang up |
| Fully Kiosk Browser (wall tablet) | **HTTPS** | ✅ | The browser in Fully – turn on *Web Content Settings → Enable Microphone Access* and allow the microphone for Fully in Android | Hold to talk or `talk_mode: open` |
| Fully Kiosk Browser | **HTTP** | ❌ | Like any browser, no microphone without HTTPS | – |
| Kiosk Satellite (wall tablet) | **HTTPS** | ✅ | The page in the app – *Enable microphone access* on (default) and the microphone allowed for the app in Android; wake word detection pauses while you talk | Hold to talk or `talk_mode: open` |
| Kiosk Satellite | **HTTP** | ❌ | Like a browser, no microphone without HTTPS (the app does not offer the Companion app microphone) | – |
| Away from home | usually HTTPS via Nabu Casa | ✅ if WebRTC connects | as with HTTPS | as with HTTPS |

**Check two-way audio** at the end of the camera settings shows what applies on the device you are using: HTTPS or HTTP with the Companion app, microphone permission, and two-way audio and WebRTC for each stream. Details: [Setup notes](docs/troubleshooting.md#setup-notes).

## Documentation

| | |
| - | - |
| [Features](docs/features.md) | Everything the card can do |
| [Configuration](docs/configuration.md) | All card and camera options, entities, control panel, colours |
| [Examples](docs/examples.md) | Reolink only, without Reolink, mixed, doorbell, media folder, wall tablet |
| [Camera compatibility](docs/camera-compatibility.md) | Feature matrix, what has been tested, Home Assistant versions |
| [Notifications](docs/notifications.md) | Open the card from a push notification (live, recording, answer) |
| [Blueprints](docs/blueprints.md) | Camera mode, notifications by mode, doorbell call |
| [Troubleshooting](docs/troubleshooting.md) | Common questions, setup notes, known limitations |
| [Gallery](docs/gallery.md) | All screenshots and animations |
| [Development](docs/development.md) | Building, tests, screenshots, statistics |

## Known limitations

- Tested on real hardware with one setup: Reolink Home Hub with Argus battery cameras and the Android Companion app. **Cameras from other makers have not been tested on real hardware yet.**
- Two-way audio is a preview (Labs) feature of Home Assistant and needs HTTPS in a browser.
- High resolution recordings are often H.265, which Chrome and Firefox can't always play.
- A Home Assistant update can break parts of the live view until the card is updated.

All details: [Known limitations](docs/troubleshooting.md#known-limitations)

## Community and feedback

**Using the card with Tapo, UniFi Protect, Hikvision, ONVIF or another camera?** Please tell us what works: [Camera compatibility report](https://github.com/niondevelop/reolink-app-card/issues/new?template=camera_compatibility.yml). Every report helps to build a verified compatibility list.

- Found a bug? [Bug report](https://github.com/niondevelop/reolink-app-card/issues/new?template=bug_report.yml)
- An idea? [Feature request](https://github.com/niondevelop/reolink-app-card/issues/new?template=feature_request.yml)
- Help testing new versions before they are released: [TESTING.md](TESTING.md)
- Contribute code: [CONTRIBUTING.md](CONTRIBUTING.md)

## Support

If you like the card, you can buy me a coffee. Thank you!

<a href="https://buymeacoffee.com/nion_zh"><img src="https://img.buymeacoffee.com/button-api/?text=Buy%20me%20a%20coffee&emoji=%E2%98%95&slug=nion_zh&button_colour=FFDD00&font_colour=000000&font_family=Inter&outline_colour=000000&coffee_colour=ffffff" height="40" alt="Buy me a coffee"></a>

## License

[MIT](LICENSE)
