import Gio from 'gi://Gio';

// Prefer the compiled schema shipped with the extension so a Shell process
// that loaded an older schema cannot hide new keys. Falls back to the given
// settings source when the bundled schema cannot be loaded.
export function ownSettings(extensionDir, schemaId, fallback) {
    try {
        const dir = extensionDir.get_child('schemas');
        const source = Gio.SettingsSchemaSource.new_from_directory(
            dir.get_path(), Gio.SettingsSchemaSource.get_default(), false);
        const schema = source.lookup(schemaId, false);
        if (schema)
            return new Gio.Settings({settings_schema: schema});
    } catch (_) {
        // Fall back to the host's schema source.
    }
    return fallback();
}
