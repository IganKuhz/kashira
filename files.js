// File I/O helpers adapted from Iridescence by pakovm (GPL-3.0).
import Gio from 'gi://Gio';

function decodeUtf8(bytes) {
    const bom = bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf;
    // GJS strips the BOM even with ignoreBOM; retain it explicitly for user files.
    return (bom ? '\uFEFF' : '') + new TextDecoder('utf-8', {fatal: true}).decode(bom ? bytes.subarray(3) : bytes);
}

export function readText(file) {
    try {
        const [, bytes, etag] = file.load_contents(null);
        return {text: decodeUtf8(bytes), etag};
    } catch (error) {
        if (error.matches?.(Gio.IOErrorEnum, Gio.IOErrorEnum.NOT_FOUND))
            return {text: '', etag: null};
        throw error;
    }
}

// Refuse anything that is not a regular file or a missing one, without following symlinks.
export function refuseNonRegular(file, message = `Refusing non-regular file: ${file.get_path()}`) {
    const type = file.query_file_type(Gio.FileQueryInfoFlags.NOFOLLOW_SYMLINKS, null);
    if (type !== Gio.FileType.REGULAR && type !== Gio.FileType.UNKNOWN)
        throw new Error(message);
}

export function writeText(file, text, etag = null) {
    const parent = file.get_parent();
    if (!parent.query_exists(null))
        parent.make_directory_with_parents(null);
    const flags = Gio.FileCreateFlags.PRIVATE | Gio.FileCreateFlags.REPLACE_DESTINATION;
    if (text.length)
        file.replace_contents(new TextEncoder().encode(text), etag, false, flags, null);
    else
        file.replace(etag, false, flags, null).close(null);
}
