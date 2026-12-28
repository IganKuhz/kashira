import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk?version=4.0';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk?version=4.0';
import {buildThemeCss} from '../appearance.js';

Adw.init();
const dir = Gio.File.new_for_uri(import.meta.url).get_parent().get_parent();
const provider = new Gtk.CssProvider();
const appProvider = new Gtk.CssProvider();
const errors = [];
provider.connect('parsing-error', (_provider, section, error) =>
    errors.push(`${section.get_start_location().lines + 1}: ${error.message}`));

const win = new Gtk.Window();
const layout = new Gtk.Box({orientation: Gtk.Orientation.VERTICAL});
const card = new Gtk.Button({css_classes: ['card']});
const colored = new Gtk.Button({css_classes: ['card', 'colored']});
const boxed = new Gtk.ListBox({css_classes: ['boxed-list']});
const pane = new Gtk.Box({css_classes: ['content-pane']});
const paneCard = new Gtk.Button({css_classes: ['card']});
const menu = new Gtk.MenuButton({popover: new Gtk.Popover()});
const popoverCard = new Gtk.Button({css_classes: ['card']});
menu.get_popover().set_child(popoverCard);
pane.append(paneCard);
layout.append(card);
layout.append(colored);
layout.append(boxed);
layout.append(pane);
layout.append(menu);
win.set_child(layout);

const dialogWin = new Gtk.Window({css_classes: ['dialog']});
const dialogCard = new Gtk.Button({css_classes: ['card']});
dialogWin.set_child(dialogCard);

appProvider.load_from_string('.card.colored { background-color: rgb(10 20 30); }');
Gtk.StyleContext.add_provider_for_display(Gdk.Display.get_default(), provider,
    Gtk.STYLE_PROVIDER_PRIORITY_USER + 1);
Gtk.StyleContext.add_provider_for_display(Gdk.Display.get_default(), appProvider,
    Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION);

const inspectionCss = '\nwindow, box, list, button, popover, contents, .content-pane, .card { border-radius: 0; box-shadow: none; background-image: none; transition: none; outline: none; }\n';

