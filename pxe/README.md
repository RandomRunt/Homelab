# PXE install: Proxmox VE on the Lenovo Tiny nodes

Reinstalls Proxmox VE on `pve1`, `pve2` and `pve3` (the ThinkCentre M720q and M710q Tinys) over the network, with no USB stick and no questions asked. Plug a node in, press F12, pick the network, and come back to a fresh node with the right name, IP address, password and SSH key.

**This wipes the node's disk.** Only machines listed in `pxe.toml` are touched; anything else that network-boots on the LAN is ignored.

| File | What it is |
|---|---|
| [pxe_server.py](pxe_server.py) | Builds the boot files from the Proxmox ISO, then serves them |
| [pxe.example.toml](pxe.example.toml) | The PXE server's address and the list of nodes (MAC address → name, IP, disk) |
| [answer.example.toml](answer.example.toml) | Proxmox's install answers, shared by all nodes; `{{...}}` parts are filled per node |
| [test_pxe_server.py](test_pxe_server.py) | Tests for the script |

## How it works

```mermaid
sequenceDiagram
    participant N as Node (pve1-3)
    participant R as Asus router
    participant P as pxe_server.py on pve
    N->>R: Network boot: I need an IP address
    R-->>N: Here's an address
    P-->>N: Here's where to boot from (proxyDHCP)
    N->>P: TFTP: ipxe.efi
    N->>P: HTTP: boot.ipxe, vmlinuz, initrd.img
    Note over N: Proxmox installer starts
    N->>P: HTTP: answer file for my MAC address
    P-->>N: hostname, IP, disk, password
    Note over N: Installs, reboots from disk
```

1. The node network-boots and asks for an IP address. The Asus router answers as usual.
2. `pxe_server.py` answers alongside it with just the boot details (this is called *proxyDHCP*), so nothing on the router changes.
3. The node downloads iPXE over TFTP, and iPXE downloads the Proxmox installer over HTTP.
4. The installer asks `pxe_server.py` for its answer file. The script looks the node up by MAC address and sends back that node's answers.
5. Proxmox installs, the node reboots, and the script stops PXE-booting it so it boots from its disk.

The script only needs Python's standard library, the `proxmox-auto-install-assistant` tool and the iPXE boot files. Run it on the main Proxmox host `pve`: it's on the same network and already has the Proxmox package repositories.

Ports used on the machine running it: UDP 67, 69 and 4011, TCP 8000. Nothing else on `pve` uses them.

## 1. Before reinstalling a node that's in the cluster

The cluster still remembers the old node, and a fresh install with the same name can't rejoin until it forgets. On one of the **other** nodes:

```bash
pvecm delnode pve3              # the node you're about to reinstall, while it's switched off
rm -r /etc/pve/nodes/pve3       # its leftover config
```

Move or back up any VMs and containers on that node first. With three nodes, the other two keep quorum while one is being reinstalled. Do one node at a time.

## 2. BIOS settings on the Lenovo Tiny

Press **F1** while it starts to get into the BIOS. Menu names are from the M720q; the M710q is the same or very close.

| Where | Setting | Set to | Why |
|---|---|---|---|
| Devices → Network Setup | Onboard Ethernet Controller | Enabled | |
| Devices → Network Setup | Network Stack | Enabled | UEFI network boot needs it |
| Devices → Network Setup | IPv4 PXE Support | Enabled | |
| Advanced → CPU Setup | Intel Virtualization Technology | Enabled | VMs |
| Advanced → CPU Setup | VT-d | Enabled | PCI passthrough |
| Power | After Power Loss | Power On | Comes back by itself after a power cut |
| Security → Secure Boot | Secure Boot | Disabled | iPXE isn't signed for Secure Boot |
| Startup | CSM | Disabled | UEFI only |
| Startup | Boot Priority | UEFI First (or UEFI Only) | |
| Startup | Primary Boot Sequence | Disk first, network below it | A blank disk falls through to the network; an installed one boots normally |

F10 saves and restarts. While it starts, **F12** opens the one-time boot menu; that's how you pick the network for a reinstall without changing the boot order.

Write down the MAC address while you're in there: Main → System Summary, or the sticker on the bottom of the case.

## 3. Addresses

