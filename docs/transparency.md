# Adwaita first, glass second

Kashira changes the material of selected surfaces. Adwaita still defines the interface: its layout, spacing, typography, controls, states, and semantic colors.

## Principles

- **Keep the visual hierarchy.** Transparency can connect a window to the desktop. It should still be easy to distinguish a sidebar from a reading pane, a popover from its parent, and a card from its list.
- **Keep the content intact.** Change surface backgrounds, never the opacity of a whole widget. Text, icons, controls, images, and document pages keep their native rendering. A translucent surface around a PDF or photo does not make the page or image translucent.
- **Give each surface one background.** A header that belongs to a content pane shares that pane's background. An independently raised bar can keep its own. A grid or list on the same reading surface should not paint a second coat of the same translucent color.
- **Use opacity to support the task.** Clear, Misty, and Clouded go from least to most opaque. A reading surface stays more opaque than the surrounding window or navigation, even when the user enables translucent content. Preserve the light and dark palettes and tune opacity separately where necessary.
- **Prefer the native surface when in doubt.** Respect High Contrast, fullscreen, and app-owned surfaces where the background cannot be isolated reliably. Turning a surface option off should restore the opaque or native surface without changing the selected preset. App-specific rules should preserve the app's layout and visual hierarchy.

## Content and navigation

**Surfaces → Content areas** is off by default. When enabled, a supported content pane paints just one translucent layer over the window; its internal file or list views let that layer show through. A sidebar can continue to show the window background. This makes the content distinct without relying on duplicate layers.
Loupe's image canvas follows the same content surface: opaque images let the content background show around and behind them, while images with transparency keep Loupe's opaque contrast matte. Fullscreen and High Contrast keep the native canvas. Loupe itself paints an opaque canvas behind images, so Kashira alone cannot remove that background without the complementary [Loupe 51.2 patch](../patches/README.md); applying it is optional and requires rebuilding Loupe.

## Cards and grouped lists

Adwaita builds cards, boxed preference lists and content lists from the semantic `--card-bg-color` token. On supported translucent surfaces, Kashira gives these backgrounds 65% opacity in light mode and 70% in dark mode. The dark color is first composed from Adwaita's 8% white over the opaque semantic base (`window`, `view` or `popover`), then made translucent. Directly over a Misty window, the combined opacity is 93% light and 96.4% dark; additional underlying layers increase it. Radii, shadows, hover, selection and app-owned card backgrounds stay native. High Contrast, fullscreen and disabled surface options keep the native token.

## Reading preset values

| Preset | Light: surfaces / raised bars / content | Dark: surfaces / raised bars / content |
| --- | --- | --- |
| Clear | 75% / 80% / 55% | 84% / 88% / 50% |
| Misty (default) | 80% / 85% / 60% | 88% / 91% / 55% |
| Clouded | 85% / 90% / 65% | 92% / 94% / 60% |

These values are opacity per background layer, not the final opacity on screen. Content values apply only when Content areas is enabled. For two layers, combined opacity is `1 − (1 − base opacity) × (1 − top opacity)`.

For example, an 80% opaque window and a single 60% content layer yield 92% combined opacity where they overlap. A sidebar showing only the window stays at 80%. A raised bar is also more opaque where it overlaps the window. The actual colors and perceived contrast depend on the surface colors and the backdrop.

Calculator is exempt from **Content areas**: its history and input share one display-card background at 65% opacity in light mode and 70% in dark mode. The native history fill is cleared to avoid stacking two backgrounds; its divider and the input and button styles remain native. This layer still combines with the window background, so the effective opacity is higher (93% light and 96.4% dark with Misty). Toggling Content areas does not change Calculator. Fullscreen and High Contrast keep the native card and history. OSD (70%) does not change between presets.

Before making a surface customizable, check that it separates a meaningful region, has an identifiable background, and can reveal the desktop without making its content harder to read. Tint and blur are separate choices; neither should determine which surfaces qualify.

## CSS maintenance contract

The current stylesheet requires GTK 4.20 or later in each application: custom properties need GTK 4.16, while color-scheme and contrast media queries need GTK 4.20. A supported GNOME Shell version does not guarantee that every application meets this requirement, especially with Flatpak runtimes. Native backdrop blur additionally requires GTK 4.24 and the compositor support described below. See the [requirements](../README.md#requirements) for installation and appearance settings.

`themes/gtk4.css` controls opacity and backgrounds; `themes/native-blur.css` requests native backdrop blur. Keep their window, dialog, popover, fullscreen and High Contrast exclusions aligned when changing a surface. Exceptions must be deliberate: Ptyxis keeps its profile-owned window colors and opacity, but its main window may request blur when the profile itself is transparent. Its popovers use the Popovers opacity and native blur settings while retaining the profile's `--popover-bg-color` and foreground colors, including in solid-CSD windows. Fullscreen and High Contrast retain native menus.

Give a supported content pane one background layer. In the Nautilus file chooser, the right-hand header, file slot and footer use `--ag-content-bg-color` together; the sidebar does not. For Loupe, give `imageview` the same content background once and keep `content-pane` transparent to avoid stacking layers; the canvas itself must not paint an opaque matte behind opaque images. Do not clear a document, image, terminal or file-view child merely to force blur through an opaque content surface. Check light, dark, High Contrast, fullscreen and backdrop states after changing app-specific selectors.

## Blur methods

**BMS** is the default and supports GNOME 49, 50 and 51+. **GTK4** is experimental and requires GNOME Shell 51 or later and a Wayland session advertising `ext-background-effect-v1`. If that capability is unavailable, Kashira uses BMS and keeps the saved GTK4 preference.

BMS uses Blur My Shell for all eligible applications and exposes the Blur preset. GTK4 requests native blur through GTK CSS for eligible translucent windows, popovers, and dialogs, and uses BMS with Frosted Glass for the agreed 10-app whitelist. Kashira writes that whitelist on entering GTK4 and restores the previous list on returning to BMS or disabling Kashira, unless the user has changed it. It never changes the blacklist. A whitelisted app with native support may receive both effects. Switching methods does not require a session restart after the extension has been loaded; GTK apps may need to be reopened.
