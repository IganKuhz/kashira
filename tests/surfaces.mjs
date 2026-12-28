import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk?version=4.0';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk?version=4.0';
import {buildThemeCss} from '../appearance.js';

Adw.init();
const dir = Gio.File.new_for_uri(import.meta.url).get_parent().get_parent();
const provider = new Gtk.CssProvider();
const diagnostics = [];
provider.connect('parsing-error', (_provider, section, error) =>
    diagnostics.push(`${section.get_start_location().lines + 1}: ${error.message}`));
Gtk.StyleContext.add_provider_for_display(Gdk.Display.get_default(), provider,
    Gtk.STYLE_PROVIDER_PRIORITY_USER + 1);
const win = new Gtk.Window();
const dialog = new Gtk.Dialog();
const layout = new Gtk.Box();
const pane = new Gtk.Box({css_classes: ['content-pane']});
const sidebar = new Gtk.Box({css_classes: ['sidebar-pane']});
const toolbar = new Adw.ToolbarView({top_bar_style: Adw.ToolbarStyle.RAISED});
const menu = new Gtk.MenuButton({popover: new Gtk.Popover()});
toolbar.add_top_bar(new Adw.HeaderBar());
win.set_child(layout);
layout.append(toolbar);
layout.append(sidebar);
layout.append(pane);
pane.append(menu);
const raised = toolbar.get_first_child();
const popover = menu.get_popover().get_first_child();
function alpha(widget) {
    const snapshot = new Gtk.Snapshot();
    snapshot.render_background(widget.get_style_context(), 0, 0, 25, 25);
    return snapshot.to_node()?.get_color?.()?.alpha ?? 0;
}
function assert(value, message) {
    if (!value) throw Error(message);
}
let count = 0;
for (const dark of [false, true]) {
    for (const contrast of [false, true]) {
        provider.prefers_color_scheme = dark ? Gtk.InterfaceColorScheme.DARK : Gtk.InterfaceColorScheme.LIGHT;
        provider.prefers_contrast = contrast ? Gtk.InterfaceContrast.MORE : Gtk.InterfaceContrast.NO_PREFERENCE;
        for (let mask = 0; mask < 32; mask++) {
            const [window, bars, popovers, dialogs, content] =
                Array.from({length: 5}, (_, index) => Boolean(mask & (1 << index)));
            const css = buildThemeCss(dir, {
                transparencyPreset: 'misty',
                translucentContent: content,
                translucentWindow: window,
                translucentRaisedBars: bars,
                translucentPopovers: popovers,
                translucentDialogs: dialogs,
            });
            provider.load_from_string(css +
                '\nwindow, revealer, contents, .content-pane, .sidebar-pane { box-shadow: none; border-radius: 0; transition: none; }');
            assert(!diagnostics.length, diagnostics.join('\n'));
            const base = dark ? 0.88 : 0.80;
            const samples = [
                [win, window && !contrast ? base : 1],
                [raised, bars && !contrast ? (dark ? 0.91 : 0.85) : 1],
                [popover, popovers && !contrast ? base : 1],
                [dialog, dialogs && !contrast ? base : 1],
                [pane, content && !contrast ? (dark ? 0.55 : 0.60) : 1],
                [sidebar, contrast ? 1 : 0],
            ];
            for (const [widget, expected] of samples)
                assert(Math.abs(alpha(widget) - expected) < 0.001,
                    `${widget.get_css_name()} dark=${dark} contrast=${contrast} mask=${mask}: expected ${expected}, got ${alpha(widget)}`);
            count++;
        }
    }
}
const native = ['translucentWindow', 'translucentPopovers', 'translucentDialogs'];
for (let mask = 0; mask < 8; mask++) {
    const options = Object.fromEntries(native.map((key, index) => [key, Boolean(mask & (1 << index))]));
    const css = buildThemeCss(dir, {...options, nativeBlur: true});
    for (const [variable, enabled] of [
        ['window', options.translucentWindow],
        ['popover', options.translucentPopovers],
        ['dialog', options.translucentDialogs],
    ]) {
        assert(css.includes(`--ag-native-${variable}-blur: ${enabled ? 'blur(24px)' : 'none'};`),
            `native ${variable} flag, mask ${mask}`);
    }
    provider.load_from_string(css);
    assert(!diagnostics.length, diagnostics.join('\n'));
}
const css = buildThemeCss(dir, {nativeBlur: true, translucentContent: true});
assert(css.includes('window.ptyxis-window:not(.fullscreen)') &&
    css.includes('background-color: var(--ag-content-bg-color, @view_bg_color);'),
    'Ptyxis blur and file chooser content');
print(`${count} GTK surface combinations and eight native CSS combinations passed`);
