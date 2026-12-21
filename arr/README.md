# Arr stack: movies, shows, Chinese, anime

Finds, downloads, renames and subtitles movies and shows, and sorts them into Jellyfin libraries for Western movies, Western shows, Chinese-language movies and shows (Mandarin and Cantonese), and anime.

| App | What it does | Runs on | Address |
|---|---|---|---|
| Radarr | Movies: keeps the list, picks releases, renames and files them | Docker VM 103 | `http://<radarr-ip>:7878` |
| Sonarr | Shows and anime: same job for series | Docker VM 103 | `http://<sonarr-ip>:8989` |
| Prowlarr | Manages indexers in one place and pushes them to Radarr and Sonarr | Docker VM 103 | `http://<prowlarr-ip>:9696` |
| qBittorrent | Download client | Docker VM 103 | `http://<qbittorrent-ip>:8081` |
| Bazarr | Fetches English and Chinese subtitles | Docker VM 103 | `http://<bazarr-ip>:6767` |
| Seerr | Request page for the family (has a Chinese interface) | Docker VM 103 | `http://<seerr-ip>:5055` |
| Jellyfin | Plays it all | LXC 104 (already there) | `http://<jellyfin-ip>:8096` |
| TrueNAS | Holds the files | VM 105 | `<truenas-ip>` |

Swap each `<...-ip>` for that machine's address on your network. The real addresses are kept out of this public repo.

Each app has its own static IP on the home LAN (a Docker macvlan network); set them in `.env`. Pick addresses outside the router's DHCP pool, and add them to the router's list so nothing else takes them. The Docker VM itself can't open these addresses (a macvlan limit), but every other machine can.

qBittorrent's web UI stays on 8081, as it was when it shared the VM's address with the touchscreen page.

Only download things you have the right to. That covers your own disc rips, public domain and Creative Commons films, and whatever your indexer or Usenet provider is licensed to give you. Nothing in here points at any particular source.

## How the split works

One Radarr and one Sonarr. Each kind of content gets its own **root folder**, **quality profile** and **tag**, rather than its own app instance. That's one place to manage indexers and downloads, and Seerr can still send each request to the right place.

| Jellyfin library | Folder | Managed by | Profile | Tag |
|---|---|---|---|---|
| Movies | `/data/media/movies` | Radarr | `Western` | |
| Shows | `/data/media/tv` | Sonarr | `Western` | |
| 华语电影 Chinese Movies | `/data/media/movies-chinese` | Radarr | `Chinese` | `chinese` |
| 华语剧集 Chinese Shows | `/data/media/tv-chinese` | Sonarr | `Chinese` | `chinese` |
| Anime | `/data/media/anime` | Sonarr | `Anime` | `anime` |

Chinese movies and Chinese shows are two Jellyfin libraries, not one. Jellyfin is dropping its "mixed movies and shows" library type and handles shows badly in it, so the two sit side by side on the home screen instead.

Anime movies (Ghibli and so on) go in the main Movies library by default. Radarr tags them `anime` so they still get anime subtitles. If you'd rather have them separate, add a root folder `/data/media/anime-movies` and a sixth library.

- The **profile** decides which releases are wanted: `Chinese` prefers Mandarin or Cantonese tags and built-in Chinese subs; `Anime` prefers Japanese audio and likes dual-audio releases.
- The **tag** is set automatically and tells Bazarr which subtitle languages to fetch.

Radarr and Sonarr have no separate Mandarin or Cantonese language, only "Chinese". The custom formats in [custom-formats/](custom-formats/) tell the two apart from the release name instead (`Mandarin`, `国语`, `Cantonese`, `粤语` and so on). The same files import into both apps.

## 1. Storage on TrueNAS

Everything goes in **one dataset** so downloads and the library are on the same filesystem. That lets Radarr and Sonarr hardlink a finished download into the library instead of copying it, so each file takes up space once.