Give each node a fixed address outside the Asus router's DHCP pool (LAN → DHCP Server), the same addresses they have now if they're already set up. The installer writes the address into the node's network config, so the router doesn't need reservations for them.

## 4. Set up the PXE server on `pve`

```bash
apt install proxmox-auto-install-assistant ipxe git
git clone https://github.com/RandomRunt/Homelab.git
cd Homelab/pxe
cp pxe.example.toml pxe.toml
cp answer.example.toml answer.toml
```

Then fill in:

- **pxe.toml**: `server-ip` is `pve`'s own address. Under `[nodes]`, swap the example MAC addresses for the real ones, and fill in each node's address. `disk` is `nvme0n1` for an NVMe drive and `sda` for a SATA one; if you're not sure, boot the node once from any Linux USB and run `lsblk`.
- **answer.toml**: the `<...>` parts. Make the password hash with `openssl passwd -6`, and paste your SSH public key (`cat ~/.ssh/id_ed25519.pub` on your PC).

Both files stay out of git (see [.gitignore](.gitignore)) because they hold your addresses and password hash.

Check the assistant can make network boot files. It needs a Proxmox VE 9 ISO and a recent `proxmox-auto-install-assistant`:

```bash
proxmox-auto-install-assistant prepare-iso --help | grep -- --pxe
```

If that prints nothing, run `apt update && apt full-upgrade` on `pve` first.

## 5. Build the boot files

Download the latest Proxmox VE ISO from proxmox.com onto `pve`, then:

```bash
python3 pxe_server.py build ~/proxmox-ve_9.x-x.iso
```

This makes `out/vmlinuz` and `out/initrd.img` (about 1.7 GB; the whole installer ISO rides inside it). Run it again after changing `server-ip` or when a new Proxmox version comes out. Changes to `pxe.toml` nodes or `answer.toml` don't need a rebuild, just a restart of `serve`.

## 6. Install

```bash
python3 pxe_server.py serve
```

It checks every node's answers with `proxmox-auto-install-assistant validate-answer` before it starts; fix anything it complains about. If the Proxmox firewall is turned on for `pve` (Datacenter → Firewall), stop it while installing with `pve-firewall stop`, and `pve-firewall start` afterwards.

Then power on the node and press F12 → the network (IPv4) entry. In the script's window you'll see:

```
PXE  pve3 (aa:bb:cc:dd:ee:03) -> ipxe.efi
TFTP 192.168.x.x ipxe.efi
PXE  pve3 (aa:bb:cc:dd:ee:03) -> http://<pxe-server-ip>:8000/boot.ipxe
... "GET /initrd.img HTTP/1.1" 200 -
ANSWER pve3 (aa:bb:cc:dd:ee:03) is installing
```

The install takes about 5 to 10 minutes after that, then the node restarts into Proxmox at `https://<node-ip>:8006`. Do several nodes at once if you like. Ctrl+C stops the script when you're done.

The script remembers which nodes it has sent answers to until you stop it, so a node won't loop back into the installer. To reinstall the same node again, restart the script.

## 7. After the install

1. On your PC, forget the old SSH host key: `ssh-keygen -R <node-ip>`.
2. On the new node, rejoin the cluster: `pvecm add <ip-of-a-node-already-in-the-cluster>`.
3. Set up the package repositories (no-subscription) and update, the same as the other nodes.

## Troubleshooting

| What you see | Fix |
|---|---|
| Nothing in the script's window when the node network-boots | MAC address in `pxe.toml` is wrong, the node already got its answer (restart the script), or a firewall is blocking UDP 67 |
| Node shows "PXE-E16" or "No offer received" | Network Stack / IPv4 PXE Support off in the BIOS, or the cable's in the wrong port |
| `ipxe.efi` downloads, then a Secure Boot or "access denied" error | Turn Secure Boot off |
| `ANSWER no node in pxe.toml for [...]` | The installer saw a different MAC than the one listed. Copy the MAC from that line into `pxe.toml` |
| Installer stops with an error about the answer file | Press Ctrl+Alt+F3 (or wait for the shell) and read `/tmp/fetch_answer.log` and `/tmp/auto_installer.log` |
| Kernel panic or out of memory while loading | The node needs at least 6 GB of RAM, because the whole installer sits in memory |

## Tests

```bash
python3 -m unittest test_pxe_server.py
```

The TFTP test needs `curl`.
