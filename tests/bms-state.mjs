import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import {applyBmsApps, findBlurMyShellDir, restoreBmsApps, setBmsAppsPreset, GTK4_FALLBACK_APPS} from '../bms.js';
import {ownSettings} from '../schema.js';

if (GLib.getenv('GSETTINGS_BACKEND') !== 'memory')
    throw Error('These tests require isolated GSettings');
const dir = Gio.File.new_for_uri(import.meta.url).get_parent().get_parent();
const settings = ownSettings(dir, 'org.gnome.shell.extensions.kashira', () => {
    throw Error('Missing test schema');
});
const bmsDir = findBlurMyShellDir();
if (!bmsDir) throw Error('Install Blur My Shell to test its integration');
const source = Gio.SettingsSchemaSource.new_from_directory(bmsDir.get_child('schemas').get_path(),
    Gio.SettingsSchemaSource.get_default(), false);
const schema = source.lookup('org.gnome.shell.extensions.blur-my-shell', false);
const apps = new Gio.Settings({settings_schema: schema}).get_child('applications');
function assert(value, message) {
    if (!value) throw Error(message);
}

apps.set_strv('whitelist', ['original']);
apps.set_strv('blacklist', ['excluded']);
applyBmsApps(settings, 'gtk');
assert(!apps.get_boolean('enable-all') &&
    JSON.stringify(apps.get_strv('whitelist')) === JSON.stringify(GTK4_FALLBACK_APPS),
    'GTK4 scope');
assert(apps.get_string('pipeline') === 'pipeline_frosted-glass', 'GTK4 pipeline');
settings.set_string('bms-blur-preset', 'liquid');
applyBmsApps(settings, 'bms');
assert(apps.get_boolean('enable-all') && apps.get_strv('whitelist')[0] === 'original' &&
    apps.get_string('pipeline') === 'pipeline_glacial_veil', 'BMS restores whitelist and preset');
setBmsAppsPreset(settings, 'frosted');
assert(apps.get_string('pipeline') === 'pipeline_frosted-glass', 'preset transaction');
applyBmsApps(settings, 'gtk');
apps.set_strv('whitelist', ['user edit']);
restoreBmsApps(settings);
assert(apps.get_strv('whitelist')[0] === 'user edit' &&
    apps.get_strv('blacklist')[0] === 'excluded', 'preserve manual edit and blacklist');

for (const invalid of ['{', '{}', '[null]', '[{\"key\":\"whitelist\",\"before\":17,\"applied\":\"[]\"}]',
    '[{\"key\":\"blacklist\",\"before\":null,\"applied\":\"[]\"}]',
    JSON.stringify([{key: 'pipeline', before: null, applied: "'a'"},
        {key: 'pipeline', before: null, applied: "'b'"}]),
    '[{\"key\":\"pipeline\",\"before\":null,\"applied\":\"not a variant\"}]']) {
    settings.set_string('bms-apps-state', invalid);
    for (const operation of [() => applyBmsApps(settings, 'gtk'), () => restoreBmsApps(settings),
        () => setBmsAppsPreset(settings, 'frosted')]) {
        try {
            operation();
            throw Error('Expected validation failure');
        } catch (error) {
            assert(error.message.startsWith('Invalid saved Blur My Shell restoration state'),
                `unexpected error: ${error.message}`);
        }
        assert(settings.get_string('bms-apps-state') === invalid, 'keep corrupt record for recovery');
    }
}
print('BMS transitions, preset, whitelist, blacklist and invalid state passed');
