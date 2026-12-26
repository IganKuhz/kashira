import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {readText, refuseNonRegular, writeText} from './files.js';
import {marker, setGtkImport} from './gtk-import.js';
import {GtkRefresh} from './gtk-refresh.js';
import {applyBmsApps, restoreBmsApps, findBlurMyShellDir} from './bms.js';
import {buildThemeCss} from './appearance.js';
import {ownSettings} from './schema.js';

const SCHEMA_ID = 'org.gnome.shell.extensions.kashira';

export default class ThemeExtension extends Extension {
    _ownSettings() {
        return ownSettings(this.dir, SCHEMA_ID, () => this.getSettings());
    }

    // Base glass styles, optional accent tint and the selected transparency preset.
    _renderCss() {
        return buildThemeCss(this.dir, {
            accentTint: this._settings.get_boolean('accent-tint'),
            transparencyPreset: this._settings.get_string('transparency-preset'),
        });
    }

    // Apply the Blur My Shell integration automatically on enable. Failures
    // are reported but never block the core GTK theme. Without Blur My Shell
    // there is nothing to configure and the transparency still works.
    _applyBmsIntegration() {
        if (!this._settings || !findBlurMyShellDir()) return;
        try {
            applyBmsApps(this._settings);
        } catch (error) {
            console.error(`[Kashira] Blur My Shell integration: ${error.stack}`);
            try { Main.notifyError('Kashira', error.message); } catch (_) {}
        }
    }

    // Restore the Blur My Shell values we changed when disabling. Conditional
    // restoration leaves any setting the user changed afterwards untouched.
    _restoreBmsIntegration() {
        if (!this._settings?.get_string('bms-apps-state')) return;
        try {
            restoreBmsApps(this._settings);
        } catch (error) {
            console.error(`[Kashira] Blur My Shell restore: ${error.stack}`);
            try { Main.notifyError('Kashira', error.message); } catch (_) {}
        }
    }

    // Install the extension-owned stylesheet and the managed import line.
    _installGtk4(css) {
        refuseNonRegular(this._style);
        const old = readText(this._style);
        if (old.text && !old.text.startsWith(marker))
            throw new Error('Reserved stylesheet belongs to another owner');
        const dir = this._style.get_parent();
        if (GLib.mkdir_with_parents(dir.get_path(), 0o700) !== 0)
            throw new Error(`Cannot create ${dir.get_path()}`);
        if (old.text !== marker + css) writeText(this._style, marker + css, old.etag);
        setGtkImport(this._entry, this._style, true, readText(this._entry));
    }

    // Neutralize the extension-owned stylesheet and remove the import line.
    _cleanupGtk4() {
        try {
            refuseNonRegular(this._style);
            const old = readText(this._style);
            if (old.text && !old.text.startsWith(marker))
                throw new Error('Reserved stylesheet belongs to another owner');
            if (old.text && old.text !== marker) writeText(this._style, marker, old.etag);
            setGtkImport(this._entry, this._style, false, readText(this._entry));
        } catch (error) {
            console.error(`[Kashira] cleanup GTK4: ${error.stack}`);
        }
    }

    enable() {
        this._style = Gio.File.new_for_path(
            GLib.build_filenamev([GLib.get_user_config_dir(), 'kashira', 'gtk.css']));
        this._entry = Gio.File.new_for_path(
            GLib.build_filenamev([GLib.get_user_config_dir(), 'gtk-4.0', 'gtk.css']));
        try {
            this._settings = this._ownSettings();
            this._installGtk4(this._renderCss());
            const refresh = this._refresh = new GtkRefresh();
            refresh.run().catch(error => {
                // A cancelled refresh (disable) is expected; report real failures only.
                if (this._refresh !== refresh) return;
                console.error(`[Kashira] refresh: ${error.message}`);
                try { Main.notifyError('Kashira', error.message); } catch (_) {}
            });
            this._applyBmsIntegration();
        } catch (error) {
            this.disable();
            console.error(`[Kashira] enable failed: ${error.stack}`);
            try { Main.notifyError('Kashira', error.message); } catch (_) {}
            throw error;
        }
    }

    disable() {
        this._restoreBmsIntegration();
        this._settings = null;
        // Neutralize first: even if the import cannot be removed, it points at an
        // empty stylesheet.
        this._cleanupGtk4();
        // If a pulse is in flight, its synchronous restore reloads the neutralized
        // stylesheet.
        this._refresh?.destroy();
        this._refresh = null;
        // Shell timers must not outlive disable(); finish the pulse in a separate
        // process.
        try {
            Gio.Subprocess.new(['gjs', '-m', this.dir.get_child('gtk-refresh-helper.js').get_path()],
                Gio.SubprocessFlags.NONE);
        } catch (error) {
            console.error(`[Kashira] refresh: ${error.stack}`);
        }
    }
}
