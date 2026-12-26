import {readText} from './files.js';

export const TRANSPARENCY_PRESETS = [
    {id: 'clear', label: 'Clear', opacity: '0.75', raised: '0.80', darkOpacity: '0.84', darkRaised: '0.88'},
    {id: 'misty', label: 'Misty', opacity: '0.80', raised: '0.85', darkOpacity: '0.88', darkRaised: '0.91'},
    {id: 'clouded', label: 'Clouded', opacity: '0.85', raised: '0.90', darkOpacity: '0.92', darkRaised: '0.94'},
];

export const DEFAULT_TRANSPARENCY_PRESET = 'misty';

export function getTransparencyPreset(id) {
    return TRANSPARENCY_PRESETS.find(preset => preset.id === id)
        ?? TRANSPARENCY_PRESETS.find(preset => preset.id === DEFAULT_TRANSPARENCY_PRESET);
}

function transparencyCss(preset) {
    return [
        '',
        `/* Transparency preset: ${preset.label} — light ${preset.opacity} surfaces, ${preset.raised} raised bars; dark ${preset.darkOpacity} surfaces, ${preset.darkRaised} raised bars */`,
        ':root {',
        `    --ag-opacity-window: ${preset.opacity};`,
        `    --ag-opacity-dialog: ${preset.opacity};`,
        `    --ag-opacity-popover: ${preset.opacity};`,
        `    --ag-opacity-raised: ${preset.raised};`,
        `    --ag-opacity-properties: ${preset.opacity};`,
        '}',
        '/* Dark surfaces need slightly more opacity to match the perceived contrast of light mode. */',
        '@media (prefers-color-scheme: dark) {',
        '    :root {',
        `        --ag-opacity-window: ${preset.darkOpacity};`,
        `        --ag-opacity-dialog: ${preset.darkOpacity};`,
        `        --ag-opacity-popover: ${preset.darkOpacity};`,
        `        --ag-opacity-raised: ${preset.darkRaised};`,
        `        --ag-opacity-properties: ${preset.darkOpacity};`,
        '    }',
        '}',
        '',
    ].join('\n');
}

export function buildThemeCss(extensionDir, {
    accentTint = false,
    transparencyPreset = DEFAULT_TRANSPARENCY_PRESET,
} = {}) {
    const themes = extensionDir.get_child('themes');
    let css = readText(themes.get_child('gtk4.css')).text;
    if (accentTint)
        css += readText(themes.get_child('accent-gtk4.css')).text;
    css += transparencyCss(getTransparencyPreset(transparencyPreset));
    return css;
}
