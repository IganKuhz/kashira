import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk?version=4.0';
import {BLUR_METHOD} from '../config.js';
import {BMS_PRESETS, DEFAULT_BMS_PRESET, getBmsPreset} from '../bms.js';
import {blurMethodChoices, blurPresetVisible} from '../blur-controller.js';
import {effectiveBlurMethod} from '../blur-method.js';

Adw.init();
const dir = Gio.File.new_for_uri(import.meta.url).get_parent().get_parent();
const [, bytes] = dir.get_child('prefs.js').load_contents(null);
const source = new TextDecoder().decode(bytes);
const start = source.indexOf('const BLUR_METHOD_LABELS =');
const end = source.indexOf('function extensionDir()', start);
const constants = new Function('Gtk', `${source.slice(start, end)}
    return {BLUR_METHOD_LABELS, BLUR_METHOD_DESCRIPTIONS, BMS_STATUS, createResetControl};`)(Gtk);
const method = source.slice(
    source.indexOf('    _addWindowBlurGroup(page, window, settings, pulse) {'),
    source.indexOf('    _addFlatpakGroup(page, window) {'));
const values = {'blur-method': BLUR_METHOD.BMS, 'bms-blur-preset': 'frosted'};
const settings = {
    get_string: key => values[key],
    set_string: (key, value) => { values[key] = value; return true; },
    is_writable: () => true,
    apply: () => {},
};
let statusCallback;
let completeProbe;
const page = {add: group => page.group = group};
const window = {add_toast: () => {}, connect: () => 1};
const run = new Function('Adw', 'Gtk', 'Gio', 'Gdk', 'settings', 'page', 'window',
    'BLUR_METHOD', 'BMS_PRESETS', 'DEFAULT_BMS_PRESET', 'getBmsPreset',
    'BLUR_METHOD_LABELS', 'BLUR_METHOD_DESCRIPTIONS', 'BMS_STATUS', 'effectiveBlurMethod',
    'blurMethodChoices', 'blurPresetVisible', 'switchBlurMethod',
    'blurMyShellState', 'queryBlurMyShellState', 'watchBlurMyShellState',
    'shellSettings', 'queryShellVersion', 'probeNativeBlur', 'createResetControl',
    'getCurrentBmsPreset', 'isExtensionEnabled', 'setBmsAppsPreset', 'BLUR_MY_SHELL_URL',
    `const owner = {_nativeBlurAvailable: null, _applyTheme: () => true, ${method}};
    owner._addWindowBlurGroup(page, window, settings, () => {});`);
run(Adw, Gtk, Gio, {CURRENT_TIME: 0}, settings, page, window,
    BLUR_METHOD, BMS_PRESETS, DEFAULT_BMS_PRESET, getBmsPreset,
    constants.BLUR_METHOD_LABELS, constants.BLUR_METHOD_DESCRIPTIONS, constants.BMS_STATUS,
    effectiveBlurMethod, blurMethodChoices, blurPresetVisible,
    (prefs, next) => { prefs.set_string('blur-method', next); },
    () => 'enabled', callback => { statusCallback = callback; callback('enabled'); },
    () => 1, () => null, () => ({then: callback => callback('51.2')}),
    () => ({then: callback => { completeProbe = callback; }}),
    constants.createResetControl, () => ({presetId: values['bms-blur-preset']}),
    () => true, () => {}, 'https://example.invalid');
function assert(value, message) {
    if (!value) throw Error(message);
}
const rows = [];
function collect(widget) {
    if (widget instanceof Adw.PreferencesRow) rows.push(widget);
    for (let child = widget.get_first_child(); child; child = child.get_next_sibling())
        collect(child);
}
function checkResetSuffix(row) {
    const separators = [];
    const buttons = [];
    function visit(widget) {
        if (widget instanceof Gtk.Separator) separators.push(widget);
        if (widget instanceof Gtk.Button && widget.icon_name === 'edit-undo-symbolic')
            buttons.push(widget);
        for (let child = widget.get_first_child(); child; child = child.get_next_sibling())
            visit(child);
    }
    visit(row);
    assert(separators.length === 1 && buttons.length === 1 &&
        separators[0].get_next_sibling() === buttons[0] &&
        !separators[0].get_parent().hexpand, 'reset directly follows selector');
}
collect(page.group);
assert(rows.length === 3 && rows[0].title === 'Blur My Shell enabled' &&
    rows[1].title === 'Blur method' && rows[2].title === 'Blur preset', 'row hierarchy');
checkResetSuffix(rows[1]);
checkResetSuffix(rows[2]);
assert(rows[2].visible && !rows[1].sensitive &&
    rows[1].subtitle === constants.BLUR_METHOD_DESCRIPTIONS.checking, 'checking');
completeProbe(true);
assert(rows[1].sensitive && rows[1].model.get_string(0) === 'BMS' &&
    rows[1].model.get_string(1) === 'GTK4', 'method choices');
const methodModel = rows[1].model;
const presetModel = rows[2].model;
statusCallback('enabled');
assert(rows[1].model === methodModel && rows[2].model === presetModel,
    'reuse models on status update');
rows[1].selected = 1;
assert(values['blur-method'] === BLUR_METHOD.GTK4 && !rows[2].visible &&
    rows[1].subtitle === constants.BLUR_METHOD_DESCRIPTIONS.gtk, 'GTK4 UI');
rows[1].selected = 0;
assert(values['blur-method'] === BLUR_METHOD.BMS && rows[2].visible, 'BMS UI');
statusCallback('missing');
assert(rows[0].title === 'Get Blur My Shell' && rows[0].activatable, 'missing BMS');
print('Window blur hierarchy, status, labels and selectors passed');
