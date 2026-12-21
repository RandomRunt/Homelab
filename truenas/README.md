# TrueNAS: media share and backups

TrueNAS Scale (VM 105) holds three things:

| Dataset | What's in it | Shared how | Who uses it |
|---|---|---|---|
| `tank/data` | Media library and downloads for the [arr stack](../arr/README.md) | NFS | Docker VM 103 (read/write), Proxmox host for Jellyfin LXC 104 (read-only) |
| `tank/sync` | A backup copy of the Syncthing folder (`sync-folder`) | TrueNAS's own Syncthing app | Syncthing LXC 110 / the PCs |
| `tank/backups` | Files the PCs on the network push to it | SMB (Windows share) | Each PC, on a schedule |

`tank` is the pool name used in these steps. Swap it for whatever your pool is called. Addresses are written as `<truenas-ip>`, `<docker-vm-ip>` and `<proxmox-ip>`; the real ones are kept out of this public repo.

The backups work because of **snapshots**: TrueNAS keeps read-only copies of `tank/sync` and `tank/backups` going back weeks. If a file is deleted, overwritten or encrypted on a PC, that change syncs or copies across, but the older version is still in a snapshot. Nothing on the network can delete a snapshot except an admin in TrueNAS.

UI paths below are from TrueNAS 25.x. Older versions have the same pages, sometimes under slightly different names.

## 1. Users and groups

Credentials → Users (and Groups):

| Name | Kind | UID / GID | Used for |
|---|---|---|---|
| `media` | user + group | **1000 / 1000** | Owns `tank/data`. Matches `PUID`/`PGID` in `arr/.env` |
| `backup` | user + group | let TrueNAS pick | Signs in to the `backups` share from the PCs. Tick **SMB User** and give it a strong password |

1. Groups → Add: `media`, GID `1000`.
2. Users → Add: `media`, UID `1000`, primary group `media`, untick *Create New Primary Group*, no password (tick *Disable Password*), shell `nologin`.
3. Users → Add: `backup`, tick *Create New Primary Group* and **SMB User**, set a password and save it in the password manager.

If 1000 is already taken on the NAS, use whatever it gives and set the same numbers as `PUID`/`PGID` in `arr/.env`. They only have to match each other.

## 2. Datasets

Datasets → select `tank` → Add Dataset:

| Name | Dataset preset | Then set permissions |
|---|---|---|
| `data` | Generic | Owner `media`, group `media`, mode `775`, *Apply recursively* |
| `sync` | Apps | Leave as the preset sets it (gives the `apps` user, UID 568, access) |
| `backups` | SMB | Edit ACL → add `backup` (user) with *Full Control*, apply recursively |

Keep `data` as **one** dataset with no child datasets under it. Downloads and the library have to be on the same filesystem for hardlinks to work.

## 3. Media share (NFS) for the arr stack and Jellyfin

1. Shares → Unix (NFS) Shares → Add:
   - Path: `/mnt/tank/data`
   - Networks / Hosts: add `<docker-vm-ip>` and `<proxmox-ip>`, so nothing else on the network can mount it.
   - Advanced Options: **Mapall User** `media`, **Mapall Group** `media`.
2. When it asks, enable the NFS service and tick *Start Automatically*.

Mapall means anything written over the share is owned by `media` on the NAS, whatever user did it on the other end. Files come out as `775` folders and `664` files (the arr apps use `UMASK=002`), so Jellyfin can read them through the "everyone can read" bit even though its unprivileged LXC runs as a different user.

