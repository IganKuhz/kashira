# Loupe 51.2 content-surface patch

Loupe paints an opaque background behind every image inside its `imageview`
canvas. Stylesheet changes alone cannot remove that paint, so Kashira by itself
does not make Loupe's opaque image background translucent.

`loupe-51.2-content-surface.patch` makes Loupe paint that canvas background only
when an image needs an opaque matte: images with transparency and images with a
forced background keep it. Opaque images then let Kashira's `imageview` content
surface show through.

## Apply and build

Use a Loupe 51.2 source tree and apply the patch from the repository root:

```sh
git apply /path/to/kashira/patches/loupe-51.2-content-surface.patch
```

Build and install Loupe with your distribution or Meson workflow, then restart
Loupe. For example, with the build dependencies already installed:

```sh
meson setup _build
meson compile -C _build
meson install -C _build
```

Installing to `/usr/local` may require administrator rights. When replacing a
distribution package, make sure the patched `loupe` binary is the one launched
by `org.gnome.Loupe.desktop`.

The patch also adds neutral fallback colors in Loupe's own stylesheet
(`#fafafb` in light mode and `#222226` in dark mode). Kashira overrides
`imageview` with the selected Content areas surface under normal contrast and
leaves fullscreen and High Contrast native.
