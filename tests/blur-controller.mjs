import Gio from 'gi://Gio';
import {BLUR_METHOD} from '../config.js';
import {blurMethodChoices, blurPresetVisible, switchBlurMethod} from '../blur-controller.js';
import {ownSettings} from '../schema.js';

const dir = Gio.File.new_for_uri(import.meta.url).get_parent().get_parent();
const settings = ownSettings(dir, 'org.gnome.shell.extensions.kashira', () => {
    throw Error('Missing test schema');
});
function assert(value, message) {
    if (!value) throw Error(message);
}

assert(blurMethodChoices(null).length === 1 && blurMethodChoices(true)[1] === BLUR_METHOD.GTK4,
    'method choices');
assert(blurPresetVisible('enabled', BLUR_METHOD.BMS) &&
    !blurPresetVisible('disabled', BLUR_METHOD.BMS) &&
    !blurPresetVisible('enabled', BLUR_METHOD.GTK4), 'preset visibility');

let events = [];
let fail = '';
const dependencies = {
    active: () => true,
    hasBms: () => true,
    applyBms: (_settings, method) => {
        events.push(`bms:${method}`);
        if (fail === `bms:${method}`) throw Error('BMS failure');
    },
};
const applyTheme = method => {
    events.push(`css:${method}`);
    if (fail === `css:${method}`) throw Error('CSS failure');
    return true;
};
const refresh = () => events.push('refresh');
switchBlurMethod(settings, BLUR_METHOD.GTK4, true, applyTheme, refresh, dependencies);
assert(events.join(',') === 'bms:gtk,css:gtk,refresh' &&
    settings.get_string('blur-method') === BLUR_METHOD.GTK4, 'GTK4 transition order');
events = [];
switchBlurMethod(settings, BLUR_METHOD.BMS, true, applyTheme, refresh, dependencies);
assert(events.join(',') === 'css:bms,bms:bms,refresh' &&
    settings.get_string('blur-method') === BLUR_METHOD.BMS, 'BMS transition order');
events = [];
fail = 'css:gtk';
try {
    switchBlurMethod(settings, BLUR_METHOD.GTK4, true, applyTheme, refresh, dependencies);
    throw Error('Expected CSS failure');
} catch (error) {
    assert(error.message === 'CSS failure', 'preserve transition error');
}
assert(settings.get_string('blur-method') === BLUR_METHOD.BMS &&
    events.join(',') === 'bms:gtk,css:gtk,bms:bms', 'rollback BMS and preference');
fail = '';
assert(!switchBlurMethod(settings, BLUR_METHOD.GTK4, false, applyTheme, refresh, dependencies) &&
    settings.get_string('blur-method') === BLUR_METHOD.BMS, 'unavailable GTK4 stays in BMS');
print('Blur method ordering, visibility, and rollback passed');
