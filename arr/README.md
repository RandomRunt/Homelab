# Arr stack: Western and Chinese movies

Finds, downloads, renames and subtitles movies, and drops them into two Jellyfin libraries: one for Western films and one for Chinese-language films (Mandarin and Cantonese).

| App | What it does | Runs on | Address |
|---|---|---|---|
| Radarr | Keeps the movie list, picks releases, renames and files them | Docker VM 103 | http://<docker-vm-ip>:7878 |
| Prowlarr | Manages indexers in one place and pushes them to Radarr | Docker VM 103 | http://<docker-vm-ip>:9696 |
| qBittorrent | Download client | Docker VM 103 | http://<docker-vm-ip>:8081 |
| Bazarr | Fetches English and Chinese subtitles | Docker VM 103 | http://<docker-vm-ip>:6767 |
| Seerr | Request page for the family (has a Chinese interface) | Docker VM 103 | http://<docker-vm-ip>:5055 |
| Jellyfin | Plays it all | LXC 104 (already there) | http://<jellyfin-ip>:8096 |
| TrueNAS | Holds the files | VM 105 | <truenas-ip> |

qBittorrent's web UI is on 8081 because the touchscreen page already uses 8080 on this VM.

Only download things you have the right to. That covers your own disc rips, public domain and Creative Commons films, and whatever your indexer or Usenet provider is licensed to give you. Nothing in here points at any particular source.

## How the Western / Chinese split works

- **One Radarr, two root folders.** `/data/media/movies` for Western films and `/data/media/movies-chinese` for Chinese films. Each becomes its own Jellyfin library, so the Chinese one can use Chinese titles, posters and descriptions.
- **Two quality profiles.** `Western` wants the original-language audio. `Chinese` wants Chinese audio, prefers Mandarin or Cantonese tags, and gives extra points to releases with Chinese subtitles built in.
- **An auto tag.** Radarr tags every movie whose original language is Chinese (or that sits in the Chinese folder) with `chinese`. Bazarr uses that tag to pick the subtitle languages.
- When you add a movie (in Radarr or Seerr) you pick the folder and profile. Everything else follows.

Radarr has no separate Mandarin or Cantonese language, only "Chinese". The custom formats in [custom-formats/](custom-formats/) tell the two apart from the release name instead (`Mandarin`, `国语`, `Cantonese`, `粤语` and so on).

## 1. Storage on TrueNAS

Everything goes in **one dataset** so downloads and the library are on the same filesystem. That lets Radarr hardlink a finished download into the library instead of copying it, so a film takes up space once.

1. In TrueNAS, create a user and group called `media`.
2. Create a dataset, e.g. `tank/data`, owned by `media:media`.
3. Inside it, make this layout:

   ```
   data/
   ├── torrents/
   │   └── movies/
   └── media/
       ├── movies/
       └── movies-chinese/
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
mkdir -p config/{radarr,prowlarr,qbittorrent,bazarr,seerr}
sudo chown 1000:1000 config/seerr
docker compose up -d
```

The `config/` folder stays on the VM's own disk. Don't move it onto the NFS share; the apps use SQLite and it corrupts over NFS.

## 4. qBittorrent

1. Get the first-run password: `docker logs qbittorrent | grep -i password`. Sign in at :8081 as `admin` and change it.
2. Options → Downloads: Default save path `/data/torrents`.
3. Add a category `radarr` with save path `/data/torrents/movies`.

## 5. Prowlarr

1. Settings → Apps → add **Radarr**: Prowlarr server `http://prowlarr:9696`, Radarr server `http://radarr:7878`, API key from Radarr → Settings → General.
2. Indexers → add the ones you have access to. Prowlarr syncs them to Radarr on its own.

For Chinese films, indexers whose catalogue includes Asian cinema make the biggest difference. Search them for the film's Chinese title as well as its English one; Radarr does this for you when the release title is in Chinese and TMDB knows the Chinese title.

## 6. Radarr

**Media management**
- Root folders: add `/data/media/movies` and `/data/media/movies-chinese`.
- Turn on *Rename Movies*. Leave *Use Hardlinks instead of Copy* on.

**Download client**
- Add qBittorrent: host `qbittorrent`, port `8081`, category `radarr`.

**Custom formats** (Settings → Custom Formats → + → Import)
Paste each file from [custom-formats/](custom-formats/):

| File | What it matches |
|---|---|
| `language-not-original.json` | Audio isn't the film's original language |
| `language-not-chinese.json` | Audio isn't Chinese |
| `chinese-mandarin-audio.json` | Mandarin tags: `Mandarin`, `国语`, `國語`, `普通话`, `国配`, `国粤` |
| `chinese-cantonese-audio.json` | Cantonese tags: `Cantonese`, `粤语`, `粵語`, `粤配`, `国粤` |
| `chinese-subtitles.json` | Chinese subs: `CHS`, `CHT`, `中字`, `简繁`, `双语`, `字幕` |
| `english-subtitles.json` | English subs: `ENG SUBS`, `ESub`, `中英` |

