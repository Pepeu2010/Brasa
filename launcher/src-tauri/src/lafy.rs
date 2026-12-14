//! the Lafy Music radio's own settings, read and written by the launcher's Lafy Music
//! page: Local Music's folder, the YouTube links, the source Custom starts on, and the Spotify and
//! YouTube switches. Lafy Music (dukezaummm, from kunaiss's GTA 6 Custom Radio Station) keeps them
//! beside its plugin, in `plugins\lafy-custom-radio\` next to vodka.exe (`plugins\gta6-custom-radio\`
//! up to 1.3.2, moved over by [`migrate`] as the plugin does): `radio.ini`
//! (only the keys below change; every other line and comment stays), `youtube.txt` (one link a
//! line, `Name=link` names one; its `#` lines stay) and `state.ini` (`custom_source`, which the
//! plugin writes itself as the player switches sources).

use std::fs;
use std::path::{Path, PathBuf};

use anyhow::{Context, Result};
use serde::{Deserialize, Serialize};

/// The radio's data folder under vodka.exe's folder: VISE in `mods\` (the engine's mod loader
/// loads its ViceHook), and where it was before (VISE beside vodka.exe; before Lafy Music 1.3.3).
const DATA: &str = "mods\\plugins\\lafy-custom-radio";
const OLD_DATA: &[&str] = &["plugins\\lafy-custom-radio", "plugins\\gta6-custom-radio"];

/// The data folder of an older install (the player's songs, links and settings) becomes the new
/// one where that is not there yet: the launcher's page reads and writes the new one before the
/// game has run.
pub fn migrate(root: &Path) {
    let new = root.join(DATA);
    for old in OLD_DATA.iter().map(|o| root.join(o)) {
        if old.is_dir() && !new.exists() {
            let _ = new.parent().map(fs::create_dir_all);
            let _ = fs::rename(&old, &new);
        }
    }
}

/// Lafy Music's official releases (dukezaummm). The package does not carry it (no licence to
/// pass it on): the launcher brings the latest one to this PC from the author's own page, checked
/// against the SHA-256 GitHub gives for it, into [`STAGE`] (what goes into `mods\`, and its tag).
const LATEST: &str = "https://api.github.com/repos/dukezaummm/Lafy-Music/releases/latest";
const ASSET: &str = "Lafy-Music-source.zip";
pub const STAGE: &str = "lafy";
const TAG: &str = "versao.txt";

#[derive(Deserialize)]
struct Release {
    tag_name: String,
    assets: Vec<Asset>,
}

#[derive(Deserialize)]
struct Asset {
    name: String,
    browser_download_url: String,
    digest: Option<String>,
}

/// Brings [`STAGE`] to Lafy Music's latest release: its tag when it downloaded one, `None` when
/// the one there is the latest.
pub fn fetch(root: &Path) -> Result<Option<String>> {
    let stage = root.join(STAGE);
    let client = crate::updater::http_client(std::time::Duration::from_secs(180))?;
    let text = client.get(LATEST).send()?.error_for_status()?.text()?;
    let release: Release = serde_json::from_str(&text).context("ler a versão mais nova")?;
    let have = fs::read_to_string(stage.join(TAG)).unwrap_or_default();
    if have.trim() == release.tag_name && stage.join("mods").join("ViceHook.dll").is_file() {
        return Ok(None);
    }
    let asset = release.assets.iter().find(|a| a.name == ASSET).context("a versão não traz o Lafy-Music-source.zip")?;
    let want = asset.digest.as_deref().and_then(|d| d.strip_prefix("sha256:")).context("a versão não diz o SHA-256")?;
    anyhow::ensure!(crate::updater::allowed_update_url(&asset.browser_download_url), "endereço fora do GitHub");
    let bytes = client.get(&asset.browser_download_url).send()?.error_for_status()?.bytes()?;
    use sha2::{Digest, Sha256};
    let got: String = Sha256::digest(&bytes).iter().map(|b| format!("{b:02x}")).collect();
    anyhow::ensure!(got.eq_ignore_ascii_case(want), "o arquivo baixado não confere com o SHA-256 da página oficial");
    let new = root.join("lafy.novo");
    let _ = fs::remove_dir_all(&new);
    unpack(&bytes, &new.join("mods"))?;
    fs::write(new.join(TAG), &release.tag_name)?;
    let _ = fs::remove_dir_all(&stage);
    fs::rename(&new, &stage).context("trocar a pasta lafy")?;
    Ok(Some(release.tag_name))
}

