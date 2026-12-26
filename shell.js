import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import {findBlurMyShellDir, BMS_UUID} from './bms.js';

const EXTENSION_UUID = 'kashira@igancuhz';
const EXTENSION_STATE_ENABLED = 1;

const SHELL_SCHEMA_ID = 'org.gnome.shell';
const SHELL_EXTENSIONS_BUS = 'org.gnome.Shell.Extensions';
const SHELL_EXTENSIONS_PATH = '/org/gnome/Shell/Extensions';
const SHELL_EXTENSIONS_IFACE = 'org.gnome.Shell.Extensions';

function shellSettings() {
    const schema = Gio.SettingsSchemaSource.get_default().lookup(SHELL_SCHEMA_ID, true);
    return schema ? new Gio.Settings({settings_schema: schema}) : null;
}

function extensionStateKey(value) {
    const state = Number(typeof value?.unpack === 'function' ? value.unpack() : value);
    return state === EXTENSION_STATE_ENABLED ? 'enabled' : 'disabled';
}

function isExtensionEnabled() {
    const shell = shellSettings();
    if (!shell)
        return true;
    if (shell.get_boolean('disable-user-extensions'))
        return false;
    return shell.get_strv('enabled-extensions').includes(EXTENSION_UUID)
        && !shell.get_strv('disabled-extensions').includes(EXTENSION_UUID);
}

function blurMyShellState() {
    if (!findBlurMyShellDir())
        return 'missing';
    const shell = shellSettings();
    if (!shell)
        return 'enabled';
    if (shell.get_boolean('disable-user-extensions'))
        return 'disabled';
    const enabled = shell.get_strv('enabled-extensions').includes(BMS_UUID);
    const disabled = shell.get_strv('disabled-extensions').includes(BMS_UUID);
    return enabled && !disabled ? 'enabled' : 'disabled';
}

function queryBlurMyShellState(callback) {
    if (!findBlurMyShellDir()) {
        callback('missing');
        return;
    }
    // Asynchronous: preferences can run inside the Shell.Extensions D-Bus
    // service itself, so a synchronous call to that service would block.
    Gio.DBus.session.call(
        SHELL_EXTENSIONS_BUS, SHELL_EXTENSIONS_PATH, SHELL_EXTENSIONS_IFACE,
        'GetExtensionInfo', new GLib.Variant('(s)', [BMS_UUID]),
        new GLib.VariantType('(a{sv})'), Gio.DBusCallFlags.NONE, 1000, null,
        (connection, result) => {
            try {
                const reply = connection.call_finish(result);
                const [info] = reply.deep_unpack();
                callback(extensionStateKey(info.state));
            } catch (_) {
                // Keep the state derived from GNOME Shell settings.
            }
        });
}

// Subscribes to Blur My Shell status changes; returns the subscription id.
function watchBlurMyShellState(callback) {
    return Gio.DBus.session.signal_subscribe(
        SHELL_EXTENSIONS_BUS, SHELL_EXTENSIONS_IFACE, 'ExtensionStatusChanged',
        SHELL_EXTENSIONS_PATH, null, Gio.DBusSignalFlags.NONE,
        (_connection, _sender, _path, _iface, _signal, params) => {
            const [uuid, state] = params.deep_unpack();
            if (uuid === BMS_UUID)
                callback(extensionStateKey(state));
        });
}

export {shellSettings, isExtensionEnabled, blurMyShellState, queryBlurMyShellState, watchBlurMyShellState};
