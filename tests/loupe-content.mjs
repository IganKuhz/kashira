import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk?version=4.0';
import Gio from 'gi://Gio';
import GObject from 'gi://GObject';
import Gtk from 'gi://Gtk?version=4.0';
import {buildThemeCss} from '../appearance.js';
Adw.init();
const dir = Gio.File.new_for_uri(import.meta.url).get_parent().get_parent();
const provider = new Gtk.CssProvider();
const nativeProvider = new Gtk.CssProvider();
const diagnostics = [];
provider.connect('parsing-error', (_provider, _section, error) =>
    diagnostics.push(error.message));
const ImageView = GObject.registerClass({
    GTypeName: 'KashiraTestLoupeImageView',
}, class ImageView extends Gtk.Widget {
    _init() {
        super._init();
    }
});
ImageView.set_css_name('imageview');
const win = new Gtk.Window();
const layout = new Gtk.Box({orientation: Gtk.Orientation.VERTICAL});
const imageView = new ImageView();
const reference = new Gtk.Box({css_classes: ['content-reference']});
layout.append(imageView);
layout.append(reference);
win.set_child(layout);
const inspectionCss = `
imageview { border-radius: 0; box-shadow: none; }
.content-reference { background-color: @view_bg_color; }
`;
nativeProvider.load_from_string(`
imageview { background-color: #fafafb; }
@media (prefers-color-scheme: dark) {
    imageview { background-color: #222226; }
}
`);
Gtk.StyleContext.add_provider_for_display(Gdk.Display.get_default(), nativeProvider,
    Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION);
Gtk.StyleContext.add_provider_for_display(Gdk.Display.get_default(), provider,
    Gtk.STYLE_PROVIDER_PRIORITY_USER + 1);
function color(widget) {
    const snapshot = new Gtk.Snapshot();
    snapshot.render_background(widget.get_style_context(), 0, 0, 25, 25);
    const value = snapshot.to_node()?.get_color();
    return value ? {red: value.red, green: value.green, blue: value.blue, alpha: value.alpha} : null;
}
function assert(value, message) {
    if (!value) throw Error(message);
}
function same(actual, expected, message) {
    assert(actual && expected, `${message}: missing color`);
    for (const channel of ['red', 'green', 'blue', 'alpha'])
        assert(Math.abs(actual[channel] - expected[channel]) < 0.005,
            `${message}: ${channel} expected ${expected[channel]}, got ${actual[channel]}`);
}
const nativeCanvas = dark => dark
    ? {red: 34 / 255, green: 34 / 255, blue: 38 / 255, alpha: 1}
    : {red: 250 / 255, green: 250 / 255, blue: 251 / 255, alpha: 1};
for (const dark of [false, true]) {
    Adw.StyleManager.get_default().set_color_scheme(
        dark ? Adw.ColorScheme.FORCE_DARK : Adw.ColorScheme.FORCE_LIGHT);
    const scheme = dark ? Gtk.InterfaceColorScheme.DARK : Gtk.InterfaceColorScheme.LIGHT;
    provider.prefers_color_scheme = scheme;
    nativeProvider.prefers_color_scheme = scheme;
    provider.prefers_contrast = Gtk.InterfaceContrast.NO_PREFERENCE;
    for (const enabled of [true, false]) {
        provider.load_from_string(buildThemeCss(dir, {
            transparencyPreset: 'misty',
            translucentWindow: true,
            translucentContent: enabled,
        }) + inspectionCss);
        assert(!diagnostics.length, diagnostics.join('\n'));
        color(win);
        const view = color(reference);
        const expected = {...view, alpha: enabled ? (dark ? 0.55 : 0.60) : 1};
        same(color(imageView), expected,
            `Loupe canvas dark=${dark} content=${enabled}`);
    }
    provider.load_from_string(buildThemeCss(dir, {
        transparencyPreset: 'misty',
        translucentWindow: true,
        translucentContent: true,
    }) + inspectionCss);
    assert(!diagnostics.length, diagnostics.join('\n'));
    win.add_css_class('fullscreen');
    same(color(imageView), nativeCanvas(dark), 'Loupe fullscreen keeps native canvas');
    win.remove_css_class('fullscreen');
    provider.prefers_contrast = Gtk.InterfaceContrast.MORE;
    same(color(imageView), nativeCanvas(dark), 'Loupe High Contrast keeps native canvas');
    provider.prefers_contrast = Gtk.InterfaceContrast.NO_PREFERENCE;
}
print('Loupe canvas follows content areas and keeps native fullscreen and High Contrast surfaces');
