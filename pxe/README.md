# PXE install: Proxmox VE on the Lenovo Tiny nodes

Reinstalls Proxmox VE on `pve1`, `pve2` and `pve3` (the ThinkCentre M720q and M710q Tinys) over the network with no USB stick and no questions asked. netboot.xyz runs in Docker on the Docker VM on `pve` (the always-on box), each node gets its own boot script by MAC address, and Proxmox's automated installer does the rest. I can wake a node with Wake-on-LAN from `pve`, walk away, and come back to a fresh node with the right name, IP address, password and SSH key.

**This wipes the node's disk.** Only machines with a `MAC-*.ipxe` file get the auto install. Anything else that network-boots just gets the normal netboot.xyz menu.

| File | What it is |
|---|---|
| [docker-compose.yml](docker-compose.yml) | netboot.xyz container (web UI, TFTP, asset web server) |
| [pxe-proxy.conf](pxe-proxy.conf) | dnsmasq proxyDHCP config, so the nodes find netboot.xyz without touching the Asus router |
| [build.sh](build.sh) | Builds each node's installer (kernel + initrd) and its `MAC-*.ipxe` boot script |
| [nodes.example.txt](nodes.example.txt) | Node list: name, IP, MAC, disk |
| [server.example.env](server.example.env) | The Docker VM's IP and asset port |
| [answer.example.toml](answer.example.toml) | Proxmox's install answers, shared by all nodes; `{{...}}` parts are filled per node |

## The quick version

