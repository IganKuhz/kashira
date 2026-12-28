import {effectiveBlurMethod} from './blur-method.js';
import {BLUR_METHOD} from './config.js';
import {applyBmsApps, findBlurMyShellDir} from './bms.js';
import {isExtensionEnabled} from './shell.js';

export function blurMethodChoices(nativeAvailable) {
    return nativeAvailable === true
        ? [BLUR_METHOD.BMS, BLUR_METHOD.GTK4] : [BLUR_METHOD.BMS];
}

export function blurPresetVisible(bmsState, method) {
    return bmsState === 'enabled' && method === BLUR_METHOD.BMS;
}

// Keep BMS scope narrow before enabling native blur, and remove native blur
// before expanding BMS. Restore the previous method if either step fails.
export function switchBlurMethod(settings, method, nativeAvailable, applyTheme, refresh, {
    active = isExtensionEnabled,
    hasBms = findBlurMyShellDir,
    applyBms = applyBmsApps,
} = {}) {
    if (nativeAvailable == null ||
        (method !== BLUR_METHOD.BMS && method !== BLUR_METHOD.GTK4) ||
        (method === BLUR_METHOD.GTK4 && !nativeAvailable))
        return false;
    const previous = settings.get_string('blur-method');
    if (previous === method) return false;
    const previousMethod = effectiveBlurMethod(settings, nativeAvailable);
    let updatedBms = false;
    let updatedCss = false;
    try {
        if (!settings.set_string('blur-method', method))
            throw new Error('The blur method could not be saved.');
        settings.apply();
        if (active()) {
            if (method === BLUR_METHOD.BMS)
                updatedCss = applyTheme(method);
            if (hasBms()) {
                applyBms(settings, method);
                updatedBms = true;
            }
            if (method === BLUR_METHOD.GTK4)
                updatedCss = applyTheme(method);
            if (updatedCss) refresh();
        }
    } catch (error) {
        settings.set_string('blur-method', previous);
        settings.apply();
        try {
            if (updatedBms) applyBms(settings, previousMethod);
            if (updatedCss && applyTheme(previousMethod)) refresh();
        } catch (restoreError) {
            console.error(`[Kashira] Blur method rollback: ${restoreError.message}`);
        }
        throw error;
    }
    return true;
}