/// The release's `mod\emulador\` (ViceHook and VISE) and `mod\mods\` (the radio's plugin and
/// data), laid out in `to` as they go into `mods\`.
fn unpack(zip: &[u8], to: &Path) -> Result<()> {
    let mut zip = zip::ZipArchive::new(std::io::Cursor::new(zip)).context("abrir o zip do Lafy Music")?;
    for i in 0..zip.len() {
        let mut entry = zip.by_index(i)?;
        // (`enclosed_name`: never a path out of `to`.)
        let Some(path) = entry.enclosed_name() else { continue };
        let Ok(rel) = path.strip_prefix("mod/emulador").or_else(|_| path.strip_prefix("mod/mods")) else {
            continue;
        };
        if entry.is_dir() || rel.as_os_str().is_empty() {
            continue;
        }
        let out = to.join(rel);
        fs::create_dir_all(out.parent().unwrap_or(to))?;
        std::io::copy(&mut entry, &mut fs::File::create(&out)?)?;
    }
    anyhow::ensure!(
        to.join("ViceHook.dll").is_file() && to.join("plugins").join("vise-luau.asi").is_file(),
        "o zip do Lafy Music não tem o ViceHook e o plugin onde deviam estar"
    );
    Ok(())
}

#[derive(Clone, Debug, Default, Deserialize, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LafySettings {
    /// The package carries Lafy Music (`lafy\` beside vodka.exe): the option can put it in.
    pub available: bool,
    /// Its data folder is there (it was put in at least once).
    pub installed: bool,
    pub data_dir: String,
    /// Local Music's folder; empty: `music\` in the data folder ([`LafySettings::default_music_dir`]).
    pub music_dir: String,
    pub default_music_dir: String,
    /// The YouTube links, one a line (`Name=link` or a link).
    pub links: String,
    /// The source Custom starts on: empty (the last one played), `Local Music`, `Spotify`, or a
    /// named link's name.
    pub start: String,
    pub spotify: bool,
    pub spotify_launch: bool,
    pub youtube_auto_download: bool,
}

fn data_dir(root: &Path) -> PathBuf {
    migrate(root);
    root.join(DATA)
}

/// The value of `key` in an ini text (`key=value`, case ignored, `;` lines skipped), if set.
fn ini_get(text: &str, key: &str) -> Option<String> {
    text.lines().find_map(|line| {
        let line = line.trim();
        if line.starts_with(';') || line.starts_with('#') {
            return None;
        }
        let (k, v) = line.split_once('=')?;
        k.trim().eq_ignore_ascii_case(key).then(|| v.trim().trim_matches('"').to_owned())
    })
}

/// `text` with `key` set to `value`: its line replaced in place, or one added at the end.
fn ini_set(text: &str, key: &str, value: &str) -> String {
    let newline = if text.contains("\r\n") { "\r\n" } else { "\n" };
    let mut found = false;
    let mut out: Vec<String> = text
        .lines()
        .map(|line| {
            let t = line.trim();
            let hit = !t.starts_with(';')
                && !t.starts_with('#')
                && t.split_once('=').is_some_and(|(k, _)| k.trim().eq_ignore_ascii_case(key));
            if hit && !found {
                found = true;
                format!("{key}={value}")
            } else {
                line.to_owned()
            }
        })
        .collect();
    if !found {
        out.push(format!("{key}={value}"));
    }
    let mut joined = out.join(newline);
    joined.push_str(newline);
    joined
}

