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
import {TRANSPARENCY_PRESETS, DEFAULT_TRANSPARENCY_PRESET, buildThemeCss, getTransparencyPreset, readThemeOptions} from './appearance.js';
import {effectiveBlurMethod, probeNativeBlur, queryShellVersion} from './blur-method.js';
import {BLUR_METHOD, SCHEMA_ID, gtkThemeFile, gtkImportFile, flatpakStateFile} from './config.js';
import {blurMethodChoices, blurPresetVisible, switchBlurMethod} from './blur-controller.js';
const BLUR_MY_SHELL_URL = 'https://extensions.gnome.org/extension/3193/blur-my-shell/';
const SURFACES = [
    ['translucent-window', 'Window and navigation', 'Windows, sidebars and integrated headers share one background'],
    ['translucent-raised-bars', 'Raised bars', 'Top and bottom bars keep their own background'],
    ['translucent-popovers', 'Menus and popovers', 'Menus and popovers using the theme background'],
    ['translucent-dialogs', 'Dialogs and sheets', 'Supported dialogs and sheets; alerts stay native'],
    ['translucent-content', 'Content areas', 'Supported panes gain a translucent background; content stays opaque'],
];
const BLUR_METHOD_LABELS = {
    bms: 'BMS',
    gtk: 'GTK4',
};
const BLUR_METHOD_DESCRIPTIONS = {
    checking: 'Checking GTK4 blur support…',
    bms: 'Blurs eligible apps with Blur My Shell on GNOME 49, 50 and 51+',
    gtk: 'Experimental GTK4 blur needs GNOME 51+ on Wayland; other apps use BMS',
    unavailable: 'GTK4 blur unavailable: requires GNOME 51+ on Wayland',
};
const BMS_STATUS = {
    enabled: ['Blur My Shell enabled', 'Window blur is available',
        'object-select-symbolic', ['success']],
    disabled: ['Blur My Shell disabled', 'Enable it in GNOME Extensions to use BMS blur',
        'dialog-warning-symbolic', ['warning']],
    missing: ['Get Blur My Shell', 'Install it to use BMS blur',
        'go-next-symbolic', []],
};

function createResetControl(tooltip, onClick) {
    const button = new Gtk.Button({
        icon_name: 'edit-undo-symbolic',
        tooltip_text: tooltip,
        valign: Gtk.Align.CENTER,
        css_classes: ['flat'],
    });
    button.update_property([Gtk.AccessibleProperty.LABEL], [tooltip]);
    button.connect('clicked', onClick);
    const separator = new Gtk.Separator({
        orientation: Gtk.Orientation.VERTICAL,
        margin_top: 9,
        margin_bottom: 9,
        margin_start: 6,
    });
    return {separator, button};
}

function extensionDir() {
    return Gio.File.new_for_uri(import.meta.url).get_parent();
}

function applyThemeSettings(settings, keys, update, applyTheme, pulse) {
    const previous = keys.map(key => [key, settings.get_user_value(key)]);
    try {
        update();
        settings.apply();
        if (applyTheme()) pulse();
    } catch (error) {
        for (const [key, value] of previous) {
            if (value === null)
                settings.reset(key);
            else
                settings.set_value(key, value);
        }
        settings.apply();
        throw error;
    }
}

