# Kashira 1.1.0

A frosted-glass look for GTK4 and libadwaita apps. Window blur is provided by [Blur My Shell](https://github.com/aunetx/blur-my-shell), with experimental native GTK4 blur on GNOME 51+.

- **UUID:** `kashira@igancuhz`
- **GNOME Shell:** 49, 50, 51
- **License:** GPL-3.0-only (see [`LICENSE`](LICENSE))
- **Repository:** [github.com/IganKuhz/kashira](https://github.com/IganKuhz/kashira)

Kashira styles GTK4 and libadwaita applications only. It does not modify GNOME Shell, the Shell theme, panel, overview, dash or lock screen.

## Requirements

- **GNOME Shell 49, 50 or 51** for the extension
- **GTK 4.20 or later in each application** for the current stylesheet, including light/dark and contrast media queries; CSS variables require GTK 4.16, but that alone is not enough
- **BMS:** Blur My Shell installed and enabled for window blur; transparency can work without blur
- **GTK4:** Experimental native blur requires GNOME 51+, GTK 4.24+ in the application, and a Wayland compositor advertising `ext-background-effect-v1`
- **Flatpak:** Enable **Theme access** in Kashira and reopen the app to load the stylesheet; per-app permission overrides can still block access

Flatpak applications use the GTK version supplied by their runtime, independently of the host GNOME version. Check the runtime with `flatpak info APP_ID`. GTK3 applications are not supported.

Kashira styles surfaces; it does not force applications into dark mode. An app must follow the system appearance preference or have its own dark mode enabled. For Flatpak apps, the desktop settings portal must also communicate that preference.

## Screenshots

Real screenshots with the Rose Bloom wallpaper. Click an image to view it at full size.

### Files

Translucent navigation and context menus, with an opaque file area.

| Dark | Light |
| --- | --- |
| [![Files in dark mode with a translucent context menu](images/files-dark.webp)](images/files-dark.webp) | [![Files in light mode with a translucent context menu](images/files-light.webp)](images/files-light.webp) |

### Software

Gradia's app details, with translucent surrounding surfaces and an opaque screenshot gallery.

| Dark | Light |
| --- | --- |
| [![Software showing Gradia in dark mode](images/software-dark.webp)](images/software-dark.webp) | [![Software showing Gradia in light mode](images/software-light.webp)](images/software-light.webp) |

### Calculator

History and input share one translucent display background.

| Dark | Light |
| --- | --- |
| [![Calculator in dark mode](images/calculator-dark.webp)](images/calculator-dark.webp) | [![Calculator in light mode](images/calculator-light.webp)](images/calculator-light.webp) |

### Appearance

Clear preset with the GTK4 blur method selected.

| Dark | Light |
| --- | --- |
| [![Kashira Appearance settings in dark mode](images/appearance-dark.webp)](images/appearance-dark.webp) | [![Kashira Appearance settings in light mode](images/appearance-light.webp)](images/appearance-light.webp) |

## Features

### Transparency and accent color

Choose a preset in **Preferences → Appearance → Transparency and tint**:

| Preset | Light: surfaces / raised bars / content | Dark: surfaces / raised bars / content |
| --- | --- | --- |
| **Clear** | 75 % / 80 % / 55 % | 84 % / 88 % / 50 % |
| **Misty** *(default)* | 80 % / 85 % / 60 % | 88 % / 91 % / 55 % |
| **Clouded** | 85 % / 90 % / 65 % | 92 % / 94 % / 60 % |

The percentages are the opacity of each background layer. A bar or content layer over the window looks more opaque than its percentage alone. Content uses the listed value only when **Content areas** is enabled in **Surfaces**. The option is **off by default**. Calculator is exempt from Content areas: its history and input share one display background at 65 % opacity in light mode and 70 % in dark mode; their opacity combines with the window. OSD (70 %) does not change with the preset. Cards and grouped lists on supported translucent surfaces also use 65 % opacity in light mode and 70 % in dark mode, with dark colors derived from Adwaita's semantic base.

**Accent color** optionally tints the GTK4 palette with GNOME's accent color. It is **off by default** and disabled under high contrast.

See the [transparency design guide](docs/transparency.md) for how Kashira preserves Adwaita's visual hierarchy.

### Window blur

**BMS** is the default and works on GNOME 49, 50 and 51+. **GTK4** is experimental and requires GNOME 51+ and Wayland background blur support. If Blur My Shell is missing or disabled, transparency still works and the BMS status row in **Window blur** shows how to install or enable it.

- **Frosted Glass:** Dual Kawase blur, radius `30`, brightness `1.0`.
- **Glacial Veil:** Dual Kawase blur, radius `4`, brightness `1.0`, followed by the luminosity, refraction and noise effects of Blur My Shell's Liquid Glass pipeline.

In BMS mode, Blur My Shell blurs all eligible applications and the Blur preset is configurable. In the experimental GTK4 mode, supported windows use native blur while BMS uses Frosted Glass for the agreed 10-app whitelist. A whitelisted app with native support may receive both effects.

Managed settings: `blur`, `blur-menus`, `blur-on-overview`, `opacity`, `dynamic-opacity` (set to `false`), `unblur-when-fullscreen`, `enable-all`, `pipeline-auto-mode`, `pipeline`, and the application whitelist in GTK4 mode. Kashira records previous values and restores only values still matching what it applied. On returning to BMS or disabling Kashira, it restores the prior whitelist unless the user changed it. It never changes the blacklist.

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

The ZIP contains only the extension files, license, `themes/` and `schemas/` (XML); GNOME compiles the schema on install. Documentation, screenshots and tests stay in the repository.

## Local tests

Run `bash scripts/test.sh` in a graphical GNOME session with GTK4, GJS, Node.js, and Blur My Shell installed. The script compiles the schema in a temporary directory and uses an in-memory GSettings backend and isolated GTK configuration; it does not modify your BMS settings or installed extension. It checks blur transitions and restoration, Preferences controls, 128 surface combinations, and native CSS. See the [CSS maintenance contract](docs/transparency.md#css-maintenance-contract) before adding app-specific rules.

## Credits

Kashira builds on ideas and adapted helper code from [Iridescence](https://github.com/pakovm-git/Iridescence) and [Tint my Gnome](https://github.com/pakovm-git/Tint-my-Gnome) by PakoVM, and integrates with [Blur My Shell](https://github.com/aunetx/blur-my-shell) by aunetx. Attribution is also noted in the relevant source files.

Kashira is distributed under **GPL-3.0-only**. See [`LICENSE`](LICENSE).