function color(widget) {
    const snapshot = new Gtk.Snapshot();
    snapshot.render_background(widget.get_style_context(), 0, 0, 25, 25);
    const value = snapshot.to_node()?.get_color?.();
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
function mix(red, green, blue, alpha) {
    const mix = value => (value * 0.92 + 255 * 0.08) / 255;
    return {red: mix(red), green: mix(green), blue: mix(blue), alpha};
}
const windowCard = mix(34, 34, 38, 0.70);
const viewCard = mix(29, 29, 32, 0.70);
const popoverCardColor = mix(54, 54, 58, 0.70);
const lightCard = {red: 1, green: 1, blue: 1, alpha: 0.65};

function colors() {
    // Resolve the top-level windows first so GTK refreshes inherited CSS variables.
    color(win);
    color(dialogWin);
    return {
        win: color(card),
        list: color(boxed),
        pane: color(paneCard),
        dialog: color(dialogCard),
        popover: color(popoverCard),
        colored: color(colored),
    };
}
function baseline() {
    provider.load_from_string(inspectionCss);
    return colors();
}
function expectBaseline(options, label) {
    const native = baseline();
    const css = buildThemeCss(dir, options);
    provider.load_from_string(css + inspectionCss);
    assert(!errors.length, errors.join('\n'));
    const actual = colors();
    for (const key of ['win', 'list', 'pane', 'dialog', 'popover'])
        same(actual[key], native[key], `${label}: ${key} stays native`);
}

// Light mode uses a 65% card layer when surfaces are translucent.
Adw.StyleManager.get_default().set_color_scheme(Adw.ColorScheme.FORCE_LIGHT);
provider.prefers_color_scheme = Gtk.InterfaceColorScheme.LIGHT;
provider.prefers_contrast = Gtk.InterfaceContrast.NO_PREFERENCE;
expectBaseline({translucentWindow: false, translucentContent: false,
    translucentDialogs: false, translucentPopovers: false}, 'light all off');

provider.load_from_string(buildThemeCss(dir, {
    translucentWindow: true,
    translucentContent: true,
    translucentDialogs: true,
    translucentPopovers: true,
}) + inspectionCss);
assert(!errors.length, errors.join('\n'));
const lightOn = colors();
for (const key of ['win', 'list', 'pane', 'dialog', 'popover'])
    same(lightOn[key], lightCard, `light ${key} card`);

// High Contrast and fullscreen stay native.
Adw.StyleManager.get_default().set_color_scheme(Adw.ColorScheme.FORCE_DARK);
provider.prefers_color_scheme = Gtk.InterfaceColorScheme.DARK;
provider.prefers_contrast = Gtk.InterfaceContrast.MORE;
expectBaseline({translucentWindow: true, translucentContent: true,
    translucentDialogs: true, translucentPopovers: true}, 'High Contrast');

provider.prefers_contrast = Gtk.InterfaceContrast.NO_PREFERENCE;
win.add_css_class('fullscreen');
dialogWin.add_css_class('fullscreen');
expectBaseline({translucentWindow: true, translucentContent: true,
    translucentDialogs: true, translucentPopovers: true}, 'fullscreen');
win.remove_css_class('fullscreen');
dialogWin.remove_css_class('fullscreen');

// Turning every translucent surface off leaves semantic cards native.
expectBaseline({translucentWindow: false, translucentContent: false,
    translucentDialogs: false, translucentPopovers: false}, 'all off');

// Dark, normal contrast: each translucent context uses a 70% layer over its
// semantic base.
const generated = buildThemeCss(dir, {
    translucentWindow: true,
    translucentContent: false,
    translucentDialogs: false,
    translucentPopovers: false,
});
assert(generated.includes('--ag-card-window-bg: alpha(@card_bg_color, 0.65);'),
    'light window card layer uses 65%');
assert(generated.includes('--ag-card-window-bg: alpha(color-mix(in srgb, white 8%, @window_bg_color), 0.70);'),
    'dark window card layer uses 70% over window_bg_color');
assert(generated.includes('--ag-card-view-bg: @card_bg_color;'),
    'opaque content pane keeps native card token');
assert(generated.includes('--ag-card-dialog-bg: @card_bg_color;'),
    'opaque dialogs keep native card token');
assert(generated.includes('--ag-card-popover-bg: @card_bg_color;'),
    'opaque popovers keep native card token');

const opaque = baseline();
provider.load_from_string(generated + inspectionCss);
assert(!errors.length, errors.join('\n'));
const windowOnly = colors();
same(windowOnly.win, windowCard, 'window card');
same(windowOnly.list, windowCard, 'boxed list');
same(windowOnly.dialog, opaque.dialog, 'opaque dialog card stays native');
same(windowOnly.popover, opaque.popover, 'opaque popover card stays native');
assert(windowOnly.pane, 'content pane card has a background');
same(windowOnly.pane, opaque.pane, 'opaque content pane card stays native');

const allOnCss = buildThemeCss(dir, {
    translucentWindow: true,
    translucentContent: true,
    translucentDialogs: true,
    translucentPopovers: true,
});
assert(allOnCss.includes('--ag-card-view-bg: alpha(color-mix(in srgb, white 8%, @view_bg_color), 0.70);'),
    'dark content card layer uses view_bg_color');
assert(allOnCss.includes('--ag-card-dialog-bg: alpha(color-mix(in srgb, white 8%, @window_bg_color), 0.70);'),
    'dark dialog card layer uses window_bg_color');
assert(allOnCss.includes('--ag-card-popover-bg: alpha(color-mix(in srgb, white 8%, @popover_bg_color), 0.70);'),
    'dark popover card layer uses popover_bg_color');
provider.load_from_string(allOnCss + inspectionCss);
assert(!errors.length, errors.join('\n'));
const allOn = colors();
same(allOn.win, windowCard, 'window card with all surfaces on');
same(allOn.list, windowCard, 'boxed list with all surfaces on');
same(allOn.pane, viewCard, 'content pane card');
same(allOn.dialog, windowCard, 'dialog window card');
same(allOn.popover, popoverCardColor, 'popover card');
same(allOn.colored, {red: 10 / 255, green: 20 / 255, blue: 30 / 255, alpha: 1},
    'app-owned card background is preserved');

print('Semantic cards and boxed lists use 65% light / 70% dark layers across surfaces, with High Contrast and fullscreen native');