1. BIOS on each node: network boot on, Secure Boot off, Wake-on-LAN on, disk first ([section 2](#2-bios-settings-on-the-lenovo-tiny)).
2. netboot.xyz container and dnsmasq on the Docker VM ([4](#4-set-up-netbootxyz-on-the-docker-vm), [5](#5-proxydhcp-with-dnsmasq)).
3. Fill in `nodes.txt`, `server.env` and `answer.toml` on `pve`, run `build.sh`, copy `out/` to the Docker VM ([6](#6-build-the-installers-on-pve)).
4. `wakeonlan <mac>` each node and wait ([7](#7-install)).
5. Join them into the cluster, then move the MAC files out of the way ([8](#8-after-the-install)).

## How it works

```mermaid
sequenceDiagram
    participant N as Node (pve1-3)
    participant R as Asus router
    participant D as dnsmasq on Docker VM
    participant X as netboot.xyz on Docker VM
    N->>R: Network boot: I need an IP address
    R-->>N: Here's an address
    D-->>N: Boot netboot.xyz.efi from the Docker VM (proxyDHCP)
    N->>X: TFTP: netboot.xyz.efi
    N->>X: TFTP: MAC-<my mac>.ipxe
    Note over N: 10 second menu, defaults to Install
    N->>X: HTTP: vmlinuz, initrd.img (answer file baked in)
    Note over N: Installs, reboots from disk
```

1. The node network-boots. The Asus router gives it an IP address like always.
2. dnsmasq on the Docker VM answers alongside the router with just the boot details (*proxyDHCP*). Stock Asus firmware can't set PXE options (next-server / boot file), which is why this is needed.
3. The node loads `netboot.xyz.efi` over TFTP. netboot.xyz looks for a file named after the node's MAC address before it shows its normal menu.
4. That file shows a 10 second menu. If nobody touches it, it downloads that node's Proxmox installer over HTTP and boots it.
5. The answer file is baked into each node's installer, so there's nothing to serve and nothing to answer. Proxmox installs, reboots, and boots from the disk.

## 1. Before reinstalling a node that's in the cluster

The cluster still remembers the old node, and a fresh install with the same name can't rejoin until it forgets. On one of the **other** nodes:

```bash
pvecm delnode pve3              # the node you're about to reinstall, while it's switched off
rm -r /etc/pve/nodes/pve3       # its leftover config
```

Move or back up any VMs and containers on that node first. With three nodes, the other two keep quorum while one is being reinstalled. Do one node at a time.

## 2. BIOS settings on the Lenovo Tiny

Do this once on each node. Plug in a monitor and keyboard, power it on and tap **F1** until the BIOS opens. Use the arrow keys to move, Enter to change a setting, and Esc to go back. Menu names are from the M720q; the M710q is the same or very close.

<!-- The pictures below are placeholders. Swap each one for a photo of that screen, keeping the file name. -->

### Network boot

<p align="center"><img src="images/bios-network-setup.jpg" width="600" alt="Devices, Network Setup screen"></p>

**Devices → Network Setup.** Set **Onboard Ethernet Controller** to *Enabled*, **Network Stack** to *Enabled* and **IPv4 PXE Support** to *Enabled*. Without Network Stack the network won't show up as a boot option in UEFI mode.

### Virtualization

<p align="center"><img src="images/bios-cpu-setup.jpg" width="600" alt="Advanced, CPU Setup screen"></p>

**Advanced → CPU Setup.** Set **Intel(R) Virtualization Technology** to *Enabled* (needed for VMs) and **VT-d** to *Enabled* (needed for passing PCI devices through to VMs).

### Power

<p align="center"><img src="images/bios-power.jpg" width="600" alt="Power screen"></p>

**Power.** Set **After Power Loss** to *Power On*, so the node starts again by itself after a power cut.

For Wake-on-LAN, set **Wake on LAN** to *Automatic* and **Enhanced Power Saving Mode** to *Disabled* (with it on, the network port is off when the node is shut down, so the magic packet never arrives). The exact names may differ a bit on the M710q.

### Secure Boot

<p align="center"><img src="images/bios-secure-boot.jpg" width="600" alt="Security, Secure Boot screen"></p>

**Security → Secure Boot.** Set **Secure Boot** to *Disabled*. The iPXE network loader isn't signed for Secure Boot, so the node refuses to run it otherwise.

### Boot order

<p align="center"><img src="images/bios-startup.jpg" width="600" alt="Startup screen"></p>

**Startup.** Set **CSM** to *Disabled* and **Boot Priority** to *UEFI First* (or *UEFI Only*). In **Primary Boot Sequence**, put the disk above the network entry (select it and use + / - to move it). A blank disk falls through to the network; an installed one boots normally.

If there's an **Automatic Boot Sequence** list, put the network entry at the top of that one. Lenovo uses the Automatic list when the node is woken by Wake-on-LAN and the Primary list when you press the power button, so a WoL wake network-boots and a normal power on boots the disk. That's what lets me reinstall from the Aoostar without touching the node.

While you're in the BIOS, write down the MAC address from **Main → System Summary** (it's also on the sticker on the bottom of the case). It goes in `nodes.txt`.

Press **F10** and confirm to save and restart.

### Starting a reinstall

<p align="center"><img src="images/bios-f12-menu.jpg" width="600" alt="F12 boot menu"></p>

When you want to reinstall a node, tap **F12** while it starts to open the one-time boot menu, and pick the network entry (named something like *PCI LAN* or *IPv4 Network*). This boots from the network once without changing the boot order.

## 3. Addresses

Give each node a fixed address outside the Asus router's DHCP pool (LAN → DHCP Server), the same addresses they have now if they're already set up. The installer writes the address into the node's network config, so the router doesn't need reservations for them. Wake-on-LAN and DHCP only work on the same network as the Docker VM, so the nodes have to be wired into the same LAN.

## 4. Set up netboot.xyz on the Docker VM

```bash
mkdir -p ~/homelab/netbootxyz && cd ~/homelab/netbootxyz
curl -O https://raw.githubusercontent.com/RandomRunt/Homelab/main/pxe/docker-compose.yml
mkdir config assets
docker compose up -d
```

Check `id -u` and `id -g` match `PUID` and `PGID` in the compose file. The TFTP server only sends files owned by that user, so a wrong owner shows up as "file not found" on the node.

The web UI is at `http://<docker-vm-ip>:3000`. Nothing needs changing in it, but it's handy for checking the menus folder and the TFTP log.

Ports on the Docker VM: UDP 67 and 4011 (dnsmasq), UDP 69 (TFTP), TCP 3000 (web UI), TCP 8081 (assets). 8080 is already taken by the touchscreen page, which is why assets are on 8081.

## 5. proxyDHCP with dnsmasq

The Asus router does DHCP for the LAN and can't hand out boot options, so dnsmasq adds them. This doesn't give out any addresses, so it won't fight the router.

```bash
sudo apt install dnsmasq          # TODO: confirm the Docker VM is Debian/Ubuntu
sudo curl -o /etc/dnsmasq.d/pxe-proxy.conf https://raw.githubusercontent.com/RandomRunt/Homelab/main/pxe/pxe-proxy.conf
sudo nano /etc/dnsmasq.d/pxe-proxy.conf   # fill in the TODOs
sudo systemctl restart dnsmasq
```

`port=0` turns off dnsmasq's DNS server, so it doesn't clash with anything listening on port 53.

If DHCP ever moves to OPNsense (VM112 now, or the edge box later), skip dnsmasq and set the network boot options there instead: next-server = the Docker VM's IP, UEFI 64-bit file name = `netboot.xyz.efi`.

## 6. Build the installers on `pve`

`proxmox-auto-install-assistant` comes from the Proxmox repos, so do this bit on `pve` itself, not the Docker VM.

```bash
apt install proxmox-auto-install-assistant cpio git
git clone https://github.com/RandomRunt/Homelab.git
cd Homelab/pxe
cp nodes.example.txt nodes.txt
cp server.example.env server.env
cp answer.example.toml answer.toml
```

Then fill in:

- **nodes.txt**: each node's IP, MAC and disk. `disk` is `nvme0n1` for an NVMe drive and `sda` for a SATA one; if you're not sure, boot the node once from any Linux USB (or netboot.xyz's live menu) and run `lsblk`.
- **server.env**: the Docker VM's IP.
- **answer.toml**: the `<...>` parts. Make the password hash with `openssl passwd -6`, and paste your SSH public key (`cat ~/.ssh/id_ed25519.pub` on your PC).

`nodes.txt`, `server.env` and `answer.toml` stay out of git (see [.gitignore](.gitignore)).

Download the latest Proxmox VE ISO from proxmox.com onto `pve`, then:

```bash
./build.sh ~/proxmox-ve_9.x-x.iso
scp -r out/assets/proxmox <docker-vm>:~/homelab/netbootxyz/assets/
scp out/menus/MAC-*.ipxe <docker-vm>:~/homelab/netbootxyz/config/menus/
```

Each node's `initrd.img` is about 1.7 GB, because the whole installer ISO rides inside it, so the nodes need plenty of RAM (16 GB is fine). Run `build.sh` again whenever `answer.toml` or `nodes.txt` changes, or a new Proxmox version comes out.

On the Docker VM, make sure the copied files belong to the `PUID` user: `sudo chown -R 1000:1000 ~/homelab/netbootxyz/config ~/homelab/netbootxyz/assets` (swap 1000 for your IDs).

## 7. Install

From `pve` (or anything on the LAN), wake the node:

```bash
apt install wakeonlan
wakeonlan <node-mac>
```

Or press the power button and tap **F12** → the network entry ([see above](#starting-a-reinstall)).

The node shows the netboot.xyz logo, then the 10 second menu, then starts the installer. Install takes about 5 to 10 minutes, then the node reboots into Proxmox at `https://<node-ip>:8006`. Do all three at once if you like.

To reinstall a node that's already running Proxmox without walking over to it, point its next boot at the network and reboot it:

```bash
efibootmgr                      # find the network entry, e.g. Boot0003* ... IPv4 ...
efibootmgr --bootnext 0003      # one boot only, the normal order comes back after
reboot
```

### Don't get stuck in a reinstall loop

The `MAC-*.ipxe` menu defaults to **Install** after 10 seconds. That's what makes it hands-off, and it's also how a node can wipe itself by accident if it network-boots when you didn't mean it to. Two things stop that:

- Keep the disk above the network in the **Primary Boot Sequence** (section 2), so a normal power on or reboot always boots the disk.
- When the cluster is set up, move the MAC files out of the way so a stray network boot just gets the normal netboot.xyz menu (which times out and boots the disk):

```bash
cd ~/homelab/netbootxyz/config/menus && mkdir -p ../disarmed && mv MAC-*.ipxe ../disarmed/
```

Move them back when it's time for the next reinstall.

## 8. After the install

1. On your PC, forget the old SSH host key: `ssh-keygen -R <node-ip>`.
2. On the new node, join the cluster: `pvecm add <ip-of-a-node-already-in-the-cluster>`.
3. Set up the package repositories (no-subscription) and update, the same as the other nodes.
4. Optional: so `pve` can wake the nodes later by name, set each node's MAC in Datacenter → node → System → Options → MAC address for Wake-on-LAN, then `pvenode wakeonlan pve1`.

## Troubleshooting

| What you see | Fix |
|---|---|
| "PXE-E16", "No offer received" or the node skips the network | Network Stack / IPv4 PXE Support off in the BIOS, dnsmasq not running (`journalctl -u dnsmasq`), or the node isn't on the same LAN |
| netboot.xyz loads but shows its normal menu, not the 10 second one | The `MAC-*.ipxe` name is wrong (lowercase, no colons, e.g. `MAC-aabbccddeeff.ipxe`), it isn't in `config/menus`, or it's owned by the wrong user |
| "DHCP proxy detected, press p" | Leave it, it carries on by itself after 4 seconds |
| A Secure Boot or "access denied" error | Turn Secure Boot off |
| Kernel downloads, then a kernel panic | Check `initrd=initrd.img` is still on the `kernel` line of the MAC file. Then check RAM: the whole installer sits in memory |
| Installer stops with an error about the answer file | Press Ctrl+Alt+F3 (or wait for the shell) and read `/tmp/fetch_answer.log` and `/tmp/auto_installer.log`. Check `answer.toml` with `proxmox-auto-install-assistant validate-answer` |
| Wake-on-LAN does nothing | Enhanced Power Saving Mode still on, Wake on LAN off in the BIOS, or the node was unplugged since its last proper shutdown (some boards only arm WoL after the OS shuts down cleanly) |
