# TrueNAS: media share and backups

TrueNAS Scale (VM 105) has one pool, `HDD4000` (about 3.5 TiB free). This guide adds three things to it:

| Dataset | What's in it | Shared how | Who uses it |
|---|---|---|---|
| `HDD4000/data` (new) | Media library and downloads for the [arr stack](../arr/README.md) | NFS | Docker VM 103 (read/write), Proxmox host for Jellyfin LXC 104 (read-only) |
| `HDD4000/Backups/Syncthing` (new) | A backup copy of the Syncthing folder (`sync-folder`) | TrueNAS's own Syncthing app | Syncthing LXC 110 |
| `HDD4000/Backups/PCs` (new) | Files the PCs on the network push to it | SMB (Windows share) `backups` | Each PC, on a schedule |

What's already on the pool stays as it is: `Backups/Drive` (the Google Drive Cloud Sync task), `Backups/Game_servers`, `Infa_storage` and `Personal`. `Personal/Media` is not used for the arr stack; the downloads and the library have to share one dataset, which is why `data` is new.

Addresses are written as `<truenas-ip>`, `<docker-vm-ip>` and `<proxmox-ip>`; the real ones are kept out of this public repo.

The backups work because of **snapshots**: TrueNAS keeps read-only copies of `Backups` going back two months. If a file is deleted, overwritten or encrypted on a PC, that change syncs or copies across, but the older version is still in a snapshot. Nothing on the network can delete a snapshot; only an admin in TrueNAS can.

Screenshots are from TrueNAS Community Edition 25.x. The red boxes mark what to change.

## 1. Users and groups

| Name | Kind | UID / GID | Used for |
|---|---|---|---|
| `media` | group + user | **1000 / 1000** | Owns `HDD4000/data`. Matches `PUID`/`PGID` in `arr/.env` |
| `backup` | user (+ its own group) | leave the default (3000) | Signs in to the `backups` share from the PCs |

**Group first.** Credentials → Groups → **Add**: GID `1000`, Name `media`. Leave *SMB Group* unticked. Save.

![Add Group form](../docs/images/truenas/add-group.png)

**Then the `media` user.** Credentials → Users → **Add**:

![Users page, Add button](../docs/images/truenas/users.png)

- Full Name `Media`, Username `media`
- Turn on **Disable Password** (nothing signs in as this user)
- UID `1000` instead of the suggested 3000
- Turn **off** *Create New Primary Group*, then pick Primary Group `media`
- Shell stays `nologin`

![Add User form, top half](../docs/images/truenas/add-user-top.png)

