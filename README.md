# Kashira 1.0.0

A frosted-glass look for GTK4 and libadwaita apps. Window blur is provided by [Blur My Shell](https://github.com/aunetx/blur-my-shell).

- **UUID:** `kashira@igancuhz`
- **GNOME Shell:** 49, 50, 51
- **License:** GPL-3.0-only (see [`LICENSE`](LICENSE))
- **Repository:** [github.com/IganKuhz/kashira](https://github.com/IganKuhz/kashira)

Kashira styles GTK4 and libadwaita applications only. It does not modify GNOME Shell, the Shell theme, panel, overview, dash or lock screen.

## Screenshots

| Preferences: Misty + Frosted Glass | Preferences: Clear + Glacial Veil |
| --- | --- |
| ![Kashira preferences with Misty and Frosted Glass](images/preferences-misty-frosted-glass.png) | ![Kashira preferences with Clear and Glacial Veil](images/preferences-clear-glacial-veil.png) |

| Files (light) | Software (light) | Audio player |
| --- | --- | --- |
| ![Files in light mode](images/files-light.png) | ![GNOME Software in light mode](images/software-light.png) | ![Transparent audio player window](images/audio-player.png) |

## Features

### Transparency and accent color

Choose a preset in **Preferences → Appearance → Transparency & Tint**:

| Preset | Light: surfaces / raised bars | Dark: surfaces / raised bars |
| --- | --- | --- |
| **Clear** | 75 % / 80 % | 84 % / 88 % |
| **Misty** *(default)* | 80 % / 85 % | 88 % / 91 % |
| **Clouded** | 85 % / 90 % | 92 % / 94 % |

OSD stays at 70 % and the Calculator display at 10 %. **Accent color** optionally tints the GTK4 palette with GNOME's accent color; it is **off by default** and disabled under high contrast.

### Blur My Shell

Kashira configures Blur My Shell automatically while enabled. If Blur My Shell is missing or disabled, transparency still works and **Blur Effects** shows how to install or enable it.

- **Frosted Glass:** Dual Kawase blur, radius `30`, brightness `1.0`.
- **Glacial Veil:** Dual Kawase blur, radius `4`, brightness `1.0`, followed by the luminosity, refraction and noise effects of Blur My Shell's Liquid Glass pipeline.

Managed settings: `blur`, `blur-menus`, `blur-on-overview`, `opacity`, `dynamic-opacity` (set to `false`), `unblur-when-fullscreen`, `enable-all`, `pipeline-auto-mode`, `pipeline`. Kashira records the previous values and, on disable, restores only values that still match what it applied. It does not replace Blur My Shell's application whitelist/blacklist.

### Flatpak theme access

**Theme access** is off by default. When enabled, it grants Flatpak apps read-only access to:

- `xdg-config/gtk-4.0:ro`
- `xdg-config/kashira:ro`

Grants are written to `~/.local/share/flatpak/overrides/global` and recorded in `~/.config/kashira/flatpak-state.json`. Turning it off removes only grants added by Kashira.

### Managed files

- `~/.config/kashira/gtk.css` is owned by Kashira and imported once from `~/.config/gtk-4.0/gtk.css`.
- To refresh running GTK apps, Kashira briefly toggles **High Contrast** and restores it after about 200 ms.
- No telemetry or network requests are used.

## Build and install

```sh
./scripts/build-zip.sh
gnome-extensions install --force dist/kashira@igancuhz.shell-extension.zip
```

The ZIP contains the extension files, `themes/` and `schemas/` (XML); GNOME compiles the schema on install.

## Credits

Kashira builds on ideas and adapted helper code from [Iridescence](https://github.com/pakovm-git/Iridescence) and [Tint my Gnome](https://github.com/pakovm-git/Tint-my-Gnome) by PakoVM, and integrates with [Blur My Shell](https://github.com/aunetx/blur-my-shell) by aunetx. Attribution is also noted in the relevant source files.

Kashira is distributed under **GPL-3.0-only**. See [`LICENSE`](LICENSE).
