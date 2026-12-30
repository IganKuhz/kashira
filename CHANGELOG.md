# Changelog

Version history for the Kashira GNOME Shell extension.

## 1.1.2 - 2026-12-29

### Fixed

- Made Loupe's image canvas follow the Content areas surface and active preset opacity in light and dark mode.
- Kept Loupe's canvas opaque when Content areas is disabled, preserved its opaque contrast matte for images with transparency, and left fullscreen and High Contrast native.
- Added a complementary Loupe 51.2 patch so opaque images let the styled canvas show through; Kashira alone cannot remove Loupe's opaque canvas without rebuilding Loupe.

### Documentation

- Documented Loupe's canvas behavior, its opaque matte for transparent images and the CSS layer contract in the transparency guide.
- Added application and build instructions for the Loupe 51.2 patch and clarified its relationship with Kashira.

### Tests

- Added GTK regression coverage for Loupe's canvas in light and dark mode with Content areas enabled and disabled, fullscreen and High Contrast.

[Release](https://github.com/IganKuhz/kashira/releases/tag/v1.1.2) · [Compare with 1.1.1](https://github.com/IganKuhz/kashira/compare/v1.1.1...v1.1.2)

## 1.1.1 - 2026-12-28

### Fixed

- Enabled transparency and native backdrop blur for Ptyxis popovers, including solid-CSD windows.
- Preserved Ptyxis profile-owned popover background and foreground colors while applying the selected Popovers opacity.
- Kept Ptyxis menus native in fullscreen and High Contrast.

### Documentation

- Simplified the README and presented Kashira as a GNOME Shell extension.
- Documented preset opacity values in the transparency guide.
- Updated the transparency guide for Ptyxis popover behavior.
- Added the version-by-version changelog and latest-changes section in the README.

### Tests

- Added GTK regression coverage for Ptyxis popover colors and opacity in light/dark mode, solid CSD, fullscreen, High Contrast and with Popovers enabled or disabled.

[Release](https://github.com/IganKuhz/kashira/releases/tag/v1.1.1) · [Compare with 1.1.0](https://github.com/IganKuhz/kashira/compare/v1.1.0...v1.1.1)

## 1.1.0

### Added

- Independent transparency controls for windows and integrated navigation, raised bars, popovers, dialogs and content areas.
- A Surfaces preferences page with a Restore defaults action.
- Optional translucent content areas, disabled by default.
- Content opacity values for each preset:
  - Clear: 55% in light mode and 50% in dark mode.
  - Misty: 60% in light mode and 55% in dark mode.
  - Clouded: 65% in light mode and 60% in dark mode.
- A Window blur method selector with BMS as the default and experimental GTK4 native blur.
- Native backdrop blur requests for eligible windows, popovers and dialog sheets.
- Native blur capability detection for GNOME 51+, GTK 4.24+, Wayland and `ext-background-effect-v1`, performed in a separate client process.
- Automatic use of BMS when native blur is unavailable, while retaining the saved GTK4 preference.
- A GTK4-mode BMS fallback list for Packet, Sticky, Disks, Bottles, Boxes, Converter, Extensions, Firefox, Gear Lever and Zen Browser.
- An About preferences page with version, developer, repository, issue-reporting, license and credit links.

### Appearance

- Added semantic card and grouped-list backgrounds at 65% opacity in light mode and 70% in dark mode on supported translucent surfaces.
- Assigned card backgrounds according to their window, content, dialog or popover context.
- Derived dark card colors from the corresponding Adwaita semantic base, mixed with 8% white.
- Retained native card tokens for disabled or opaque surfaces, High Contrast and fullscreen.
- Preserved application-owned card backgrounds, native radii, shadows, hover and selection states.
- Unified Calculator history and input on one display background at 65% light / 70% dark opacity, replacing the previous 10% display treatment.
- Made Calculator's display independent of the Content areas toggle and removed the extra history background layer.
- Applied content opacity through a single backing layer rather than stacking backgrounds on child views.
- Aligned Nautilus file areas and headers with the content surface setting.
- Refined the Nautilus file chooser backing for its file area, empty/loading/error states and associated bars.
- Allowed native blur on the main Ptyxis window while retaining profile-owned window colors and opacity; Ptyxis menus remained native in this release.

### Blur integration and preferences

- Restricted BMS to the fallback application list with Frosted Glass in GTK4 mode.
- Restored the previous BMS whitelist when returning to BMS mode or disabling Kashira, unless the user changed it.
- Continued to leave the user's BMS blacklist untouched.
- Ordered method transitions so BMS is narrowed before enabling native blur and native blur is removed before expanding BMS.
- Added rollback of the selected blur method, BMS configuration and generated theme when a method change fails.
- Strengthened validation and restoration of saved BMS application settings, including invalid state and locked settings.
- Reworked Window blur status, method descriptions and preset visibility; the preset selector is shown for enabled BMS in BMS mode.
- Added error handling and rollback for appearance and surface setting changes.
- Respected locked surface settings and synchronized the controls with settings changes.
- Corrected extension-enabled detection to account for GNOME Shell's global user-extension switch and disabled-extension list.
- Centralized shared settings identifiers, blur method identifiers and configuration paths.

### Documentation and screenshots

- Added a transparency design guide covering Adwaita's visual hierarchy, opacity layering, semantic surfaces, exclusions and CSS maintenance.
- Documented GTK 4.20+ as the stylesheet requirement and GTK 4.24+ plus compositor support for native blur.
- Clarified that Flatpak applications use their runtime's GTK version and require Theme access.
- Clarified that Kashira does not force applications into dark mode and does not support GTK3.
- Replaced the previous PNG gallery with eight WebP screenshots: Files, Software, Calculator and Appearance in light and dark mode.
- Documented the local regression-test workflow.

### Tests and packaging

- Added an isolated test runner using temporary configuration and in-memory GSettings.
- Added eight test suites covering appearance settings, blur method transitions, BMS state, Calculator, semantic cards, surface controls, GTK surface rendering and Window blur preferences.
- Verified 128 GTK surface combinations and eight native-blur CSS combinations.
- Removed README documentation from the installation ZIP; the package contains only extension code, themes, schema XML, metadata and license.
- Updated the extension version from 1.0.0 to 1.1.0.

[Release](https://github.com/IganKuhz/kashira/releases/tag/v1.1.0) · [Compare with 1.0.0](https://github.com/IganKuhz/kashira/compare/v1.0.0...v1.1.0)

## 1.0.0

Initial release.

### Appearance

- Introduced frosted-glass styling for GTK4 and libadwaita applications on GNOME Shell 49, 50 and 51.
- Added Clear, Misty and Clouded transparency presets, with Misty selected by default.
- Provided separate light/dark opacity values for window surfaces and raised bars.
- Styled navigation, bars, contextual menus, popovers and eligible dialog surfaces.
- Added application-specific styling for Nautilus and its file chooser, Calculator, Text Editor and Sticky.
- Preserved opaque content surfaces and native exceptions for High Contrast, fullscreen and application-owned palettes.
- Added optional tinting with GNOME's accent color, disabled by default and under High Contrast.
- Kept GNOME Shell's panel, overview, dash, lock screen and theme outside the extension's styling scope.

### Blur My Shell integration

- Automatically configured Blur My Shell application blur while Kashira was enabled.
- Added the Frosted Glass preset: Dual Kawase blur with radius 30 and brightness 1.0.
- Added the Glacial Veil preset: Dual Kawase blur with radius 4 and brightness 1.0, followed by Liquid Glass luminosity, refraction and noise effects.
- Managed application and menu blur, overview blur, opacity, dynamic opacity, fullscreen behavior, enable-all, pipeline mode and pipeline selection.
- Recorded previous managed settings and restored only values still matching Kashira's changes when disabled.
- Left application whitelist and blacklist settings under user control.
- Displayed installation or enablement guidance when Blur My Shell was unavailable.

### Flatpak and theme management

- Added optional Theme access for Flatpak applications, disabled by default.
- Granted read-only access to `xdg-config/gtk-4.0` and `xdg-config/kashira`.
- Recorded permissions added by Kashira and removed only those grants when Theme access was disabled.
- Generated the managed stylesheet at `~/.config/kashira/gtk.css` and maintained its import from the GTK4 user stylesheet.
- Added a GTK refresh helper that briefly toggles High Contrast and restores the previous setting.
- Included local settings and file-management helpers without telemetry or network requests.

### Documentation and distribution

- Added the README with features, screenshots, installation instructions and credits.
- Added a ZIP build script with JavaScript syntax validation and strict schema compilation.
- Distributed theme stylesheets, extension code, metadata and schema XML under GPL-3.0-only.

[Tag](https://github.com/IganKuhz/kashira/tree/v1.0.0) · [Initial commit](https://github.com/IganKuhz/kashira/commit/443e832b934af3944ea9cb7e39a2874cab68bfde)
