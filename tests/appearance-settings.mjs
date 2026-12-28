import Gio from 'gi://Gio';
import {ownSettings} from '../schema.js';

const dir = Gio.File.new_for_uri(import.meta.url).get_parent().get_parent();
const settings = ownSettings(dir, 'org.gnome.shell.extensions.kashira', () => {
    throw Error('Missing test schema');
});
const [, bytes] = dir.get_child('prefs.js').load_contents(null);
const source = new TextDecoder().decode(bytes);
const helper = source.slice(source.indexOf('function applyThemeSettings('),
    source.indexOf('export default class'));
const applyThemeSettings = new Function(`${helper}\nreturn applyThemeSettings;`)();
function assert(value, message) {
    if (!value) throw Error(message);
}
let pulses = 0;
applyThemeSettings(settings, ['accent-tint'], () => settings.set_boolean('accent-tint', true),
    () => true, () => pulses++);
assert(settings.get_boolean('accent-tint') && pulses === 1, 'successful setting and pulse');
try {
    applyThemeSettings(settings, ['accent-tint', 'transparency-preset'], () => {
        settings.set_boolean('accent-tint', false);
        settings.set_string('transparency-preset', 'clear');
    }, () => { throw Error('CSS failure'); }, () => pulses++);
    throw Error('Expected failure');
} catch (error) {
    assert(error.message === 'CSS failure', 'original error');
}
assert(settings.get_boolean('accent-tint') &&
    settings.get_string('transparency-preset') === 'misty' && pulses === 1,
    'both settings restored without refresh');
print('Appearance settings and rollback passed');
