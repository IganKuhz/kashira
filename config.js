import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

export const SCHEMA_ID = 'org.gnome.shell.extensions.kashira';
export const BLUR_METHOD = Object.freeze({BMS: 'bms', GTK4: 'gtk'});

export function gtkThemeFile() {
    return Gio.File.new_for_path(GLib.build_filenamev(
        [GLib.get_user_config_dir(), 'kashira', 'gtk.css']));
}

export function gtkImportFile() {
    return Gio.File.new_for_path(GLib.build_filenamev(
        [GLib.get_user_config_dir(), 'gtk-4.0', 'gtk.css']));
}

export function flatpakStateFile() {
    return Gio.File.new_for_path(GLib.build_filenamev(
        [GLib.get_user_config_dir(), 'kashira', 'flatpak-state.json']));
}
