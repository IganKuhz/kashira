import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import {BLUR_METHOD} from './config.js';

export function effectiveBlurMethod(settings, nativeAvailable) {
    return nativeAvailable && settings.get_string('blur-method') === BLUR_METHOD.GTK4
        ? BLUR_METHOD.GTK4 : BLUR_METHOD.BMS;
}

function supportsShellVersion(version) {
    return Number.parseInt(version, 10) >= 51;
}

// Query from a client process: GNOME Shell must continue dispatching Wayland
// requests while the client checks its registry.
export async function probeNativeBlur(version, cancellable = null) {
    if (!supportsShellVersion(version))
        return false;
    try {
        const process = Gio.Subprocess.new(['gjs', '-c', `
            imports.gi.versions.Gtk = '4.0';
            const {Gdk, GdkWayland, Gtk} = imports.gi;
            if (!Gtk.init_check())
                imports.system.exit(1);
            const display = Gdk.Display.get_default();
            if (Gtk.get_minor_version() >= 24 &&
                display instanceof GdkWayland.WaylandDisplay &&
                display.query_registry('ext_background_effect_manager_v1'))
                print('supported');
        `], Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_SILENCE);
        const output = await new Promise((resolve, reject) => {
            process.communicate_utf8_async(null, cancellable, (source, result) => {
                try {
                    const [, stdout] = source.communicate_utf8_finish(result);
                    resolve(stdout);
                } catch (error) {
                    reject(error);
                }
            });
        });
        return process.get_successful() && output.trim() === 'supported';
    } catch (_) {
        return false;
    }
}

export async function queryShellVersion(cancellable) {
    // Use the Shell service, rather than Preferences' own Extensions service.
    return new Promise(resolve => {
        Gio.DBus.session.call('org.gnome.Shell', '/org/gnome/Shell',
            'org.freedesktop.DBus.Properties', 'Get',
            new GLib.Variant('(ss)', ['org.gnome.Shell', 'ShellVersion']),
            new GLib.VariantType('(v)'), Gio.DBusCallFlags.NONE, 2000, cancellable,
            (connection, result) => {
                try {
                    resolve(connection.call_finish(result).recursiveUnpack()[0]);
                } catch (_) {
                    resolve('');
                }
            });
    });
}
