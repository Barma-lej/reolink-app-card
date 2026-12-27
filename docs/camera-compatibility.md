# Camera compatibility

[← README](../README.md) · [Features](features.md) · [Configuration](configuration.md) · [Examples](examples.md) · [Camera compatibility](camera-compatibility.md) · [Notifications](notifications.md) · [Blueprints](blueprints.md) · [Troubleshooting](troubleshooting.md) · [Gallery](gallery.md) · [Development](development.md)

The card works with **any camera entity in Home Assistant**. It plays the live view through Home Assistant's own camera player, so every camera that Home Assistant can show also works in the card: Reolink, Tapo, UniFi Protect, Hikvision, ONVIF, generic RTSP cameras and others.

Cameras added with the official **Reolink integration** get extra features on top: settings, siren, spotlight, detections, quick replies, pan & tilt and playback of the SD card recordings. The card finds these entities on its own. For other cameras you can map single entities with `entities:` (see [Entities](configuration.md#entities)).

- [Feature matrix](#feature-matrix)
- [What has been tested](#what-has-been-tested)
- [Home Assistant versions](#home-assistant-versions)
- [Report your camera](#report-your-camera)

## Feature matrix

| Symbol | Meaning |
| :----: | ------- |
| ✅ | Supported |
| 🔶 | Depends on the camera and the integration, or needs an entity mapped with `entities:` |
| 🧪 | Experimental (relies on a preview feature of Home Assistant) |
| ❌ | Not supported |

| Feature | Reolink integration | Other cameras (Tapo, UniFi Protect, Hikvision, ONVIF, generic) | Notes |
| ------- | :-----------------: | :------------------------------------------------------------: | ----- |
| Live view | ✅ | ✅ | WebRTC, HLS or MJPEG, whatever Home Assistant offers for the camera |
| Grid view | ✅ | ✅ | All cameras at once; `grid: false` leaves a camera out |
| Digital zoom | ✅ | ✅ | Pinch, double-tap or ctrl + mouse wheel; start crop with `zoom` |
| Snapshot | ✅ | ✅ | Saves the current image from Home Assistant's camera proxy |
| Picture in picture | ✅ | ✅ | Depends on the browser; for every stream type from Home Assistant 2026.12 |
| Custom buttons | ✅ | ✅ | Lights, switches, locks, covers, scripts, scenes … ([Control panel](configuration.md#control-panel)) |
| Two-way audio | 🧪 | 🧪 | Home Assistant Labs feature (2026.11+); the camera must report two-way audio; HTTPS needed in a browser |
| Doorbell call screen | ✅ | 🔶 | Reolink doorbells are found automatically; any other camera with `doorbell:` and any entity that rings |
| Quick replies | ✅ | ❌ | Stored messages of Reolink doorbells |
| Playback of SD card recordings | ✅ | ❌ | Media source of the Reolink integration |
| Playback from a media folder | ✅ | ✅ | `media_folder`: clips with date and time in the file or folder name |
| Event list and timeline | ✅ | 🔶 | Reolink: from the recordings. Other cameras: only with `media_folder`, without detection types |
| Pan & tilt (PTZ) | ✅ | 🔶 | Reolink PTZ cameras automatically; others by mapping their PTZ buttons (`ptz_left`, `ptz_right` …) with `entities:`. `ptz_speed` is Reolink only |
| Camera settings | ✅ | ❌ | Detection, image, floodlight, audio and recording settings of the Reolink integration |
| Detection events | ✅ | 🔶 | Notice, red mark and jump to the camera. Other cameras: map binary sensors, e.g. `det_person: binary_sensor.terrace_person` |
| Siren, spotlight, manual recording | ✅ | 🔶 | Other cameras: map `siren`, `light`, `manual_rec` with `entities:`, or add custom buttons |
| Battery level and warnings | ✅ | 🔶 | Other cameras: map `battery` (and `battery_temp`) with `entities:` |
| Privacy mode | ✅ | 🔶 | Reolink cameras with privacy mode; others by mapping `privacy` |
| Scene mode and SD card usage | ✅ | 🔶 | Reolink Home Hub; any `input_select` / `select` as `mode_entity` |
| Second lens (TrackMix, Duo) | ✅ | ❌ | |
| Notification links (`rac=live`, `rac=event`, `rac=talk`) | ✅ | 🔶 | `rac=event` needs recordings (Reolink or `media_folder`) |

## What has been tested

| Setup | Status |
| ----- | ------ |
| Reolink Home Hub with Argus battery cameras, Android Companion app, Home Assistant 2026.11 | Tested on real hardware |
| Other Reolink models, NVR, cameras connected directly, TrackMix / Duo, doorbell, PTZ, iPhone app | Tested in a simulated Home Assistant only |
| Tapo, UniFi Protect, Hikvision, ONVIF, generic cameras | **Not yet tested on real hardware.** The card treats them like any `camera.*` entity; the simulated tests cover the live view, custom buttons, `media_folder` playback and the camera choice in the editor |

Every change runs about 250 automated tests (unit and browser tests in a simulated Home Assistant); the CI also builds a test file that can be tried in your own Home Assistant ([TESTING.md](../TESTING.md)). See [Known limitations](troubleshooting.md#known-limitations) for details.

## Home Assistant versions

| Feature | Needs |
| ------- | ----- |
| The card in general | 2024.8 (declared minimum in `hacs.json`; current development and testing use 2026.11 and later) |
| Blueprints | 2026.7 |
| Two-way audio | 2026.11, enabled under *Settings → System → Labs* |
| “Marketplace” instead of “HACS” in the menu | 2026.11 |
| Recording thumbnails, picture in picture for every stream type | 2026.12 |

Older versions hide what they don't support.

## Report your camera

The goal is a verified list of cameras and integrations. If you use the card with a camera that is not listed as tested, please tell us what works and what doesn't: [Camera compatibility report](https://github.com/niondevelop/reolink-app-card/issues/new?template=camera_compatibility.yml). Five minutes help everybody with the same camera.
