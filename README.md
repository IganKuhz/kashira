# Kashira

A GNOME Shell extension that adds transparency and blur integration to GTK4 and libadwaita applications.

## Latest changes

### 1.1.2

- Made Loupe's image canvas follow the Content areas surface in light and dark mode.
- Preserved Loupe's opaque contrast matte for transparent images and native canvas in fullscreen and High Contrast.
- Added a complementary Loupe 51.2 patch with instructions; Kashira alone does not remove Loupe's opaque canvas.

[Version history](CHANGELOG.md)

## Requirements

- GNOME Shell **49, 50 or 51**.
- **GTK 4.20+** in each application, including its Flatpak runtime.
- **Blur:** [Blur My Shell](https://github.com/aunetx/blur-my-shell) installed and enabled, or experimental native GTK4 blur with GNOME 51+, GTK 4.24+ and Wayland `ext-background-effect-v1` support.

## Install

Download the ZIP from [Releases](https://github.com/IganKuhz/kashira/releases/latest), then run:

```sh
gnome-extensions install --force kashira@igancuhz.shell-extension.zip
```

Log out and back in, enable **Kashira** in GNOME Extensions, and reopen your applications.

## Settings

- **Transparency:** Clear, Misty (default) or Clouded.
- **Surfaces:** choose which areas are translucent; content areas are off by default. Loupe's canvas requires the optional [Loupe 51.2 patch](patches/README.md); Kashira alone does not change Loupe's opaque canvas.
- **Accent color:** optionally tint surfaces with GNOME's accent color.
- **Window blur:** BMS with Frosted Glass or Glacial Veil, or experimental GTK4.
- **Theme access:** enable for Flatpak applications, then reopen them.

## Screenshots

### Files

| Dark | Light |
| --- | --- |
| [![Files in dark mode with a translucent context menu](images/files-dark.webp)](images/files-dark.webp) | [![Files in light mode with a translucent context menu](images/files-light.webp)](images/files-light.webp) |

### Software

| Dark | Light |
| --- | --- |
| [![Software showing Gradia in dark mode](images/software-dark.webp)](images/software-dark.webp) | [![Software showing Gradia in light mode](images/software-light.webp)](images/software-light.webp) |

### Calculator

| Dark | Light |
| --- | --- |
| [![Calculator in dark mode](images/calculator-dark.webp)](images/calculator-dark.webp) | [![Calculator in light mode](images/calculator-light.webp)](images/calculator-light.webp) |

### Appearance

| Dark | Light |
| --- | --- |
| [![Kashira Appearance settings in dark mode](images/appearance-dark.webp)](images/appearance-dark.webp) | [![Kashira Appearance settings in light mode](images/appearance-light.webp)](images/appearance-light.webp) |

## Development

```sh
./scripts/build-zip.sh
bash scripts/test.sh
```

Tests require a graphical GNOME session, GTK4, GJS, Node.js and Blur My Shell. See the [transparency design guide](docs/transparency.md) for implementation details.

## Credits

Kashira builds on ideas and adapted helper code from [Iridescence](https://github.com/pakovm-git/Iridescence) and [Tint my Gnome](https://github.com/pakovm-git/Tint-my-Gnome) by PakoVM, and integrates with [Blur My Shell](https://github.com/aunetx/blur-my-shell) by aunetx. Attribution is also noted in the relevant source files.

Kashira is distributed under **GPL-3.0-only**. See [`LICENSE`](LICENSE).
