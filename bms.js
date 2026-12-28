import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import {BLUR_METHOD} from './config.js';

// Blur My Shell provides window and menu blur. Kashira manages its application
// whitelist in GTK4 mode; the blacklist always belongs to the user.
export const BMS_UUID = 'blur-my-shell@aunetx';
const BMS_SCHEMA = 'org.gnome.shell.extensions.blur-my-shell';

// Blur presets offered by the integration. Pipelines are matched by name so
// an existing BMS pipeline keeps its ID if the user has customized its effects.
export const BMS_PRESETS = [
    {id: 'frosted', label: 'Frosted Glass', name: 'Frosted Glass', fallbackId: 'pipeline_frosted-glass'},
    {id: 'liquid', label: 'Glacial Veil', name: 'Glacial Veil', fallbackId: 'pipeline_glacial_veil'},
];
export const DEFAULT_BMS_PRESET = 'frosted';

// GTK4 fallback windows agreed for Blur My Shell. Zed is intentionally excluded.
export const GTK4_FALLBACK_APPS = [
    'io.github.nozwock.Packet',
    'com.vixalien.sticky',
    'gnome-disks',
    'com.usebottles.bottles',
    'org.gnome.Boxes',
    'io.gitlab.adhami3310.Converter',
    'org.gnome.Extensions',
    'org.mozilla.firefox',
    'it.mijorus.gearlever',
    'app.zen_browser.zen',
];

export function getBmsPreset(id) {
    return BMS_PRESETS.find(preset => preset.id === id)
        ?? BMS_PRESETS.find(preset => preset.id === DEFAULT_BMS_PRESET);
}

// Application blur settings from the Kashira reference configuration:
// always-on blur with full opacity, no fullscreen or automatic variants.
// Focused-window opacity (dynamic-opacity) is disabled.
const BMS_KEYS = ['blur', 'blur-menus', 'blur-on-overview', 'opacity',
    'dynamic-opacity', 'unblur-when-fullscreen', 'enable-all', 'pipeline-auto-mode'];
const BMS_SETTINGS = {
    blur: new GLib.Variant('b', true),
    'blur-menus': new GLib.Variant('b', true),
    'blur-on-overview': new GLib.Variant('b', true),
    opacity: new GLib.Variant('i', 255),
    'dynamic-opacity': new GLib.Variant('b', false),
    'unblur-when-fullscreen': new GLib.Variant('b', false),
    'enable-all': new GLib.Variant('b', true),
    'pipeline-auto-mode': new GLib.Variant('b', false),
};

// Installed means the extension directory exists on disk, in the user location
// or a system one. Filesystem detection works both inside the Shell and in
// the separate preferences process, which cannot reach Main.extensionManager.
export function findBlurMyShellDir() {
    const candidates = [
        GLib.build_filenamev([GLib.get_user_data_dir(), 'gnome-shell', 'extensions', BMS_UUID]),
        ...GLib.get_system_data_dirs().map(base =>
            GLib.build_filenamev([base, 'gnome-shell', 'extensions', BMS_UUID])),
    ];
    for (const path of candidates) {
        const dir = Gio.File.new_for_path(path);
        if (dir.query_file_type(Gio.FileQueryInfoFlags.NONE, null) === Gio.FileType.DIRECTORY)
            return dir;
    }
    return null;
}

// Blur My Shell keeps its schema next to the extension; it is not available in
// the global schema source. Adapted from Iridescence by pakovm (GPL-3.0).
function loadBlurMyShell() {
    const dir = findBlurMyShellDir();
    if (!dir) throw new Error('Blur My Shell is not installed.');
    const source = Gio.SettingsSchemaSource.new_from_directory(
        dir.get_child('schemas').get_path(), Gio.SettingsSchemaSource.get_default(), false);
    const schema = source.lookup(BMS_SCHEMA, false);
    if (!schema?.has_key('pipelines') || !schema.list_children().includes('applications'))
        throw new Error('This Blur My Shell version does not support the applications component.');
    const bms = new Gio.Settings({settings_schema: schema});
    const apps = bms.get_child('applications');
    for (const key of [...BMS_KEYS, 'pipeline', 'whitelist'])
        if (!apps.settings_schema.has_key(key))
            throw new Error(`This Blur My Shell version does not support applications/${key}.`);
    return {bms, apps};
}

function pipelineName(pipeline) {
    return typeof pipeline?.name?.deep_unpack === 'function'
        ? pipeline.name.deep_unpack() : null;
}

function effectVariant(type, id, params) {
    return new GLib.Variant('a{sv}', {
        type: new GLib.Variant('s', type),
        id: new GLib.Variant('s', id),
        params: new GLib.Variant('a{sv}', params),
    });
}

function blurParams(radius) {
    return {
        unscaled_radius: new GLib.Variant('i', radius),
        brightness: new GLib.Variant('d', 1),
    };
}

function frostedGlassEffects() {
    return new GLib.Variant('av', [
        effectVariant('dual_kawase_blur', 'effect_frosted_glass_blur', blurParams(30)),
    ]);
}