export default class ThemeExtensionPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        window.search_enabled = false;
        const settings = ownSettingsFrom(extensionDir(), SCHEMA_ID, () => this.getSettings());
        const pulse = this._addAppearancePage(window, settings);
        this._addSurfacesPage(window, settings, pulse);
        this._addAboutPage(window);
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
            title: 'Transparency and tint',
            description: 'Affects GTK4 and libadwaita apps, not GNOME Shell',
        });
        const currentTransparency = getTransparencyPreset(settings.get_string('transparency-preset')).id;
        const currentIndex = TRANSPARENCY_PRESETS.findIndex(preset => preset.id === currentTransparency);
        const defaultIndex = TRANSPARENCY_PRESETS.findIndex(
            preset => preset.id === DEFAULT_TRANSPARENCY_PRESET);
        const transparencyRow = new Adw.ComboRow({
            title: 'Transparency preset',
            subtitle: 'Clear is most transparent; Clouded is least',
            model: Gtk.StringList.new(TRANSPARENCY_PRESETS.map(preset => preset.label)),
            selected: currentIndex >= 0 ? currentIndex : defaultIndex,
        });
        const restore = createResetControl('Restore default transparency preset', () => {
            transparencyRow.selected = defaultIndex;
        });
        const restorePreset = restore.button;
        restorePreset.sensitive = transparencyRow.selected !== defaultIndex;
        transparencyRow.add_suffix(restore.separator);
        transparencyRow.add_suffix(restore.button);
        let transparencyGuarded = false;
        transparencyRow.connect('notify::selected', () => {
            if (transparencyGuarded) return;
            const preset = TRANSPARENCY_PRESETS[transparencyRow.selected];
            if (!preset) return;
            if (preset.id === settings.get_string('transparency-preset')) return;
            transparencyGuarded = true;
            try {
                applyThemeSettings(settings, ['transparency-preset'], () => {
                    if (!settings.set_string('transparency-preset', preset.id))
                        throw new Error('The transparency preset could not be saved.');
                }, () => this._applyTheme(settings), pulse);
            } catch (error) {
                const previousIndex = TRANSPARENCY_PRESETS.findIndex(item =>
                    item.id === settings.get_string('transparency-preset'));
                transparencyRow.selected = previousIndex >= 0 ? previousIndex : defaultIndex;
                window.add_toast(new Adw.Toast({title: `Kashira: ${error.message}`}));
            } finally {
                restorePreset.sensitive = transparencyRow.selected !== defaultIndex;
                transparencyGuarded = false;
            }
        });
        appearanceGroup.add(transparencyRow);

        const toggle = new Adw.SwitchRow({
            title: 'Accent color',
            subtitle: 'Uses GNOME’s accent color to tint surfaces',
            active: settings.get_boolean('accent-tint'),
        });
        let accentGuarded = false;
        toggle.connect('notify::active', () => {
            if (accentGuarded) return;
            const enabled = toggle.active;
            accentGuarded = true;
            try {
                applyThemeSettings(settings, ['accent-tint'], () => {
                    if (!settings.set_boolean('accent-tint', enabled))
                        throw new Error('The accent color setting could not be saved.');
                }, () => this._applyTheme(settings), pulse);
                window.add_toast(new Adw.Toast({title: enabled
                    ? 'Accent color enabled'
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

        this._addWindowBlurGroup(page, window, settings, pulse);
        this._addFlatpakGroup(page, window);
        window.add(page);
        return pulse;
    }

    _addSurfacesPage(window, settings, pulse) {
        const page = new Adw.PreferencesPage({
            title: 'Surfaces',
            icon_name: 'view-grid-symbolic',
        });
        const group = new Adw.PreferencesGroup({
            title: 'Where transparency applies',
            description: 'Choose where transparency applies; High Contrast and fullscreen stay native',
        });
        const restore = new Adw.ButtonRow({title: 'Restore defaults'});
        const rows = [];
        let updating = false;
        const changedSurfaceKeys = () => SURFACES.map(([key]) => key).filter(key =>
            settings.is_writable(key) &&
            settings.get_boolean(key) !== settings.get_default_value(key).get_boolean());
        const sync = () => {
            for (const [key, row] of rows) {
                row.active = settings.get_boolean(key);
                row.sensitive = settings.is_writable(key);
            }
            restore.sensitive = changedSurfaceKeys().length > 0;
        };
        const apply = (keys, update) => {
            updating = true;
            try {
                applyThemeSettings(settings, keys, () => {
                    for (const key of keys)
                        update(key);
                }, () => this._applyTheme(settings), pulse);
            } catch (error) {
                window.add_toast(new Adw.Toast({title: `Kashira: ${error.message}`}));
            } finally {
                sync();
                updating = false;
            }
        };
        const connectRow = (key, row) => {
            rows.push([key, row]);
            row.connect('notify::active', () => {
                const enabled = row.active;
                if (updating || enabled === settings.get_boolean(key))
                    return;
                apply([key], () => {
                    if (!settings.set_boolean(key, enabled))
                        throw new Error('The surface setting could not be saved.');
                });
            });
        };
        for (const [key, title, subtitle] of SURFACES) {
            const row = new Adw.SwitchRow({title, subtitle});
            connectRow(key, row);
            group.add(row);
        }
        restore.connect('activated', () => {
            const keys = changedSurfaceKeys();
            if (keys.length > 0)
                apply(keys, key => settings.reset(key));
        });
        group.add(restore);
        page.add(group);
        window.add(page);
        const signalIds = ['changed', 'writable-changed'].map(signal => settings.connect(signal, () => {
            if (!updating)
                sync();
        }));
        window.connect('close-request', () => {
            for (const id of signalIds)
                settings.disconnect(id);
            return false;
        });
        sync();
    }

    _addAboutPage(window) {
        let metadata = {};
        try {
            metadata = JSON.parse(readText(extensionDir().get_child('metadata.json')).text);
        } catch (_) {
            // Use the defaults below if metadata cannot be read.
        }
        const name = metadata.name || 'Kashira';
        const repository = metadata.url || 'https://github.com/IganKuhz/kashira';
        const page = new Adw.PreferencesPage({
            title: 'About',
            icon_name: 'help-about-symbolic',
        });

        const aboutGroup = new Adw.PreferencesGroup({
            title: name,
            description: metadata.description || '',
        });
        if (metadata['version-name']) {
            aboutGroup.add(new Adw.ActionRow({
                title: 'Version',
                subtitle: metadata['version-name'],
            }));
        }
        aboutGroup.add(new Adw.ActionRow({
            title: 'Developer',
            subtitle: 'Miguel Cruz (IganKuhz)',
        }));
        page.add(aboutGroup);

        const addLinkRow = (group, title, subtitle, uri) => {
            const row = new Adw.ActionRow({title, subtitle, activatable: true});
            row.add_suffix(new Gtk.Image({
                icon_name: 'go-next-symbolic',
                valign: Gtk.Align.CENTER,
            }));
            row.connect('activated', () => Gtk.show_uri(null, uri, Gdk.CURRENT_TIME));
            group.add(row);
        };

        const linksGroup = new Adw.PreferencesGroup({title: 'Links'});
        addLinkRow(linksGroup, 'Repository', repository, repository);
        addLinkRow(linksGroup, 'Report an issue', `${repository}/issues`, `${repository}/issues`);
        addLinkRow(linksGroup, 'License', 'GPL-3.0-only', `${repository}/blob/main/LICENSE`);
        page.add(linksGroup);

        const creditsGroup = new Adw.PreferencesGroup({
            title: 'Credits',
            description: 'Kashira builds on these projects:',
        });
        addLinkRow(creditsGroup, 'Iridescence',
            'PakoVM — file I/O, GTK import and refresh helpers, Flatpak access pattern',
            'https://github.com/pakovm-git/Iridescence');
        addLinkRow(creditsGroup, 'Tint my Gnome',
            'PakoVM — accent tint reference',
            'https://github.com/pakovm-git/Tint-my-Gnome');
        addLinkRow(creditsGroup, 'Blur My Shell',
            'aunetx — window blur and compositor pipelines',
            'https://github.com/aunetx/blur-my-shell');
        page.add(creditsGroup);

        window.add(page);
    }

    // Apply the accent tint and transparency preset to the managed stylesheet
    // directly from the preferences process, so changes take effect without
    // reloading Shell. When the extension is disabled its stylesheet is
    // neutralized; just save the preference for the next enable.
    _applyTheme(settings, method = effectiveBlurMethod(settings, this._nativeBlurAvailable)) {
        const extDir = extensionDir();
        const style = gtkThemeFile();
        const current = readText(style);
        if (!current.text || current.text === marker)
            return false;
        if (!current.text.startsWith(marker))
            throw new Error('Reserved stylesheet belongs to another owner.');
        if (this._nativeBlurAvailable == null && settings.get_string('blur-method') === BLUR_METHOD.GTK4)
            throw new Error('Checking Wayland background blur support. Try again shortly.');
        const css = buildThemeCss(extDir, {
            ...readThemeOptions(settings),
            nativeBlur: method === BLUR_METHOD.GTK4,
        });
        const entry = gtkImportFile();
        setGtkImport(entry, style, true, readText(entry));
        if (current.text !== marker + css)
            writeText(style, marker + css, current.etag);
        return true;
    }

    _addWindowBlurGroup(page, window, settings, pulse) {
        const group = new Adw.PreferencesGroup({
            title: 'Window blur',
            description: 'Choose how window backgrounds are blurred',
        });
        this._nativeBlurAvailable = null;
        const check = new Gio.Cancellable();
        let currentState = blurMyShellState();
        let methodGuarded = false;
        let presetGuarded = false;
        let renderedMethodChoices = BLUR_METHOD.BMS;
        let renderedPresetLabels = BMS_PRESETS.map(preset => preset.label).join('\0');

        const statusIcon = new Gtk.Image({valign: Gtk.Align.CENTER});
        const statusRow = new Adw.ActionRow();
        statusRow.add_suffix(statusIcon);
        group.add(statusRow);

        const methodResetControl = createResetControl('Restore default blur method', () => selectMethod(BLUR_METHOD.BMS));
        const methodReset = methodResetControl.button;
        const methodRow = new Adw.ComboRow({
            title: 'Blur method',
            subtitle: BLUR_METHOD_DESCRIPTIONS.checking,
            model: Gtk.StringList.new([BLUR_METHOD_LABELS.bms]),
            selected: 0,
        });
        methodRow.add_suffix(methodResetControl.separator);
        methodRow.add_suffix(methodResetControl.button);
        group.add(methodRow);

        const presetResetControl = createResetControl('Restore default blur preset', () => applyPreset(DEFAULT_BMS_PRESET));
        const presetReset = presetResetControl.button;
        const presetRow = new Adw.ComboRow({
            title: 'Blur preset',
            subtitle: 'Choose how BMS blurs eligible windows',
            model: Gtk.StringList.new(BMS_PRESETS.map(preset => preset.label)),
            selected: 0,
        });
        presetRow.add_suffix(presetResetControl.separator);
        presetRow.add_suffix(presetResetControl.button);
        group.add(presetRow);

        const renderStatus = state => {
            currentState = state;
            const config = BMS_STATUS[state];
            statusRow.title = config[0];
            statusRow.subtitle = config[1];
            statusRow.activatable = state === 'missing';
            statusIcon.set_from_icon_name(config[2]);
            statusIcon.set_css_classes(config[3]);
        };
        statusRow.connect('activated', () => {
            if (currentState === 'missing')
                Gtk.show_uri(null, BLUR_MY_SHELL_URL, Gdk.CURRENT_TIME);
        });

        const applyPreset = presetId => {
            const chosen = getBmsPreset(presetId);
            const previousStored = settings.get_string('bms-blur-preset');
            const activeNow = isExtensionEnabled();
            presetGuarded = true;
            try {
                if (!settings.set_string('bms-blur-preset', chosen.id))
                    throw new Error('The blur preset could not be saved.');
                settings.apply();
                if (activeNow)
                    setBmsAppsPreset(settings, chosen.id);
                window.add_toast(new Adw.Toast({title: `Blur preset: ${chosen.label}`}));
            } catch (error) {
                try {
                    settings.set_string('bms-blur-preset', previousStored);
                    settings.apply();
                } catch (_) {
                    // Keep the original error as the visible failure.
                }
                window.add_toast(new Adw.Toast({title: `Kashira: ${error.message}`}));
            } finally {
                presetGuarded = false;
                refreshPreset();
            }
        };

        const refreshPreset = () => {
            const method = effectiveBlurMethod(settings, this._nativeBlurAvailable);
            presetRow.visible = blurPresetVisible(currentState, method);
            if (!presetRow.visible)
                return;
            const integrationActive = isExtensionEnabled();
            const storedPreset = getBmsPreset(settings.get_string('bms-blur-preset')).id;
            const current = integrationActive
                ? getCurrentBmsPreset()
                : {presetId: storedPreset};
            const labels = BMS_PRESETS.map(preset => preset.label);
            let index = BMS_PRESETS.findIndex(preset => preset.id === (current.presetId ?? storedPreset));
            if (integrationActive && current.presetId === null) {
                labels.push('Custom (Blur My Shell)');
                index = labels.length - 1;
            }
            if (index < 0)
                index = Math.max(0, BMS_PRESETS.findIndex(preset => preset.id === DEFAULT_BMS_PRESET));
            presetGuarded = true;
            const labelKey = labels.join('\0');
            if (renderedPresetLabels !== labelKey) {
                presetRow.model = Gtk.StringList.new(labels);
                renderedPresetLabels = labelKey;
            }
            if (presetRow.selected !== index)
                presetRow.selected = index;
            presetGuarded = false;
            presetRow.sensitive = settings.is_writable('bms-blur-preset');
            presetReset.sensitive = settings.is_writable('bms-blur-preset') &&
                (storedPreset !== DEFAULT_BMS_PRESET ||
                    (integrationActive && current.presetId !== DEFAULT_BMS_PRESET));
        };

        const methodChoices = () => blurMethodChoices(this._nativeBlurAvailable);
        const refreshMethod = () => {
            methodGuarded = true;
            const available = this._nativeBlurAvailable;
            const choices = methodChoices();
            const choiceKey = choices.join(',');
            if (renderedMethodChoices !== choiceKey) {
                methodRow.model = Gtk.StringList.new(choices.map(id => BLUR_METHOD_LABELS[id]));
                renderedMethodChoices = choiceKey;
            }
            const method = effectiveBlurMethod(settings, available);
            const selected = Math.max(0, choices.indexOf(method));
            if (methodRow.selected !== selected)
                methodRow.selected = selected;
            const writable = settings.is_writable('blur-method');
            methodRow.sensitive = writable && available !== null;
            methodReset.sensitive = writable && available !== null &&
                settings.get_string('blur-method') !== BLUR_METHOD.BMS;
            methodGuarded = false;
            if (available === null) {
                methodRow.subtitle = BLUR_METHOD_DESCRIPTIONS.checking;
            } else if (method === BLUR_METHOD.GTK4) {
                methodRow.subtitle = BLUR_METHOD_DESCRIPTIONS.gtk;
            } else if (available) {
                methodRow.subtitle = BLUR_METHOD_DESCRIPTIONS.bms;
            } else {
                methodRow.subtitle = BLUR_METHOD_DESCRIPTIONS.unavailable;
            }
            refreshPreset();
        };

        const selectMethod = method => {
            if (methodGuarded || this._nativeBlurAvailable == null ||
                (method === BLUR_METHOD.GTK4 && !this._nativeBlurAvailable))
                return;
            try {
                switchBlurMethod(settings, method, this._nativeBlurAvailable,
                    nextMethod => this._applyTheme(settings, nextMethod), pulse);
            } catch (error) {
                window.add_toast(new Adw.Toast({title: `Kashira: ${error.message}`}));
            }
            refreshMethod();
        };

        methodRow.connect('notify::selected', () => {
            if (methodGuarded) return;
            const method = methodChoices()[methodRow.selected];
            if (method) selectMethod(method);
        });
        presetRow.connect('notify::selected', () => {
            if (presetGuarded) return;
            const chosen = BMS_PRESETS[presetRow.selected];
            if (chosen) applyPreset(chosen.id);
        });

        const render = state => {
            renderStatus(state);
            refreshMethod();
        };
        render(currentState);
        queryBlurMyShellState(state => {
            if (state !== currentState)
                render(state);
        });
        queryShellVersion(check).then(version => probeNativeBlur(version, check)).then(available => {
            if (check.is_cancelled()) return;
            this._nativeBlurAvailable = available;
            refreshMethod();
        });
        const shell = shellSettings();
        const settingsHandlers = shell ? [
            shell.connect('changed::enabled-extensions', () => render(blurMyShellState())),
            shell.connect('changed::disabled-extensions', () => render(blurMyShellState())),
            shell.connect('changed::disable-user-extensions', () => render(blurMyShellState())),
        ] : [];
        const subscription = watchBlurMyShellState(state => render(state));
        window.connect('close-request', () => {
            check.cancel();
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
            description: 'Read-only theme access for Flatpak apps; reopen them after changes',
        });
        const file = Gio.File.new_for_path(GLib.build_filenamev(
            [GLib.get_user_data_dir(), 'flatpak', 'overrides', 'global']));
        const state = flatpakStateFile();
        const available = GLib.find_program_in_path('flatpak') !== null;
        const toggle = new Adw.SwitchRow({
            title: 'Theme access',
            subtitle: 'Removes only permissions added by Kashira',
            active: Boolean(readText(state).text),
            sensitive: available,
        });
        if (!available) toggle.subtitle = 'Flatpak is not installed';
        let guarded = false;
        toggle.connect('notify::active', () => {
            if (guarded) return;
            guarded = true;
            const enabled = toggle.active;
            try {
                setFlatpakAccess(file, state, enabled);
                window.add_toast(new Adw.Toast({title: enabled
                    ? 'Flatpak theme access granted'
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