Mount it on the Docker VM and make the folder layout from there (it's created as `media` because of mapall):

```bash
sudo apt install nfs-common
sudo mkdir -p /mnt/data
echo '<truenas-ip>:/mnt/tank/data  /mnt/data  nfs  defaults,_netdev,nofail  0 0' | sudo tee -a /etc/fstab
sudo mount -a
mkdir -p /mnt/data/torrents/{movies,tv} \
         /mnt/data/media/{movies,movies-chinese,tv,tv-chinese,anime}
ls -ln /mnt/data/media     # owner and group should be 1000 1000
```

Jellyfin's read-only mount from the Proxmox host is in [arr/README.md, step 10](../arr/README.md#10-jellyfin-lxc-104).

No snapshots on `tank/data`. Torrents come and go all the time and snapshots would keep every deleted download, eating space. The media can be downloaded again; the backups below can't.

## 4. Syncthing folder backup

There's already a Syncthing LXC (110) and the `sync-folder` on the PCs. TrueNAS joins as one more Syncthing device that only **receives**. That gives a copy on ZFS with snapshots, which is the actual backup, and it never pushes anything back to the PCs.

Why the TrueNAS app instead of pointing LXC 110 at an NFS share: the NAS copy lives on the NAS's own disks with no NFS in between, Syncthing's file watching works, and if LXC 110 breaks the backup copy is untouched.

### Install the app

1. Apps → Discover Apps → **Syncthing** → Install.
2. Leave the user and group at `568` (the built-in `apps` user).
3. Storage:
   - *Syncthing Home Storage* (its config): leave as ixVolume.
   - Additional Storage → Add → Type **Host Path**, Mount Path `/sync`, Host Path `/mnt/tank/sync`.
4. Install, then open it with the **Web UI** button on the app's page.
5. In the Syncthing UI: Actions → Settings → GUI, set a username and password.

### Pair it and receive the folder

1. On the NAS Syncthing: Actions → Show ID. Copy the device ID.
2. On LXC 110's Syncthing (`http://<syncthing-lxc-ip>:8384`): Add Remote Device → paste the ID, name it `truenas`. Under *Sharing*, tick the `sync-folder` folder. Pairing with LXC 110 means the NAS keeps up even when the PCs are off. (Pair with a PC directly instead if LXC 110 ever goes away.)
3. Back on the NAS Syncthing, accept the new device, then accept the shared folder:
   - Folder Path: `/sync/sync-folder`
   - Advanced → **Folder Type: Receive Only**
4. Wait for it to show *Up to Date*. Check in TrueNAS: Datasets → `tank/sync` should now show the used space.

Receive Only stops the NAS from sending changes, but deletes and edits made on the PCs still arrive. The snapshots in step 6 are what let you go back.

## 5. Backup share for the PCs (SMB)

1. Shares → Windows (SMB) Shares → Add:
   - Path: `/mnt/tank/backups`, Name: `backups`
   - Purpose: *Default share parameters*. Under Advanced, check **Export ZFS snapshots as Shadow Copies** is on. That's what makes Windows' *Previous Versions* tab show the snapshots.
2. When it asks, enable the SMB service and tick *Start Automatically*.
3. From a PC, open `\\<truenas-ip>\backups`, sign in as `backup`, and make one folder per PC (e.g. `BLACK-BOX`, `RGB-Box`).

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

Data Protection → Periodic Snapshot Tasks → Add:

| Dataset | Recursive | Schedule | Keep for |
|---|---|---|---|
| `tank/sync` | no | Hourly | 1 week |
| `tank/sync` | no | Daily | 2 months |
| `tank/backups` | yes | Daily | 2 months |

Snapshots only take up the space of what changed, so a folder that mostly sits still costs very little. Shorten the "keep for" if the pool gets tight.

Also under Data Protection, check there's a **Scrub Task** for `tank` (TrueNAS makes one by default, every Sunday) and turn on S.M.A.R.T. tests if the disks are passed through to the VM.

## 7. Getting files back

- **From the backups share:** on the PC, right-click the folder in `\\<truenas-ip>\backups\...` → Properties → **Previous Versions**. Pick a date, open it and copy out what you need.
- **From the Syncthing copy:** TrueNAS → Datasets → `tank/sync` → Snapshots → find the date → *Clone To New Dataset*. Copy the files out of the clone (e.g. share it over SMB for a minute), then delete the clone. Or, in System → Shell: `ls /mnt/tank/sync/.zfs/snapshot/` and `cp` the file back.
- Don't use *Rollback* on `tank/sync` unless you want to throw away everything newer than that snapshot. Syncthing would then sync nothing back to the PCs anyway, because the folder is Receive Only.

## Quick check

1. `ls -ln /mnt/data/media` on the Docker VM shows `1000 1000`, and a test file written there shows the same.
2. The arr stack's quick check passes (hardlinks show the same inode, Jellyfin sees the files).
3. The NAS Syncthing shows `sync-folder` as *Up to Date*, and a new file added on a PC appears in `/mnt/tank/sync/sync-folder`.
4. `backup-to-nas.cmd` runs from Task Scheduler and `backup.log` on the share has no `ERROR` lines.
5. After a day, Data Protection lists snapshots for `tank/sync` and `tank/backups`, and *Previous Versions* on the share shows at least one date.

## What this doesn't cover

All of this is in one box. A dead pool, a fire or a theft takes the backups with it. The next step is an off-site copy: TrueNAS Cloud Sync to a cloud bucket (e.g. Backblaze B2) for `tank/sync` and `tank/backups`.
