#!/usr/bin/env bash
# Builds a Proxmox auto-install kernel and initrd for each node in nodes.txt,
# plus the netboot.xyz boot script that picks them up by MAC address.
# Run on pve (needs proxmox-auto-install-assistant and cpio).
# Usage: ./build.sh ~/proxmox-ve_9.x-x.iso
set -euo pipefail

iso=${1:?usage: ./build.sh <proxmox-ve.iso>}
cd "$(dirname "$0")"
source ./server.env   # NETBOOT_IP and ASSETS_PORT
rm -rf out && mkdir -p out/assets/proxmox out/menus

while read -r host cidr mac disk <&3; do
    mac=${mac,,}
    hex=${mac//:/}
    dir=out/assets/proxmox/$host
    mkdir -p "$dir"
    echo "== $host ($mac)"

    sed -e "s|{{hostname}}|$host|g" -e "s|{{cidr}}|$cidr|g" \
        -e "s|{{mac-hex}}|$hex|g" -e "s|{{disk}}|$disk|g" answer.toml > "$dir/answer.toml"
    proxmox-auto-install-assistant validate-answer "$dir/answer.toml"
    proxmox-auto-install-assistant prepare-iso "$iso" --fetch-from iso \
        --answer-file "$dir/answer.toml" --output "$dir" --pxe

    # The installer looks for /proxmox.iso inside the initrd, so pack the prepared ISO in.
    mv "$dir"/*.iso "$dir/proxmox.iso"
    truncate -s %4 "$dir/initrd.img"   # the kernel only finds a new cpio archive on a 4-byte boundary
    (cd "$dir" && echo proxmox.iso | cpio -o -H newc --quiet) >> "$dir/initrd.img"
    rm "$dir/proxmox.iso" "$dir/answer.toml"   # the answer file holds the password hash

    url=http://$NETBOOT_IP:$ASSETS_PORT/proxmox/$host
    cat > "out/menus/MAC-$hex.ipxe" <<EOF
#!ipxe
# $host: reinstalls Proxmox VE and WIPES THE DISK unless you pick something else in 10 seconds.
menu $host - Proxmox auto-install
item install Install Proxmox VE on $host (wipes the disk)
item local   Boot from local disk
item menu    netboot.xyz menu
choose --timeout 10000 --default install target || goto local
goto \${target}

:install
kernel $url/vmlinuz initrd=initrd.img ramdisk_size=16777216 rw quiet splash=silent proxmox-start-auto-installer
initrd $url/initrd.img
boot

:local
exit 1

:menu
chain menu.ipxe
EOF
done 3< <(grep -v '^\s*\(#\|$\)' nodes.txt)

echo "Done. Copy out/assets/proxmox to the netboot.xyz assets folder and out/menus/*.ipxe to its menus folder."
