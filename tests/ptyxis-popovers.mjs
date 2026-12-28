import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk?version=4.0';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk?version=4.0';
import {buildThemeCss} from '../appearance.js';

Adw.init();
const dir = Gio.File.new_for_uri(import.meta.url).get_parent().get_parent();
const provider = new Gtk.CssProvider();
const diagnostics = [];
provider.connect('parsing-error', (_provider, _section, error) =>
    diagnostics.push(error.message));
Gtk.StyleContext.add_provider_for_display(Gdk.Display.get_default(), provider,
    Gtk.STYLE_PROVIDER_PRIORITY_USER + 1);
const profile = `
window.ptyxis-window {
    --popover-bg-color: rgb(40, 80, 120);
    --popover-fg-color: rgb(220, 230, 240);
}
contents { box-shadow: none; border-radius: 0; transition: none; }
`;
function assert(value, message) {
    if (!value) throw Error(message);
}
for (const dark of [false, true]) {
    Adw.StyleManager.get_default().set_color_scheme(
        dark ? Adw.ColorScheme.FORCE_DARK : Adw.ColorScheme.FORCE_LIGHT);
    provider.prefers_color_scheme = dark
        ? Gtk.InterfaceColorScheme.DARK : Gtk.InterfaceColorScheme.LIGHT;
    for (const solid of [false, true]) {
        for (const fullscreen of [false, true]) {
            for (const contrast of [false, true]) {
                provider.prefers_contrast = contrast
                    ? Gtk.InterfaceContrast.MORE : Gtk.InterfaceContrast.NO_PREFERENCE;
                for (const enabled of [true, false]) {
                    provider.load_from_string(buildThemeCss(dir, {
                        transparencyPreset: 'misty',
                        translucentPopovers: enabled,
                        nativeBlur: true,
                    }) + profile);
                    assert(!diagnostics.length, diagnostics.join('\n'));
                    const win = new Gtk.Window({css_classes: ['ptyxis-window']});
                    if (solid) win.add_css_class('solid-csd');
                    if (fullscreen) win.add_css_class('fullscreen');
                    const popup = new Gtk.Popover();
                    win.set_child(new Gtk.MenuButton({popover: popup}));
                    const contents = popup.get_first_child();
                    const snapshot = new Gtk.Snapshot();
                    snapshot.render_background(contents.get_style_context(), 0, 0, 25, 25);
                    const color = snapshot.to_node()?.get_color();
                    const expected = enabled && !contrast && !fullscreen ? (dark ? 0.88 : 0.80) : 1;
                    assert(color && Math.abs(color.alpha - expected) < 0.001,
                        `Ptyxis alpha: expected=${expected} actual=${color?.alpha} dark=${dark} solid=${solid} fullscreen=${fullscreen} contrast=${contrast} enabled=${enabled}`);
                    assert(Math.abs(color.red - 40 / 255) < 0.001 &&
                        Math.abs(color.green - 80 / 255) < 0.001 &&
                        Math.abs(color.blue - 120 / 255) < 0.001,
                    'Ptyxis popover must preserve the profile background');
                    win.destroy();
                }
            }
        }
    }
}
print('Ptyxis popovers preserve profile colors with configurable alpha, solid CSD, fullscreen and High Contrast');