1. In TrueNAS, create a user and group called `media`.
2. Create a dataset, e.g. `tank/data`, owned by `media:media`.
3. Inside it, make this layout:

   ```
   data/
   ├── torrents/
   │   ├── movies/
   │   └── tv/
   └── media/
       ├── movies/
       ├── movies-chinese/
       ├── tv/
       ├── tv-chinese/
       └── anime/
   ```

4. Share `tank/data` over NFS. Under Advanced options, set **Mapall User** and **Mapall Group** to `media`. Every app then writes as `media`, whatever user ID it runs as. Limit the share to `<docker-vm-ip>` (Docker VM) and `<proxmox-ip>` (Proxmox host, for Jellyfin).

## 2. Mount the share on the Docker VM

```bash
sudo apt install nfs-common
sudo mkdir -p /mnt/data
echo '<truenas-ip>:/mnt/tank/data  /mnt/data  nfs  defaults,_netdev,nofail  0 0' | sudo tee -a /etc/fstab
sudo mount -a
ls /mnt/data    # should show media and torrents
```

## 3. Start the stack

```bash
cd arr
cp .env.example .env        # check PUID/PGID with `id`, and DATA_ROOT
mkdir -p config/{radarr,sonarr,prowlarr,qbittorrent,bazarr,seerr}
sudo chown 1000:1000 config/seerr
docker compose up -d
```

The `config/` folder stays on the VM's own disk. Don't move it onto the NFS share; the apps use SQLite and it corrupts over NFS.

## 4. qBittorrent

1. Get the first-run password: `docker logs qbittorrent | grep -i password`. Sign in at :8081 as `admin` and change it.
2. Options → Downloads: Default save path `/data/torrents`.
3. Add categories `radarr` (save path `/data/torrents/movies`) and `sonarr` (save path `/data/torrents/tv`).

## 5. Prowlarr

1. Settings → Apps → add **Radarr** (`http://radarr:7878`) and **Sonarr** (`http://sonarr:8989`), with Prowlarr server `http://prowlarr:9696`. API keys are under each app's Settings → General.
2. Indexers → add the ones you have access to. Prowlarr syncs them to both apps on its own.

For Chinese titles, indexers whose catalogue includes Asian film and TV make the biggest difference. For anime, use indexers that carry anime; Sonarr searches them using absolute episode numbers for anime series.

## 6. Custom formats (Radarr and Sonarr)

In each app: Settings → Custom Formats → + → Import, and paste each file from [custom-formats/](custom-formats/):

| File | What it matches |
|---|---|
| `language-not-original.json` | Audio isn't the original language |
| `language-not-chinese.json` | Audio isn't Chinese |
| `chinese-mandarin-audio.json` | Mandarin tags: `Mandarin`, `国语`, `國語`, `普通话`, `国配`, `国粤` |
| `chinese-cantonese-audio.json` | Cantonese tags: `Cantonese`, `粤语`, `粵語`, `粤配`, `国粤` |
| `chinese-subtitles.json` | Chinese subs: `CHS`, `CHT`, `中字`, `简繁`, `双语`, `字幕` |
| `english-subtitles.json` | English subs: `ENG SUBS`, `ESub`, `中英` |
| `anime-dual-audio.json` | `Dual Audio` / `Multi Audio` releases |

## 7. Quality profiles

Make these in Radarr and Sonarr, each with all three: `Western`, `Chinese` and `Anime`. Scores not listed are 0.

| Setting | `Western` | `Chinese` | `Anime` |
|---|---|---|---|
| Language (Radarr only) | Original | Any | Original |
| Qualities | Bluray-1080p, WEB 1080p | Bluray-1080p, WEB 1080p, HDTV-1080p, WEB 720p | Bluray-1080p, WEB 1080p, WEB 720p |
| Upgrade until | Bluray-1080p | Bluray-1080p | Bluray-1080p |
| Minimum custom format score | 0 | 0 | 0 |
| Upgrade until custom format score | 0 | 100 | 50 |
| Language: Not Original | -10000 | | -10000 |
| Language: Not Chinese | | -10000 | |
| Chinese: Mandarin audio | | 20 | |
| Chinese: Cantonese audio | | 20 | |
| Chinese: Chinese subtitles | | 50 | |
| English subtitles | | 10 | 50 |
| Anime: Dual audio | | | -10 |

