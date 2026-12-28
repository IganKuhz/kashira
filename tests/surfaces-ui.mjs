import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import {ownSettings} from '../schema.js';

Adw.init();
const dir = Gio.File.new_for_uri(import.meta.url).get_parent().get_parent();
const settings = ownSettings(dir, 'org.gnome.shell.extensions.kashira', () => {
    throw Error('Missing test schema');
});
const [, bytes] = dir.get_child('prefs.js').load_contents(null);
const source = new TextDecoder().decode(bytes);
const constants = source.slice(source.indexOf('const SURFACES ='), source.indexOf('const BLUR_METHOD_LABELS'));
const helper = source.slice(source.indexOf('function applyThemeSettings('), source.indexOf('export default class'));
const method = source.slice(source.indexOf('    _addSurfacesPage(window'),
    source.indexOf('    _addAboutPage(window) {'));
const {SURFACES, applyThemeSettings} = new Function('Adw',
    `${constants}\n${helper}\nreturn {SURFACES, applyThemeSettings};`)(Adw);
function assert(value, message) {
    if (!value) throw Error(message);
}
let page;
let pulses = 0;
let calls = 0;
let errors = 0;
let fail = false;
const window = {
    add: value => { page = value; },
    add_toast: () => { errors++; },
    connect: () => {},
};
const owner = {
    _applyTheme: () => {
        calls++;
        if (fail) throw Error('CSS failure');
        return true;
    },
    _addSurfacesPage: null,
};
// Evaluate the actual method in a minimal preferences owner.
owner._addSurfacesPage = new Function('Adw', 'SURFACES', 'applyThemeSettings',
    `return ({${method}})._addSurfacesPage;`)(Adw, SURFACES, applyThemeSettings);
owner._addSurfacesPage(window, settings, () => pulses++);
const widgets = [];
function collect(widget) {
    widgets.push(widget);
    for (let child = widget.get_first_child(); child; child = child.get_next_sibling())
        collect(child);
}
collect(page);
const rows = widgets.filter(widget => widget instanceof Adw.SwitchRow);
const restore = widgets.find(widget => widget instanceof Adw.ButtonRow);
assert(rows.length === 5 && !restore.sensitive && !rows[4].active, 'default surfaces');
rows[4].active = true;
assert(settings.get_boolean('translucent-content') && calls === 1 && pulses === 1,
    'content toggle');
fail = true;
rows[4].active = false;
assert(settings.get_boolean('translucent-content') && rows[4].active && errors === 1,
    'failed CSS restores setting and UI');
fail = false;
restore.emit('activated');
assert(!settings.get_boolean('translucent-content') && !rows[4].active &&
    !restore.sensitive, 'restore defaults');
print('Surfaces widgets, settings, and rollback passed');
