import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk';
import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';
import {BMS_PRESETS, DEFAULT_BMS_PRESET, getBmsPreset, getCurrentBmsPreset, setBmsAppsPreset} from './bms.js';
import {shellSettings, isExtensionEnabled, blurMyShellState, queryBlurMyShellState, watchBlurMyShellState} from './shell.js';
import {setFlatpakAccess} from './flatpak.js';
import {ownSettings as ownSettingsFrom} from './schema.js';
import {readText, writeText} from './files.js';
import {marker, setGtkImport} from './gtk-import.js';
import {GtkRefresh} from './gtk-refresh.js';
import {TRANSPARENCY_PRESETS, DEFAULT_TRANSPARENCY_PRESET, buildThemeCss, getTransparencyPreset} from './appearance.js';

const SCHEMA_ID = 'org.gnome.shell.extensions.kashira';
const BLUR_MY_SHELL_URL = 'https://extensions.gnome.org/extension/3193/blur-my-shell/';
function extensionDir() {
    return Gio.File.new_for_uri(import.meta.url).get_parent();
}

export default class ThemeExtensionPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        window.search_enabled = false;
        const settings = ownSettingsFrom(extensionDir(), SCHEMA_ID, () => this.getSettings());
        this._addAppearancePage(window, settings);
    }

    _addAppearancePage(window, settings) {
        const refreshes = new Set();
        const pulse = () => {
            const refresh = new GtkRefresh();
            refreshes.add(refresh);
            const done = () => refreshes.delete(refresh);
            refresh.run().then(done, error => {
                done();
                if (error.message !== 'GTK refresh cancelled')
                    window.add_toast(new Adw.Toast({title: `Kashira: ${error.message}`}));
            });
        };
        window.connect('close-request', () => {
            for (const refresh of refreshes) refresh.destroy();
            refreshes.clear();
            return false;
        });
        const page = new Adw.PreferencesPage({
            title: 'Appearance',
            icon_name: 'preferences-desktop-appearance-symbolic',
        });

        const appearanceGroup = new Adw.PreferencesGroup({
            title: 'Transparency &amp; Tint',
            description: 'Controls transparency and accent tint for GTK4 and libadwaita applications.',
        });
        const currentTransparency = getTransparencyPreset(settings.get_string('transparency-preset')).id;
        const currentIndex = TRANSPARENCY_PRESETS.findIndex(preset => preset.id === currentTransparency);
        const defaultIndex = Math.max(0, TRANSPARENCY_PRESETS.findIndex(
            preset => preset.id === DEFAULT_TRANSPARENCY_PRESET));
        const transparencyRow = new Adw.ComboRow({
            title: 'Transparency preset',
            model: Gtk.StringList.new(TRANSPARENCY_PRESETS.map(preset => preset.label)),
            selected: currentIndex >= 0 ? currentIndex : defaultIndex,
        });
        let transparencyGuarded = false;
        transparencyRow.connect('notify::selected', () => {
            if (transparencyGuarded) return;
            const preset = TRANSPARENCY_PRESETS[transparencyRow.selected];
            if (!preset) return;
            const previous = settings.get_string('transparency-preset');
            if (preset.id === previous) return;
            transparencyGuarded = true;
            try {
                settings.set_string('transparency-preset', preset.id);
                settings.apply();
                const applied = this._applyTheme(settings);
                if (applied) pulse();
                window.add_toast(new Adw.Toast({title: `Transparency preset: ${preset.label}`}));
            } catch (error) {
                try {
                    settings.set_string('transparency-preset', previous);
                    settings.apply();
                } catch (_) {
                    // Keep the original error as the visible failure.
                }
                const previousIndex = TRANSPARENCY_PRESETS.findIndex(item => item.id === previous);
                transparencyRow.selected = previousIndex >= 0 ? previousIndex : defaultIndex;
                window.add_toast(new Adw.Toast({title: `Kashira: ${error.message}`}));
            } finally {
                transparencyGuarded = false;
            }
        });
        appearanceGroup.add(transparencyRow);

        const toggle = new Adw.SwitchRow({
            title: 'Accent color',
            subtitle: 'Uses the accent color from GNOME Settings → Appearance.',
            active: settings.get_boolean('accent-tint'),
        });
        let accentGuarded = false;
        toggle.connect('notify::active', () => {
            if (accentGuarded) return;
            const enabled = toggle.active;
            accentGuarded = true;
            try {
                settings.set_boolean('accent-tint', enabled);
                settings.apply();
                const applied = this._applyTheme(settings);
                if (applied) pulse();
                window.add_toast(new Adw.Toast({title: enabled
                    ? 'Accent color applied'
                    : 'Accent color disabled'}));
            } catch (error) {
                toggle.active = !enabled;
                window.add_toast(new Adw.Toast({title: `Kashira: ${error.message}`}));
            } finally {
                accentGuarded = false;
            }
        });
        appearanceGroup.add(toggle);
        page.add(appearanceGroup);

        this._addWindowBlurGroup(page, window, settings);
        this._addFlatpakGroup(page, window);
        window.add(page);
    }

    // Apply the accent tint and transparency preset to the managed stylesheet
    // directly from the preferences process, so changes take effect without
    // reloading Shell. When the extension is disabled its stylesheet is
    // neutralized; just save the preference for the next enable.
    _applyTheme(settings) {
        const extDir = extensionDir();
        const style = Gio.File.new_for_path(GLib.build_filenamev(
            [GLib.get_user_config_dir(), 'kashira', 'gtk.css']));
        const current = readText(style);
        if (!current.text || current.text === marker)
            return false;
        const css = buildThemeCss(extDir, {
            accentTint: settings.get_boolean('accent-tint'),
            transparencyPreset: settings.get_string('transparency-preset'),
        });
        if (current.text !== marker + css)
            writeText(style, marker + css, current.etag);
        const entry = Gio.File.new_for_path(GLib.build_filenamev(
            [GLib.get_user_config_dir(), 'gtk-4.0', 'gtk.css']));
        setGtkImport(entry, style, true, readText(entry));
        return true;
    }

    _addWindowBlurGroup(page, window, settings) {
        const group = new Adw.PreferencesGroup({
            title: 'Blur Effects',
            description: 'Blur My Shell provides blur for application windows and menus. Manage excluded apps in Blur My Shell settings.',
        });
        let renderedState = null;
        const rows = [];

        const addRow = row => {
            rows.push(row);
            group.add(row);
        };

        const render = state => {
            if (state === renderedState)
                return;
            renderedState = state;
            for (const row of rows)
                group.remove(row);
            rows.length = 0;

            if (state === 'enabled') {
                const status = new Adw.ActionRow({
                    title: 'Blur My Shell enabled',
                    subtitle: 'Application blur is available',
                });
                status.add_suffix(new Gtk.Image({
                    icon_name: 'object-select-symbolic',
                    css_classes: ['success'],
                    valign: Gtk.Align.CENTER,
                }));
                addRow(status);

                const integrationActive = isExtensionEnabled();
                const storedPreset = getBmsPreset(
                    settings.get_string('bms-blur-preset')).id;
                const current = integrationActive
                    ? getCurrentBmsPreset()
                    : {presetId: storedPreset};
                const labels = BMS_PRESETS.map(preset => preset.label);
                const initialPresetId = current.presetId ?? storedPreset;
                let originalIndex = BMS_PRESETS.findIndex(
                    preset => preset.id === initialPresetId);
                if (integrationActive && current.presetId === null) {
                    labels.push('Custom (Blur My Shell)');
                    originalIndex = labels.length - 1;
                }
                if (originalIndex < 0) {
                    originalIndex = Math.max(0, BMS_PRESETS.findIndex(
                        preset => preset.id === DEFAULT_BMS_PRESET));
                }
                const presetRow = new Adw.ComboRow({
                    title: 'Blur preset',
                    model: Gtk.StringList.new(labels),
                    selected: originalIndex,
                });
                let presetGuarded = false;
                presetRow.connect('notify::selected', () => {
                    if (presetGuarded) return;
                    const chosen = BMS_PRESETS[presetRow.selected];
                    if (!chosen) return;
                    const previousStored = settings.get_string('bms-blur-preset');
                    const activeNow = isExtensionEnabled();
                    presetGuarded = true;
                    try {
                        settings.set_string('bms-blur-preset', chosen.id);
                        settings.apply();
                        if (activeNow)
                            setBmsAppsPreset(settings, chosen.id);
                        if (labels.length > BMS_PRESETS.length) {
                            presetRow.model = Gtk.StringList.new(
                                BMS_PRESETS.map(preset => preset.label));
                            presetRow.selected = BMS_PRESETS.findIndex(
                                preset => preset.id === chosen.id);
                        }
                        window.add_toast(new Adw.Toast({title: `Blur preset: ${chosen.label}`}));
                    } catch (error) {
                        try {
                            settings.set_string('bms-blur-preset', previousStored);
                            settings.apply();
                        } catch (_) {
                            // Keep the original error as the visible failure.
                        }
                        presetRow.selected = originalIndex;
                        window.add_toast(new Adw.Toast({title: `Kashira: ${error.message}`}));
                    } finally {
                        presetGuarded = false;
                    }
                });
                addRow(presetRow);
            } else if (state === 'disabled') {
                const status = new Adw.ActionRow({
                    title: 'Blur My Shell disabled',
                    subtitle: 'Enable it in GNOME Extensions to use window blur.',
                });
                status.add_suffix(new Gtk.Image({
                    icon_name: 'dialog-warning-symbolic',
                    css_classes: ['warning'],
                    valign: Gtk.Align.CENTER,
                }));
                addRow(status);
            } else {
                const getRow = new Adw.ActionRow({
                    title: 'Get Blur My Shell',
                    subtitle: 'Install it to enable window blur',
                    activatable: true,
                });
                getRow.add_suffix(new Gtk.Image({
                    icon_name: 'go-next-symbolic',
                    valign: Gtk.Align.CENTER,
                }));
                getRow.connect('activated', () =>
                    Gtk.show_uri(null, BLUR_MY_SHELL_URL, Gdk.CURRENT_TIME));
                addRow(getRow);
            }
        };

        render(blurMyShellState());
        queryBlurMyShellState(state => render(state));
        const shell = shellSettings();
        const settingsHandlers = shell ? [
            shell.connect('changed::enabled-extensions', () => render(blurMyShellState())),
            shell.connect('changed::disabled-extensions', () => render(blurMyShellState())),
            shell.connect('changed::disable-user-extensions', () => render(blurMyShellState())),
        ] : [];
        const subscription = watchBlurMyShellState(state => render(state));
        window.connect('close-request', () => {
            Gio.DBus.session.signal_unsubscribe(subscription);
            if (shell) {
                for (const id of settingsHandlers)
                    shell.disconnect(id);
            }
            return false;
        });
        page.add(group);
    }

    _addFlatpakGroup(page, window) {
        const group = new Adw.PreferencesGroup({
            title: 'Flatpak integration',
            description: 'Allow Flatpak apps to read the theme. Reopen them after changing access.',
        });
        const file = Gio.File.new_for_path(GLib.build_filenamev(
            [GLib.get_user_data_dir(), 'flatpak', 'overrides', 'global']));
        const state = Gio.File.new_for_path(GLib.build_filenamev(
            [GLib.get_user_config_dir(), 'kashira', 'flatpak-state.json']));
        const available = GLib.find_program_in_path('flatpak') !== null;
        const toggle = new Adw.SwitchRow({
            title: 'Theme access',
            subtitle: 'Turning this off removes only Kashira permissions.',
            active: Boolean(readText(state).text),
            sensitive: available,
        });
        if (!available) toggle.subtitle = 'Flatpak is not installed.';
        let guarded = false;
        toggle.connect('notify::active', () => {
            if (guarded) return;
            guarded = true;
            const enabled = toggle.active;
            try {
                setFlatpakAccess(file, state, enabled);
                window.add_toast(new Adw.Toast({title: enabled
                    ? 'Flatpak access applied'
                    : 'Kashira permissions removed'}));
            } catch (error) {
                toggle.active = !enabled;
                const dialog = new Adw.AlertDialog({
                    heading: 'Could not update Flatpak access',
                    body: error.message,
                });
                dialog.add_response('close', 'Close');
                dialog.present(window);
            } finally {
                guarded = false;
            }
        });
        group.add(toggle);
        page.add(group);
    }
}