Notes:
- Bump Mandarin or Cantonese to 30 if the household prefers one. A Hong Kong film's original is Cantonese, but many releases only carry the Mandarin dub.
- The Chinese profile allows 720p and HDTV because plenty of older Chinese films and dramas never got a Western Blu-ray or streaming release. Drop them if you only want 1080p.
- `Anime` is Japanese audio with English subtitles. *Language: Not Original* blocks English-dub-only releases. Dual-audio releases (Japanese plus an English dub) score lower, so they're only grabbed when nothing Japanese-only is available. Their default track is sometimes the dub; pick Japanese in the player if so. Releases that name English subs score higher, and Bazarr fetches English subs for anything that has none.
- Radarr and Sonarr read `简`, `繁` and `字幕` in a release name as Chinese audio. So a Western title whose release name says it has Chinese subs will be treated as a Chinese dub and skipped by the Western profile. That's deliberate; Bazarr adds the Chinese subs afterwards.
- Chinese donghua (animated series) can go in either Anime or Chinese Shows. Pick the folder when you add it.

## 8. Root folders, download clients and auto tags

**Radarr**
- Media management: root folders `/data/media/movies` and `/data/media/movies-chinese`. Turn on *Rename Movies*; leave *Use Hardlinks instead of Copy* on.
- Download client: qBittorrent, host `qbittorrent`, port `8081`, category `radarr`.
- Settings → Tags → Auto Tagging:
  - `chinese`: *Original Language* = Chinese, **or** *Root Folder* = `/data/media/movies-chinese` (leave both not required).
  - `anime`: *Original Language* = Japanese **and** *Genre* = Animation (tick Required on both).

**Sonarr**
- Media management: root folders `/data/media/tv`, `/data/media/tv-chinese` and `/data/media/anime`. Turn on *Rename Episodes*; leave hardlinks on.
- Download client: qBittorrent, host `qbittorrent`, port `8081`, category `sonarr`.
- Settings → Tags → Auto Tagging:
  - `chinese`: *Original Language* = Chinese, **or** *Root Folder* = `/data/media/tv-chinese`.
  - `anime`: *Series Type* = Anime, **or** *Root Folder* = `/data/media/anime`.

**Adding things**

| What | App | Root folder | Profile | Series type |
|---|---|---|---|---|
| Western movie | Radarr | `movies` | `Western` | |
| Chinese movie | Radarr | `movies-chinese` | `Chinese` | |
| Western show | Sonarr | `tv` | `Western` | Standard |
| Chinese show | Sonarr | `tv-chinese` | `Chinese` | Standard |
| Anime | Sonarr | `anime` | `Anime` | **Anime** |
| Anime movie | Radarr | `movies` | `Anime` | |

Search by English or Chinese title; both look titles up on TMDB/TVDB. Setting the series type to Anime matters: it switches Sonarr to absolute episode numbers, which is how most anime releases are named.

Files you already have (your own rips): put them in the right folder, then use Library Import in Radarr or Sonarr.

## 9. Bazarr

1. Settings → Radarr: host `radarr`, port `7878`. Settings → Sonarr: host `sonarr`, port `8989`. API keys from each app. Path mapping isn't needed; everything sees `/data`.
2. Settings → Languages, make three profiles:

   | Profile | Languages, in order | Tag |
   |---|---|---|
   | `Western` | English, Chinese Simplified | (none) |
   | `Chinese` | Chinese Simplified, Chinese Traditional, English | `chinese` |
   | `Anime` | English | `anime` |

   Use Chinese Traditional first instead if the family reads traditional characters.
