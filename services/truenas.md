# TrueNAS Scale

**Runs as:** VM 105 on `pve`

## What it does

NAS for file storage: the media library for the arr stack and Jellyfin, a backup copy of the Syncthing folder, and a backup share for the PCs.

## Why I run it

ZFS snapshots. Anything that lands on it can be rolled back weeks later, even if a PC deletes or encrypts its own copy.

## How it's set up

Full steps: [truenas/README.md](../truenas/README.md).

| Dataset | Shared as | Used by | Snapshots |
|---|---|---|---|
| `HDD4000/data` | NFS, mapall `media` (1000) | Docker VM 103 (arr stack), Proxmox host → Jellyfin LXC 104 read-only | none |
| `HDD4000/Backups/Syncthing` | Syncthing app, Receive Only | Paired with Syncthing LXC 110 | hourly 1 week, daily 2 months |
| `HDD4000/Backups/PCs` | SMB `backups`, user `backup` | Each PC, nightly `robocopy` | daily 2 months |
| `HDD4000/Backups/Drive` | Cloud Sync task from Google Drive | | daily 2 months |

## Things that have gone wrong

None written up yet. Link incidents here as they happen.

## Notes / TODO

- Off-site copy of `HDD4000/Backups` (Cloud Sync to B2 or similar).
- Write down pool layout and whether the disks are passed through to the VM.
