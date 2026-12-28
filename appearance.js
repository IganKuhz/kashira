import {readText} from './files.js';

export const TRANSPARENCY_PRESETS = [
    {id: 'clear', label: 'Clear', opacity: '0.75', raised: '0.80', darkOpacity: '0.84', darkRaised: '0.88', contentOpacity: '0.55', darkContentOpacity: '0.50'},
    {id: 'misty', label: 'Misty', opacity: '0.80', raised: '0.85', darkOpacity: '0.88', darkRaised: '0.91', contentOpacity: '0.60', darkContentOpacity: '0.55'},
    {id: 'clouded', label: 'Clouded', opacity: '0.85', raised: '0.90', darkOpacity: '0.92', darkRaised: '0.94', contentOpacity: '0.65', darkContentOpacity: '0.60'},
];

export const DEFAULT_TRANSPARENCY_PRESET = 'misty';
const CALCULATOR_DISPLAY_OPACITY = {light: '0.65', dark: '0.70'};
const CARD_OPACITY = {light: '0.65', dark: '0.70'};

export function getTransparencyPreset(id) {
    return TRANSPARENCY_PRESETS.find(preset => preset.id === id)
        ?? TRANSPARENCY_PRESETS.find(preset => preset.id === DEFAULT_TRANSPARENCY_PRESET);
}

export function readThemeOptions(settings) {
    return {
        accentTint: settings.get_boolean('accent-tint'),
        translucentContent: settings.get_boolean('translucent-content'),
        transparencyPreset: settings.get_string('transparency-preset'),
        translucentWindow: settings.get_boolean('translucent-window'),
        translucentRaisedBars: settings.get_boolean('translucent-raised-bars'),
        translucentPopovers: settings.get_boolean('translucent-popovers'),
        translucentDialogs: settings.get_boolean('translucent-dialogs'),
    };
}

function transparencyCss(preset, {window, raisedBars, popovers, dialogs, content}) {
    const card = (enabled, color, opacity) =>
        enabled ? `alpha(${color}, ${opacity})` : '@card_bg_color';
    const cardWindow = base => `color-mix(in srgb, white 8%, ${base})`;
    return [
        '',
        `/* Transparency preset: ${preset.label} */`,
        ':root {',
        `    --ag-opacity-window: ${window ? preset.opacity : 1};`,
        `    --ag-opacity-dialog: ${dialogs ? preset.opacity : 1};`,
        `    --ag-opacity-popover: ${popovers ? preset.opacity : 1};`,
        `    --ag-opacity-raised: ${raisedBars ? preset.raised : 1};`,
        `    --ag-opacity-properties: ${dialogs ? preset.opacity : 1};`,
        `    --ag-opacity-content: ${preset.contentOpacity};`,
        `    --ag-card-window-bg: ${card(window, '@card_bg_color', CARD_OPACITY.light)};`,
        `    --ag-card-view-bg: ${card(content, '@card_bg_color', CARD_OPACITY.light)};`,
        `    --ag-card-dialog-bg: ${card(dialogs, '@card_bg_color', CARD_OPACITY.light)};`,
        `    --ag-card-popover-bg: ${card(popovers, '@card_bg_color', CARD_OPACITY.light)};`,
        '}',
        '/* Dark surfaces need slightly more opacity to match the perceived contrast of light mode. */',
        '@media (prefers-color-scheme: dark) {',
        '    :root {',
        `        --ag-opacity-window: ${window ? preset.darkOpacity : 1};`,
        `        --ag-opacity-dialog: ${dialogs ? preset.darkOpacity : 1};`,
        `        --ag-opacity-popover: ${popovers ? preset.darkOpacity : 1};`,
        `        --ag-opacity-raised: ${raisedBars ? preset.darkRaised : 1};`,
        `        --ag-opacity-properties: ${dialogs ? preset.darkOpacity : 1};`,
        `        --ag-opacity-content: ${preset.darkContentOpacity};`,
        `        --ag-card-window-bg: ${card(window, cardWindow('@window_bg_color'), CARD_OPACITY.dark)};`,
        `        --ag-card-view-bg: ${card(content, cardWindow('@view_bg_color'), CARD_OPACITY.dark)};`,
        `        --ag-card-dialog-bg: ${card(dialogs, cardWindow('@window_bg_color'), CARD_OPACITY.dark)};`,
        `        --ag-card-popover-bg: ${card(popovers, cardWindow('@popover_bg_color'), CARD_OPACITY.dark)};`,
        '    }',
        '}',
        '',
    ].join('\n');
}

export function buildThemeCss(extensionDir, {
    accentTint = false,
    translucentContent = false,
    transparencyPreset = DEFAULT_TRANSPARENCY_PRESET,
    translucentWindow = true,
    translucentRaisedBars = true,
    translucentPopovers = true,
    translucentDialogs = true,
    nativeBlur = false,
} = {}) {
    const themes = extensionDir.get_child('themes');
    let css = readText(themes.get_child('gtk4.css')).text;
    if (accentTint)
        css += readText(themes.get_child('accent-gtk4.css')).text;
    css += transparencyCss(getTransparencyPreset(transparencyPreset), {
        window: translucentWindow,
        raisedBars: translucentRaisedBars,
        popovers: translucentPopovers,
        dialogs: translucentDialogs,
        content: translucentContent,
    });
    if (translucentContent) {
        css += [
            '',
            '/* Optional translucent content areas using the active preset. */',
            '@media (prefers-contrast: no-preference) {',
            '    :root {',
            '        --ag-content-bg-color: alpha(@view_bg_color, var(--ag-opacity-content));',
            '    }',
            '}',
            '',
        ].join('\n');
    }
    css += [
        '',
        '/* Calculator is exempt from Content areas: one backing for history and input. */',
        '@media (prefers-contrast: no-preference) {',
        '    window:not(.fullscreen) box.card.display-container {',
        `        background-color: alpha(@view_bg_color, ${CALCULATOR_DISPLAY_OPACITY.light});`,
        '    }',
        '    window:not(.fullscreen) box.card.display-container .history-view {',
        '        background-color: transparent;',
        '    }',
        '}',
        '@media (prefers-contrast: no-preference) and (prefers-color-scheme: dark) {',
        '    window:not(.fullscreen) box.card.display-container {',
        `        background-color: alpha(@view_bg_color, ${CALCULATOR_DISPLAY_OPACITY.dark});`,
        '    }',
        '}',
        '',
    ].join('\n');
    if (nativeBlur) {
        const blur = enabled => enabled ? 'blur(24px)' : 'none';
        css += [
            '',
            ':root {',
            `    --ag-native-window-blur: ${blur(translucentWindow)};`,
            `    --ag-native-popover-blur: ${blur(translucentPopovers)};`,
            `    --ag-native-dialog-blur: ${blur(translucentDialogs)};`,
            '}',
            '',
        ].join('\n');
        css += readText(themes.get_child('native-blur.css')).text;
    }
    return css;
}