fn flag(text: &str, key: &str, default: bool) -> bool {
    ini_get(text, key).map_or(default, |v| v.trim() != "0")
}

/// The links of a `youtube.txt` (its lines that are neither empty nor `#`).
fn links_of(text: &str) -> String {
    text.lines()
        .map(str::trim)
        .filter(|l| !l.is_empty() && !l.starts_with('#'))
        .collect::<Vec<_>>()
        .join("\n")
}

/// A `youtube.txt` with the `#` lines of `old` (its explanation) and `links`, one a line.
fn youtube_text(old: &str, links: &str) -> String {
    let mut out: Vec<String> = old.lines().filter(|l| l.trim_start().starts_with('#')).map(str::to_owned).collect();
    if out.is_empty() {
        out.push("# YouTube / YouTube Music links, one a line (a playlist, an album or a video). Name=link names one.".into());
    }
    out.push(String::new());
    out.extend(links.lines().map(str::trim).filter(|l| !l.is_empty()).map(clean_link));
    out.join("\r\n") + "\r\n"
}

/// A YouTube link as the Lafy's yt-dlp reads it whole. A song opened from a playlist
/// (`watch?v=…&list=…`, what the browser's address bar gives) becomes the playlist's own link, and
/// what got stuck to the end of the playlist's id goes: on 12/12 a `…aQ9~` made yt-dlp find "1
/// song(s)" and the radio played that one song over and over. A mix (`list=RD…`) is no real
/// playlist and stays as it is, as does any line that is not a YouTube link with a `list=`.
fn clean_link(line: &str) -> String {
    let line = line.trim();
    // `Name=https://…`: a name is what comes before the first `=`, when a link follows it.
    let (name, url) = match line.find('=') {
        Some(i) if !line[..i].contains("://") && line[i + 1..].trim_start().starts_with("http") => {
            (Some(line[..i].trim()), line[i + 1..].trim())
        }
        _ => (None, line),
    };
    let lower = url.to_ascii_lowercase();
    if !(lower.contains("youtube.com/") || lower.contains("youtu.be/")) {
        return line.to_owned();
    }
    let Some(query) = url.split_once('?').map(|(_, q)| q) else {
        return line.to_owned();
    };
    let Some(raw) = query.split(['&', '#']).find_map(|p| p.strip_prefix("list=")) else {
        return line.to_owned();
    };
    let id: String = raw.chars().take_while(|c| c.is_ascii_alphanumeric() || *c == '_' || *c == '-').collect();
    if id.is_empty() || id.starts_with("RD") {
        return line.to_owned();
    }
    let host = if lower.contains("music.youtube.com/") { "music.youtube.com" } else { "www.youtube.com" };
    let link = format!("https://{host}/playlist?list={id}");
    match name {
        Some(n) => format!("{n}={link}"),
        None => link,
    }
}

pub fn load(root: &Path) -> Result<LafySettings> {
    let dir = data_dir(root);
    let ini = fs::read_to_string(dir.join("radio.ini")).unwrap_or_default();
    let youtube = fs::read_to_string(dir.join("youtube.txt")).unwrap_or_default();
    let state = fs::read_to_string(dir.join("state.ini")).unwrap_or_default();
    Ok(LafySettings {
        // The launcher downloads it when the option is on.
        available: true,
        installed: dir.join("radio.ini").is_file(),
        data_dir: dir.display().to_string(),
        music_dir: ini_get(&ini, "music_dir").unwrap_or_default(),
        default_music_dir: dir.join("music").display().to_string(),
        links: links_of(&youtube),
        start: ini_get(&state, "custom_source").unwrap_or_default(),
        spotify: flag(&ini, "spotify", true),
        spotify_launch: flag(&ini, "spotify_launch", true),
        youtube_auto_download: flag(&ini, "youtube_auto_download", true),
    })
}