3. Turn on **Tag-Based Automatic Language Profile Selection** for both series and movies, and set the default series and movie profile to `Western`. Anything tagged `chinese` or `anime` then gets the matching profile.
4. Settings → Providers. Good for Chinese: **Assrt** (needs a free API token from assrt.net), **SubHD**, **Zimuku**. For English and as a fallback: **OpenSubtitles.com** (free account). For anime: **AnimeTosho** (needs a free AniDB API client, see Bazarr's provider notes). SubHD and Zimuku sometimes need an anti-captcha service; skip them if they keep failing.
5. Settings → Subtitles: turn on *Embedded subtitles* so Bazarr doesn't fetch a language the file already has. Most anime releases already carry English subs inside the file.

## 10. Jellyfin (LXC 104)

Jellyfin only needs to read the media, not the downloads.

On the Proxmox host (as root):

```bash
# Add the share as Proxmox storage once (Datacenter → Storage → Add → NFS also works),
# or mount it by hand:
mkdir -p /mnt/truenas-data
echo '<truenas-ip>:/mnt/tank/data  /mnt/truenas-data  nfs  defaults,_netdev,nofail  0 0' >> /etc/fstab
mount -a

# Pass just the media folder into the container, read-only
pct set 104 -mp0 /mnt/truenas-data/media,mp=/data/media,ro=1
pct start 104
```

Then in Jellyfin → Dashboard → Libraries, add:

| Library | Content type | Folder | Preferred metadata language | Country |
|---|---|---|---|---|
| Movies | Movies | `/data/media/movies` | English | Australia |
| Shows | Shows | `/data/media/tv` | English | Australia |
| 华语电影 Chinese Movies | Movies | `/data/media/movies-chinese` | Chinese (Simplified) | China (or Hong Kong / Taiwan) |
| 华语剧集 Chinese Shows | Shows | `/data/media/tv-chinese` | Chinese (Simplified) | China (or Hong Kong / Taiwan) |
| Anime | Shows | `/data/media/anime` | English (or Japanese) | Japan |

Drag them into the order you want under Settings → Home, so the two Chinese libraries sit next to each other.

Per user (Settings → Playback and Subtitles):
- Audio: *Play default audio track regardless of language* on, so a Cantonese film or Japanese anime isn't switched to a dub.
- Subtitles: preferred language Chinese for family members who want Chinese subs on Western titles, English for anyone who wants English subs on Chinese titles and anime; mode *Always* or *Smart*.

## 11. Seerr

Open :5055, pick **Jellyfin**, sign in with a Jellyfin admin account (`http://<jellyfin-ip>:8096`), and sync all the libraries.

Settings → Services:
- **Radarr** (`radarr`, port `7878`): default profile `Western`, root folder `/data/media/movies`.
- **Sonarr** (`sonarr`, port `8989`): default profile `Western`, root folder `/data/media/tv`. Set the **anime** profile to `Anime` and the anime root folder to `/data/media/anime`. Seerr spots anime from its metadata and sends it there on its own.

Chinese titles don't get picked out automatically. When a Chinese movie or show is requested, open the request's advanced options (admins can do this, or approve a request and change it) and pick profile `Chinese` and the matching `-chinese` folder.

Each family member can choose Chinese as their Seerr display language under their profile.

## Quick check

1. Add one of each: a Western movie, a Chinese movie, a Western show, a Chinese show and an anime series.
2. Watch them in qBittorrent under the `radarr` and `sonarr` categories.
3. When done, they show up in their folders under `/data/media`. `ls -li` on a download and its library copy shows the same inode number, which means the hardlink worked.
4. The Chinese titles carry the `chinese` tag and the anime carries `anime`, and Bazarr shows the matching language profiles.
5. Everything appears in the right Jellyfin library after a scan.