function glacialVeilEffects(pipelines) {
    const source = Object.values(pipelines).find(pipeline =>
        pipelineName(pipeline) === 'Liquid Glass');
    const baseEffects = source?.effects?.deep_unpack?.() ?? [
        effectVariant('luminosity', 'effect_liquid_glass_luminosity', {
            saturation_multiplicator: new GLib.Variant('d', 1.1),
        }),
        effectVariant('refraction', 'effect_liquid_glass_refraction', {
            tint: new GLib.Variant('d', 0),
        }),
        effectVariant('noise', 'effect_liquid_glass_noise', {
            noise: new GLib.Variant('d', 0.1),
        }),
    ];
    const blur = effectVariant('dual_kawase_blur', 'effect_glacial_veil_blur', blurParams(4));
    return new GLib.Variant('av', [blur, ...baseEffects]);
}

// A pipelines dict keeps each entry as a nested Variant after one level of
// deep_unpack; the whole dictionary is rebuilt like Iridescence does, from
// those unpacked entries. Both preset pipelines are ensured so the selector
// always has a valid target, without touching any existing pipeline.
function ensurePresetPipelines(bms) {
    const pipelines = bms.get_value('pipelines').deep_unpack();
    let changed = false;
    const ids = {};
    for (const preset of BMS_PRESETS) {
        let id = Object.keys(pipelines).find(key =>
            pipelineName(pipelines[key]) === preset.name);
        if (!id) {
            id = preset.fallbackId;
            if (pipelines[id]) {
                let suffix = 2;
                while (pipelines[`${id}_${suffix}`])
                    suffix++;
                id = `${id}_${suffix}`;
            }
            pipelines[id] = {
                name: new GLib.Variant('s', preset.name),
                effects: preset.id === 'frosted'
                    ? frostedGlassEffects()
                    : glacialVeilEffects(pipelines),
            };
            changed = true;
        }
        ids[preset.id] = id;
    }
    if (changed) {
        if (!bms.is_writable('pipelines'))
            throw new Error('Blur My Shell pipelines are locked.');
        if (!bms.set_value('pipelines', new GLib.Variant('a{sa{sv}}', pipelines)))
            throw new Error('Could not update Blur My Shell pipelines.');
    }
    return ids;
}

// Read the pipeline currently selected by BMS for applications. A null
// presetId means the user selected a custom pipeline in Blur My Shell.
export function getCurrentBmsPreset() {
    try {
        const {bms, apps} = loadBlurMyShell();
        const pipelineId = apps.get_string('pipeline');
        const pipelines = bms.get_value('pipelines').deep_unpack();
        const name = pipelineName(pipelines[pipelineId]);
        const preset = BMS_PRESETS.find(item => item.name === name);
        return {pipelineId, pipelineName: name, presetId: preset?.id ?? null};
    } catch (_) {
        return {pipelineId: null, pipelineName: null, presetId: null};
    }
}

function readBmsAppsState(settings) {
    const raw = settings.get_string('bms-apps-state');
    if (!raw) return [];
    try {
        const changes = JSON.parse(raw);
        const types = Object.fromEntries([
            ...Object.entries(BMS_SETTINGS).map(([key, value]) => [key, value.get_type_string()]),
            ['pipeline', 's'], ['whitelist', 'as'],
        ]);
        if (!Array.isArray(changes)) throw new Error('expected an array');
        const seen = new Set();
        for (const change of changes) {
            if (!change || typeof change !== 'object' || Array.isArray(change) ||
                !Object.hasOwn(types, change.key) || seen.has(change.key) ||
                (change.before !== null && typeof change.before !== 'string') ||
                typeof change.applied !== 'string')
                throw new Error('invalid or duplicate entry');
            const type = new GLib.VariantType(types[change.key]);
            GLib.Variant.parse(type, change.applied, null, null);
            if (change.before !== null)
                GLib.Variant.parse(type, change.before, null, null);
            seen.add(change.key);
        }
        return changes;
    } catch (error) {
        throw new Error(`Invalid saved Blur My Shell restoration state; no settings were changed: ${error.message}`);
    }
}

function restoreChange(apps, change) {
    if (!apps.settings_schema.has_key(change.key)) return;
    if (!apps.get_value(change.key)
        .equal(GLib.Variant.parse(null, change.applied, null, null)))
        return;
    if (!apps.is_writable(change.key))
        throw new Error(`Blur My Shell setting is locked: applications/${change.key}`);
    if (change.before === null)
        apps.reset(change.key);
    else if (!apps.set_value(change.key, GLib.Variant.parse(null, change.before, null, null)))
        throw new Error(`Cannot restore applications/${change.key}`);
}