**Quality profiles** (Settings → Profiles)

| Setting | `Western` | `Chinese` |
|---|---|---|
| Language | Original | Any |
| Qualities | Bluray-1080p, WEB 1080p | Bluray-1080p, WEB 1080p, HDTV-1080p, WEB 720p |
| Upgrade until | Bluray-1080p | Bluray-1080p |
| Minimum custom format score | 0 | 0 |
| Upgrade until custom format score | 0 | 100 |
| Language: Not Original | -10000 | 0 |
| Language: Not Chinese | 0 | -10000 |
| Chinese: Mandarin audio | 0 | 20 |
| Chinese: Cantonese audio | 0 | 20 |
| Chinese: Chinese subtitles | 0 | 50 |
| English subtitles | 0 | 10 |

Bump Mandarin or Cantonese to 30 if the household prefers one. A Hong Kong film's original is Cantonese, but many releases only carry the Mandarin dub.

The Chinese profile allows 720p and HDTV because plenty of older Chinese films never got a Western Blu-ray release. Drop them if you only want 1080p.

Heads-up: Radarr reads `简`, `繁` and `字幕` in a release name as Chinese audio. So a Western film whose release name says it has Chinese subs will be treated as a Chinese dub and skipped by the Western profile. That's deliberate; Bazarr adds the Chinese subs afterwards.

**Auto tagging** (Settings → Tags → Auto Tagging → +)
- Name `chinese`, tag `chinese`.
- Condition *Original Language* = Chinese.
- Condition *Root Folder* = `/data/media/movies-chinese`.
- Leave neither condition required, so either one tags the film.

**Adding films**
- Western: root folder `movies`, profile `Western`.
- Chinese: root folder `movies-chinese`, profile `Chinese`. Search by the English or Chinese title; Radarr looks both up on TMDB.
- Films you already have (your own rips): put them in the right folder, then Movies → Library Import.

## 7. Bazarr

1. Settings → Radarr: host `radarr`, port `7878`, API key from Radarr. Path mapping isn't needed; both see `/data`.
2. Settings → Languages, make two profiles:

   | Profile | Languages, in order | Tag |
   |---|---|---|
   | `Western` | English, Chinese Simplified | (none) |
   | `Chinese` | Chinese Simplified, Chinese Traditional, English | `chinese` |

   Use Chinese Traditional first instead if the family reads traditional characters.
3. Turn on **Tag-Based Automatic Language Profile Selection**, and set the default movie profile to `Western`. Films tagged `chinese` in Radarr then get the Chinese profile.
4. Settings → Providers. Good for Chinese: **Assrt** (needs a free API token from assrt.net), **SubHD**, **Zimuku**. For English and as a fallback: **OpenSubtitles.com** (free account). SubHD and Zimuku sometimes need an anti-captcha service; skip them if they keep failing.
5. Settings → Subtitles: turn on *Embedded subtitles* so Bazarr doesn't fetch a language the file already has.

## 8. Jellyfin (LXC 104)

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

Then in Jellyfin → Dashboard → Libraries, add two **Movies** libraries:

| Library | Folder | Preferred metadata language | Country |
|---|---|---|---|
| Movies | `/data/media/movies` | English | Australia |
| 华语电影 Chinese Movies | `/data/media/movies-chinese` | Chinese (Simplified) | China (or Hong Kong / Taiwan) |

Per user (Settings → Playback and Subtitles):
- Audio: *Play default audio track regardless of language* on, so a Cantonese film isn't switched to a dub.
- Subtitles: preferred language Chinese for family members who want Chinese subs on Western films, English for anyone who wants English subs on Chinese films; mode *Always* or *Smart*.

## 9. Seerr

Open :5055, pick **Jellyfin**, sign in with a Jellyfin admin account (`http://<jellyfin-ip>:8096`), and sync both movie libraries.

Settings → Services → add Radarr (`radarr`, port `7878`):
- Default profile `Western`, default root folder `/data/media/movies`.

Seerr sends one default per Radarr server. For a Chinese film, open the request's advanced options (admins can do this, or approve a request and change it) and pick profile `Chinese` and folder `/data/media/movies-chinese`. If you mostly add Chinese films, swap the defaults round.

Each family member can choose Chinese as their Seerr display language under their profile.

## Quick check

1. Add one Western and one Chinese film in Radarr.
2. Watch them in qBittorrent under the `radarr` category.
3. When done, they show up in `/data/media/movies` and `/data/media/movies-chinese`. `ls -li` on the download and the library copy shows the same inode number, which means the hardlink worked.
4. The Chinese film has the `chinese` tag in Radarr and the `Chinese` profile in Bazarr.
5. Both appear in their Jellyfin libraries after a scan.