/// Writes `s` into the radio's files, putting the package's defaults in first where the data folder
/// is not there yet; what is there afterwards.
pub fn save(root: &Path, s: &LafySettings) -> Result<LafySettings> {
    let dir = data_dir(root);
    if !dir.join("radio.ini").is_file() {
        let defaults = root.join(STAGE).join(DATA);
        anyhow::ensure!(defaults.is_dir(), "o Lafy Music ainda não foi baixado: deixe a opção ligada e abra o jogo uma vez");
        crate::process::copy_missing(&defaults, &dir).context("copiar os arquivos do Lafy Music")?;
    }
    let ini_path = dir.join("radio.ini");
    let mut ini = fs::read_to_string(&ini_path).unwrap_or_default();
    ini = ini_set(&ini, "music_dir", s.music_dir.trim());
    ini = ini_set(&ini, "spotify", if s.spotify { "1" } else { "0" });
    ini = ini_set(&ini, "spotify_launch", if s.spotify_launch { "1" } else { "0" });
    ini = ini_set(&ini, "youtube_auto_download", if s.youtube_auto_download { "1" } else { "0" });
    fs::write(&ini_path, ini).context("gravar o radio.ini")?;
    let yt_path = dir.join("youtube.txt");
    let old = fs::read_to_string(&yt_path).unwrap_or_default();
    fs::write(&yt_path, youtube_text(&old, &s.links)).context("gravar o youtube.txt")?;
    if !s.start.trim().is_empty() {
        let state_path = dir.join("state.ini");
        let state = fs::read_to_string(&state_path)
            .unwrap_or_else(|_| "; GTA6 Custom Radio state (written by the plugin)\r\n".into());
        fs::write(&state_path, ini_set(&state, "custom_source", s.start.trim())).context("gravar o state.ini")?;
    }
    if !s.music_dir.trim().is_empty() {
        let _ = fs::create_dir_all(s.music_dir.trim());
    }
    load(root)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ini_keys_change_in_place_and_comments_stay() {
        let text = "; comment\r\nspotify=1\r\n; music_dir=old comment\r\nvolume=90\r\n";
        let out = ini_set(text, "spotify", "0");
        assert_eq!(out, "; comment\r\nspotify=0\r\n; music_dir=old comment\r\nvolume=90\r\n");
        let out = ini_set(&out, "music_dir", "D:\\Músicas");
        assert!(out.ends_with("volume=90\r\nmusic_dir=D:\\Músicas\r\n"));
        assert_eq!(ini_get(&out, "MUSIC_DIR").as_deref(), Some("D:\\Músicas"));
        assert!(!flag(&out, "spotify", true));
        assert!(flag(&out, "spotify_launch", true));
    }

    #[test]
    fn youtube_links_keep_the_explanation() {
        let old = "# one link a line\n# Name=link\n\nhttps://a\n";
        assert_eq!(links_of(old), "https://a");
        let new = youtube_text(old, "Chill=https://b\n\n https://c ");
        assert_eq!(new, "# one link a line\r\n# Name=link\r\n\r\nChill=https://b\r\nhttps://c\r\n");
        assert_eq!(links_of(&new), "Chill=https://b\nhttps://c");
    }

    #[test]
    fn playlist_links_become_the_playlist() {
        // The link of 12/12: a song opened from a playlist, with a `~` stuck to the playlist's id.
        assert_eq!(
            clean_link("https://www.youtube.com/watch?v=oY0GAfmtWgo&list=PL_xi2HDqqkUk-XPx_XHgwO6W3eUnA2aQ9~"),
            "https://www.youtube.com/playlist?list=PL_xi2HDqqkUk-XPx_XHgwO6W3eUnA2aQ9"
        );
        assert_eq!(
            clean_link(" Funk=https://music.youtube.com/watch?v=a1&list=OLAK5uy_abc-123&si=zz "),
            "Funk=https://music.youtube.com/playlist?list=OLAK5uy_abc-123"
        );
        assert_eq!(clean_link("https://youtu.be/abc?list=PLxyz12345"), "https://www.youtube.com/playlist?list=PLxyz12345");
        assert_eq!(
            clean_link("https://www.youtube.com/playlist?list=PLabc123"),
            "https://www.youtube.com/playlist?list=PLabc123"
        );
        // A mix, a lone video and what is not YouTube stay as they are.
        let mix = "https://www.youtube.com/watch?v=abc&list=RDabc&start_radio=1";
        assert_eq!(clean_link(mix), mix);
        assert_eq!(clean_link("Rock=https://www.youtube.com/watch?v=abc"), "Rock=https://www.youtube.com/watch?v=abc");
        assert_eq!(clean_link("https://example.com/?list=PLx"), "https://example.com/?list=PLx");
        let text = youtube_text("# x\n", "https://www.youtube.com/watch?v=v1&list=PLgood_id~");
        assert_eq!(links_of(&text), "https://www.youtube.com/playlist?list=PLgood_id");
    }

    #[test]
    fn the_release_unpacks_as_it_goes_into_mods() {
        use std::io::Write;
        let mut buf = std::io::Cursor::new(Vec::new());
        let mut z = zip::ZipWriter::new(&mut buf);
        let o = zip::write::SimpleFileOptions::default();
        for (name, data) in [
            ("mod/emulador/ViceHook.dll", "hook"),
            ("mod/emulador/profiles/natives.json", "{}"),
            ("mod/mods/plugins/vise-luau.asi", "lafy"),
            ("mod/mods/plugins/lafy-custom-radio/logo.png", "png"),
            ("src/plugin.cpp", "code"),
            ("mod/../../evil.dll", "no"),
        ] {
            z.start_file(name, o).unwrap();
            z.write_all(data.as_bytes()).unwrap();
        }
        z.finish().unwrap();
        let temp = tempfile::tempdir().unwrap();
        let to = temp.path().join("out");
        unpack(buf.get_ref(), &to).unwrap();
        assert_eq!(fs::read_to_string(to.join("ViceHook.dll")).unwrap(), "hook");
        assert!(to.join("profiles").join("natives.json").is_file());
        assert!(to.join("plugins").join("lafy-custom-radio").join("logo.png").is_file());
        assert!(!to.join("src").exists() && !temp.path().join("evil.dll").exists());
        // A zip without the hook is refused.
        let mut empty = std::io::Cursor::new(Vec::new());
        zip::ZipWriter::new(&mut empty).finish().unwrap();
        assert!(unpack(empty.get_ref(), &temp.path().join("vazio")).is_err());
    }

    #[test]
    fn save_puts_the_defaults_in_then_the_choices() {
        let temp = tempfile::tempdir().unwrap();
        let root = temp.path();
        let defaults = root.join(STAGE).join(DATA);
        fs::create_dir_all(defaults.join("music")).unwrap();
        fs::write(defaults.join("radio.ini"), "; settings\r\nspotify=1\r\nyoutube_auto_download=1\r\n").unwrap();
        fs::write(defaults.join("youtube.txt"), "# links\r\n").unwrap();
        let before = load(root).unwrap();
        assert!(before.available && !before.installed);
        let mut s = before.clone();
        s.music_dir = root.join("minhas").display().to_string();
        s.links = "Rock=https://x".into();
        s.start = "Local Music".into();
        s.spotify = false;
        s.youtube_auto_download = false;
        let after = save(root, &s).unwrap();
        assert!(after.installed);
        assert_eq!(after.music_dir, s.music_dir);
        assert_eq!(after.links, "Rock=https://x");
        assert_eq!(after.start, "Local Music");
        assert!(!after.spotify && !after.youtube_auto_download && after.spotify_launch);
        assert!(root.join("minhas").is_dir());
        // The package's own files are not touched.
        assert_eq!(fs::read_to_string(defaults.join("youtube.txt")).unwrap(), "# links\r\n");
    }
}