// Configure BMS for all eligible apps in BMS mode or for the GTK4 fallback scope.
// Only GTK4 manages the fallback whitelist; BMS mode restores its prior value.
// The blacklist always belongs to the user.
export function applyBmsApps(settings, method = BLUR_METHOD.BMS) {
    const changes = readBmsAppsState(settings);
    const {bms, apps} = loadBlurMyShell();
    const hybrid = method === BLUR_METHOD.GTK4;
    const preset = getBmsPreset(hybrid ? DEFAULT_BMS_PRESET : settings.get_string('bms-blur-preset'));
    const pipelineIds = ensurePresetPipelines(bms);
    const pipelineId = pipelineIds[preset.id];
    const targets = {
        ...BMS_SETTINGS,
        pipeline: new GLib.Variant('s', pipelineId),
    };
    if (hybrid) {
        targets['enable-all'] = new GLib.Variant('b', false);
        targets.whitelist = new GLib.Variant('as', GTK4_FALLBACK_APPS);
    }
    // Keep the original restoration state, adding entries only
    // for settings this version changes that were not recorded before.
    let stateChanged = false;
    const released = [];
    // Release keys no longer managed by the selected method.
    for (let index = changes.length - 1; index >= 0; index--) {
        const change = changes[index];
        if (Object.hasOwn(targets, change.key)) continue;
        released.push(change);
        changes.splice(index, 1);
        stateChanged = true;
    }
    for (const [key, target] of Object.entries(targets)) {
        const change = changes.find(item => item.key === key);
        const applied = target.print(true);
        if (apps.get_value(key).equal(target)) {
            if (change && change.applied !== applied) {
                change.applied = applied;
                stateChanged = true;
            }
            continue;
        }
        if (!apps.is_writable(key))
            throw new Error(`Blur My Shell setting is locked: applications/${key}`);
        if (change) {
            if (!apps.get_value(key).equal(GLib.Variant.parse(null, change.applied, null, null))) {
                change.before = apps.get_user_value(key)?.print(true) ?? null;
                stateChanged = true;
            }
            if (change.applied !== applied) {
                change.applied = applied;
                stateChanged = true;
            }
        } else {
            changes.push({key,
                before: apps.get_user_value(key)?.print(true) ?? null,
                applied});
            stateChanged = true;
        }
    }
    settings.delay();
    apps.delay();
    try {
        for (const change of released)
            restoreChange(apps, change);
        for (const [key, target] of Object.entries(targets)) {
            if (!apps.get_value(key).equal(target) && !apps.set_value(key, target))
                throw new Error(`Could not apply Blur My Shell setting: applications/${key}`);
        }
        if (stateChanged && !settings.set_string('bms-apps-state', JSON.stringify(changes)))
            throw new Error('Could not save the Blur My Shell restoration state.');
        settings.apply();
        apps.apply();
    } catch (error) {
        settings.revert();
        apps.revert();
        throw error;
    }
    // Flush dconf writes: short-lived processes exit without a main loop.
    Gio.Settings.sync();
}

// Switch the applications pipeline to a Kashira preset while the
// integration is active. The restoration entry keeps the original value;
// only the applied value changes, so a later manual BMS change is preserved.
export function setBmsAppsPreset(settings, presetId) {
    const preset = getBmsPreset(presetId);
    const changes = readBmsAppsState(settings);
    const {bms, apps} = loadBlurMyShell();
    const pipelineIds = ensurePresetPipelines(bms);
    const target = new GLib.Variant('s', pipelineIds[preset.id]);
    if (apps.get_value('pipeline').equal(target)) {
        const change = changes.find(item => item.key === 'pipeline');
        const applied = target.print(true);
        if (change && change.applied !== applied) {
            change.applied = applied;
            if (!settings.set_string('bms-apps-state', JSON.stringify(changes)))
                throw new Error('Could not save the Blur My Shell restoration state.');
            Gio.Settings.sync();
        }
        return;
    }
    if (!apps.is_writable('pipeline'))
        throw new Error('Blur My Shell setting is locked: applications/pipeline');
    const applied = target.print(true);
    const change = changes.find(item => item.key === 'pipeline');
    if (change) {
        change.applied = applied;
    } else {
        changes.push({
            key: 'pipeline',
            before: apps.get_user_value('pipeline')?.print(true) ?? null,
            applied,
        });
    }
    settings.delay();
    apps.delay();
    try {
        if (!settings.set_string('bms-apps-state', JSON.stringify(changes)))
            throw new Error('Could not save the Blur My Shell restoration state.');
        if (!apps.set_value('pipeline', target))
            throw new Error('Could not apply Blur My Shell setting: applications/pipeline');
        settings.apply();
        apps.apply();
    } catch (error) {
        settings.revert();
        apps.revert();
        throw error;
    }
    Gio.Settings.sync();
}

// Undo applyBmsApps: restore only the values that still carry what we
// applied, leaving any later user change in place. Our pipeline entries stay
// in the pipelines dictionary, inert while unreferenced.
export function restoreBmsApps(settings) {
    const changes = readBmsAppsState(settings);
    // Without Blur My Shell its settings are gone too; only the record is cleared.
    if (changes.length && findBlurMyShellDir()) {
        const {apps} = loadBlurMyShell();
        for (const change of changes)
            restoreChange(apps, change);
    }
    if (!settings.set_string('bms-apps-state', ''))
        throw new Error('Could not clear the Blur My Shell restoration state.');
    // Flush dconf writes: short-lived processes exit without a main loop.
    Gio.Settings.sync();
}