- Scroll down and **untick SMB User** (it's ticked by default). Save.

![Add User form, bottom half](../docs/images/truenas/add-user-bottom.png)

**Then the `backup` user.** Same form: Full Name `Backup`, Username `backup`, a strong password (save it in your password manager), leave UID 3000 and *Create New Primary Group* on, and leave **SMB User ticked**. Save.

If UID or GID 1000 is ever taken on the NAS, use whatever it gives and set the same numbers as `PUID`/`PGID` in `arr/.env`. They only have to match each other.

## 2. Datasets

Datasets → click the `HDD4000` row → **Add Dataset**. Type the name and pick the preset:

![Datasets page, Add Dataset button](../docs/images/truenas/datasets-before.png)
![Add Dataset form with the preset list open](../docs/images/truenas/add-dataset.png)

| Select first | Name | Dataset Preset |
|---|---|---|
| `HDD4000` | `data` | Generic |
| `Backups` | `Syncthing` | Apps |
| `Backups` | `PCs` | SMB (if it offers to create an SMB share too, untick it; step 5 does that) |

Then set permissions. Select the dataset → scroll the right-hand panel to the **Permissions** card → **Edit**:

![Permissions card on a dataset](../docs/images/truenas/permissions-card.png)

- `data`: owner user `media`, owner group `media`, tick *Apply User* and *Apply Group*; access mode `775` (read/write/execute for user and group, read/execute for other); tick *Apply permissions recursively*. Save.

  ![Unix Permissions Editor (shown on another dataset; yours says /mnt/HDD4000/data)](../docs/images/truenas/edit-permissions.png)

- `Backups/Syncthing`: leave it. The Apps preset already gives the `apps` user (UID 568) access, which is what the Syncthing app runs as.
- `Backups/PCs`: Edit ACL → **Add Item** → Who `User`, User `backup`, Permissions `Full Control`. Tick *Apply permissions recursively*. Save Access Control List.

Keep `data` as **one** dataset with no child datasets under it. Downloads and the library have to be on the same filesystem for hardlinks to work.

## 3. Media share (NFS) for the arr stack and Jellyfin

Shares → UNIX (NFS) Shares → **Add**.

![Shares page](../docs/images/truenas/shares.png)

- Path: `/mnt/HDD4000/data`
- Click **Advanced Options**, then:
  - **Mapall User** `media`, **Mapall Group** `media`
  - **Hosts** → Add `<docker-vm-ip>`, then Add `<proxmox-ip>`, so nothing else on the network can mount it.

![Add NFS Share, advanced options](../docs/images/truenas/add-nfs.png)

Save. When it asks, **enable the NFS service** and tick *Start Automatically*. The red `STOPPED` badge on the NFS card turns green.

Mapall means anything written over the share is owned by `media` on the NAS, whatever user did it on the other end. Files come out as `775` folders and `664` files (the arr apps use `UMASK=002`), so Jellyfin can read them through the "everyone can read" bit even though its unprivileged LXC runs as a different user.

Mount it on the Docker VM and make the folder layout from there (it's created as `media` because of mapall):

```bash
sudo apt install nfs-common
sudo mkdir -p /mnt/data
echo '<truenas-ip>:/mnt/HDD4000/data  /mnt/data  nfs  defaults,_netdev,nofail  0 0' | sudo tee -a /etc/fstab
sudo mount -a
mkdir -p /mnt/data/torrents/{movies,tv} \
         /mnt/data/media/{movies,movies-chinese,tv,tv-chinese,anime}
ls -ln /mnt/data/media     # owner and group should be 1000 1000
```

Jellyfin's read-only mount from the Proxmox host is in [arr/README.md, step 10](../arr/README.md#10-jellyfin-lxc-104).

No snapshots on `data`. Torrents come and go all the time and snapshots would keep every deleted download, eating space. The media can be downloaded again; the backups below can't.

## 4. Syncthing folder backup

There's already a Syncthing LXC (110) and the `sync-folder` on the PCs. TrueNAS joins as one more Syncthing device that only **receives**. That gives a copy on ZFS with snapshots, which is the actual backup, and it never pushes anything back to the PCs.

Why the TrueNAS app instead of pointing LXC 110 at an NFS share: the NAS copy lives on the NAS's own disks with no NFS in between, Syncthing's file watching works, and if LXC 110 breaks the backup copy is untouched.

### Turn on Apps (once)

The Apps page says *Apps Service Not Configured* until you pick a pool. Apps → **Configuration** → *Choose Pool* → `HDD4000` → Choose. It makes a hidden `ix-apps` dataset there.

![Apps page, Configuration button](../docs/images/truenas/apps.png)

### Install the app

1. Apps → **Discover Apps** → search **Syncthing** → Install.
2. Leave the user and group at `568` (the built-in `apps` user).
3. Storage:
   - *Syncthing Home Storage* (its config): leave as ixVolume.
   - Additional Storage → Add → Type **Host Path**, Mount Path `/sync`, Host Path `/mnt/HDD4000/Backups/Syncthing`.
4. Install, then open it with the **Web UI** button on the app's page.
5. In the Syncthing UI: Actions → Settings → GUI, set a username and password.

### Pair it and receive the folder

1. On the NAS Syncthing: Actions → Show ID. Copy the device ID.
2. On LXC 110's Syncthing (`http://<syncthing-lxc-ip>:8384`): Add Remote Device → paste the ID, name it `truenas`. Under *Sharing*, tick the `sync-folder` folder. Pairing with LXC 110 means the NAS keeps up even when the PCs are off. (Pair with a PC directly instead if LXC 110 ever goes away.)
3. Back on the NAS Syncthing, accept the new device, then accept the shared folder:
   - Folder Path: `/sync/sync-folder`
   - Advanced → **Folder Type: Receive Only**
4. Wait for it to show *Up to Date*. Check in TrueNAS: Datasets → `Backups/Syncthing` should now show the used space.

Receive Only stops the NAS from sending changes, but deletes and edits made on the PCs still arrive. The snapshots in step 6 are what let you go back.

## 5. Backup share for the PCs (SMB)

Shares → Windows (SMB) Shares → **Add**:

- Path: `/mnt/HDD4000/Backups/PCs`
- Name: `backups`
- Purpose: *Default share parameters*

![Add SMB share](../docs/images/truenas/add-smb.png)

Under **Advanced Options**, check *Enable Shadow Copies* is ticked (it is by default). That's what makes Windows' *Previous Versions* tab show the snapshots.

![Add SMB share, advanced options](../docs/images/truenas/add-smb-advanced.png)

Save. When it asks, **enable the SMB service** and tick *Start Automatically*.

From a PC, open `\\<truenas-ip>\backups` in File Explorer, sign in as `backup`, and make one folder per PC (e.g. `BLACK-BOX`, `RGB-Box`).

### On each PC

Save the login once so scheduled jobs can use it (it asks for the password):

```cmd
cmdkey /add:<truenas-ip> /user:backup /pass
```

Make `C:\Scripts\backup-to-nas.cmd` and list the folders you want backed up, one `robocopy` line each:

```cmd
@echo off
rem Copies chosen folders to the NAS. Never deletes anything on the NAS; snapshots keep old versions.
set "DEST=\\<truenas-ip>\backups\%COMPUTERNAME%"
set "LOG=%DEST%\backup.log"

robocopy "%USERPROFILE%\Documents" "%DEST%\Documents" /E /R:2 /W:5 /NP /LOG+:"%LOG%"
robocopy "%USERPROFILE%\Pictures"  "%DEST%\Pictures"  /E /R:2 /W:5 /NP /LOG+:"%LOG%"
rem robocopy "D:\Games\Saves"      "%DEST%\Game Saves" /E /R:2 /W:5 /NP /LOG+:"%LOG%"
```

- `/E` copies subfolders and only copies files that changed since last time. It doesn't use `/MIR`, so deleting something on the PC never deletes it from the NAS. Tidy the NAS copy by hand now and then if it grows too much.
- Don't add the `sync-folder` here; step 4 already covers it.

Run it once by hand and check the files show up. Then schedule it daily at 9 pm:

```cmd
schtasks /Create /TN "Backup to NAS" /TR "C:\Scripts\backup-to-nas.cmd" /SC DAILY /ST 21:00
```

It runs while you're signed in. If the PC was off at 9 pm, open Task Scheduler → *Backup to NAS* → Properties → Settings and tick *Run task as soon as possible after a scheduled start is missed*.

## 6. Snapshots

Data Protection → Periodic Snapshot Tasks → **Add**. There are none yet; the Scrub Task for `HDD4000` is already there (every Sunday), so nothing to do for that.

![Data Protection page](../docs/images/truenas/data-protection.png)

Make two tasks:

| Dataset | Recursive | Snapshot Lifetime | Naming Schema | Schedule |
|---|---|---|---|---|
| `HDD4000/Backups` | **yes** | 2 MONTH | `daily-%Y-%m-%d_%H-%M` | Daily |
| `HDD4000/Backups/Syncthing` | no | 1 WEEK | `hourly-%Y-%m-%d_%H-%M` | Hourly |

![Add Periodic Snapshot Task](../docs/images/truenas/add-snapshot.png)

- The first one covers everything under `Backups`: Syncthing, PCs, and the Google Drive copy too.
- Give the two tasks **different naming schemas**. Both fire at midnight on `Backups/Syncthing`, and with the same name the second one fails.
- Snapshots only take up the space of what changed, so a folder that mostly sits still costs very little. Shorten the lifetime if the pool gets tight.

## 7. Getting files back

- **From the backups share:** on the PC, right-click the folder in `\\<truenas-ip>\backups\...` → Properties → **Previous Versions**. Pick a date, open it and copy out what you need.
- **From the Syncthing copy:** TrueNAS → Datasets → `Backups/Syncthing` → Data Protection card → *Manage Snapshots* → find the date → *Clone To New Dataset*. Copy the files out of the clone (e.g. share it over SMB for a minute), then delete the clone. Or, in System → Shell: `ls /mnt/HDD4000/Backups/Syncthing/.zfs/snapshot/` and `cp` the file back.
- Don't use *Rollback* on `Backups/Syncthing` unless you want to throw away everything newer than that snapshot. Syncthing would then sync nothing back to the PCs anyway, because the folder is Receive Only.

## Quick check

1. `ls -ln /mnt/data/media` on the Docker VM shows `1000 1000`, and a test file written there shows the same.
2. The arr stack's quick check passes (hardlinks show the same inode, Jellyfin sees the files).
3. The NAS Syncthing shows `sync-folder` as *Up to Date*, and a new file added on a PC appears in `/mnt/HDD4000/Backups/Syncthing/sync-folder`.
4. `backup-to-nas.cmd` runs from Task Scheduler and `backup.log` on the share has no `ERROR` lines.
5. After a day, Data Protection lists snapshots for both tasks, and *Previous Versions* on the share shows at least one date.

## What this doesn't cover

All of this is in one box. A dead pool, a fire or a theft takes the backups with it. The next step is an off-site copy: a Cloud Sync task (like the existing Google Drive one, but pushing) to a cloud bucket such as Backblaze B2 for `HDD4000/Backups`.
