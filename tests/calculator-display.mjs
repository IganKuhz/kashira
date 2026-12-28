import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk?version=4.0';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk?version=4.0';
import {buildThemeCss} from '../appearance.js';

Adw.init();
const dir = Gio.File.new_for_uri(import.meta.url).get_parent().get_parent();
const provider = new Gtk.CssProvider();
const errors = [];
provider.connect('parsing-error', (_provider, section, error) =>
    errors.push(`${section.get_start_location().lines + 1}: ${error.message}`));
const win = new Gtk.Window();
const display = new Gtk.Box({css_classes: ['card', 'display-container']});
const history = new Gtk.ListBox({css_classes: ['history-view']});
display.append(history);
win.set_child(display);
const appProvider = new Gtk.CssProvider();
appProvider.load_from_string(`
    .history-view { background-color: shade(@card_bg_color, .95); }
    @media (prefers-color-scheme: dark) {
        .history-view { background-color: alpha(white, .05); }
    }
`);

function alpha(widget) {
    const snapshot = new Gtk.Snapshot();
    snapshot.render_background(widget.get_style_context(), 0, 0, 25, 25);
    return snapshot.to_node()?.get_color?.()?.alpha ?? 0;
}
function assert(value, message) {
    if (!value) throw Error(message);
}

Gtk.StyleContext.add_provider_for_display(Gdk.Display.get_default(), provider,
    Gtk.STYLE_PROVIDER_PRIORITY_USER + 1);
Gtk.StyleContext.add_provider_for_display(Gdk.Display.get_default(), appProvider,
    Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION);
const inspectionCss = '\nbox.card.display-container { border-radius: 0; box-shadow: none; background-image: none; transition: none; }';
provider.load_from_string(inspectionCss);
const nativeAlpha = alpha(display);
for (const dark of [false, true]) {
    provider.prefers_color_scheme = dark ? Gtk.InterfaceColorScheme.DARK : Gtk.InterfaceColorScheme.LIGHT;
    appProvider.prefers_color_scheme = provider.prefers_color_scheme;
    const nativeHistoryAlpha = alpha(history);
    for (const content of [false, true]) {
        const css = buildThemeCss(dir, {translucentContent: content});
        assert(!css.includes('mathdisplay textview {'), 'no transparent input overlay');
        assert(css.includes('window:not(.fullscreen) box.card.display-container'),
            'Calculator display card is independent of Content areas');
        assert(css.includes('window:not(.fullscreen) box.card.display-container .history-view'),
            'history uses the same card backing as the input');
        const contentIndex = css.indexOf('Optional translucent content areas');
        const calculatorIndex = css.indexOf('Calculator is exempt from Content areas');
        assert(content === contentIndex >= 0, 'content block matches Content areas option');
        assert(calculatorIndex > contentIndex, 'Calculator follows and overrides content rules');
        provider.prefers_contrast = Gtk.InterfaceContrast.NO_PREFERENCE;
        appProvider.prefers_contrast = Gtk.InterfaceContrast.NO_PREFERENCE;
        provider.load_from_string(css + inspectionCss);
        assert(!errors.length, errors.join('\n'));
        const expected = dark ? 0.70 : 0.65;
        assert(Math.abs(alpha(display) - expected) < 0.001,
            `display background: dark=${dark}, content=${content}, alpha=${alpha(display)}`);
        assert(alpha(history) < 0.001, 'history adds no second background');

        win.add_css_class('fullscreen');
        assert(Math.abs(alpha(display) - nativeAlpha) < 0.001, 'fullscreen keeps native card');
        assert(Math.abs(alpha(history) - nativeHistoryAlpha) < 0.001,
            'fullscreen keeps native history');
        win.remove_css_class('fullscreen');
        provider.prefers_contrast = Gtk.InterfaceContrast.MORE;
        appProvider.prefers_contrast = Gtk.InterfaceContrast.MORE;
        assert(Math.abs(alpha(display) - nativeAlpha) < 0.001, 'High Contrast keeps native card');
        assert(Math.abs(alpha(history) - nativeHistoryAlpha) < 0.001,
            'High Contrast keeps native history');
    }
}
print('Calculator is exempt from Content areas; history and input share 65% light / 70% dark, and fullscreen and High Contrast stay native');
