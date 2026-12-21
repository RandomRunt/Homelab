#!/usr/bin/env python3
"""Network-install Proxmox VE on the Lenovo Tiny nodes. Setup and use: README.md.

  build ISO   turn a Proxmox VE ISO into a kernel and initrd that boot over the network
  serve       answer PXE boots and hand each node its own answer file

Only machines listed in pxe.toml are booted. The router keeps handing out IP
addresses; this script only adds the boot details (proxyDHCP), so nothing on
the router changes.
"""
import argparse
import gzip
import json
import re
import shutil
import socket
import struct
import subprocess
import sys
import tempfile
import threading
import tomllib
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = HERE / "out"
HTTP_PORT = 8000
KERNEL_ARGS = "ramdisk_size=16777216 rw quiet splash=silent proxmox-start-auto-installer"
# From Debian's `ipxe` package (apt install ipxe).
TFTP_FILES = {
    "ipxe.efi": Path("/usr/lib/ipxe/ipxe.efi"),  # UEFI
    "undionly.kpxe": Path("/usr/lib/ipxe/undionly.kpxe"),  # legacy BIOS
}


# ---------- config ----------

def load_config():
    cfg = tomllib.loads((HERE / "pxe.toml").read_text())
    nodes = {mac.lower().replace("-", ":"): node for mac, node in cfg["nodes"].items()}
    return cfg["server-ip"], nodes


def render_answer(template, mac, node):
    """Fill {{key}} placeholders in answer.toml from the node's entry in pxe.toml."""
    values = {**node, "mac": mac, "mac-hex": mac.replace(":", "")}
    for key, value in values.items():
        template = template.replace("{{" + key + "}}", str(value))
    if missing := re.findall(r"\{\{[\w-]+\}\}", template):
        raise ValueError(f"{node.get('hostname', mac)}: pxe.toml has nothing for {', '.join(missing)}")
    return template


# ---------- build ----------

def append_cpio(f, name, src):
    """Append `src` to the open file as a one-file newc cpio archive named `name`."""
    size = src.stat().st_size
    if size >= 2**32:
        sys.exit("newc cpio can't hold a file of 4 GiB or more")

    def pad():
        f.write(b"\0" * (-f.tell() % 4))

    def header(entry_name, mode, filesize):
        encoded = entry_name.encode() + b"\0"
        # ino mode uid gid nlink mtime filesize devmajor devminor rdevmajor rdevminor namesize check
        fields = (1, mode, 0, 0, 1, 0, filesize, 0, 0, 0, 0, len(encoded), 0)
        f.write(b"070701" + b"".join(b"%08X" % v for v in fields) + encoded)
        pad()

    pad()  # the kernel only finds a new archive on a 4-byte boundary
    header(name, 0o100644, size)
    with open(src, "rb") as s:
        shutil.copyfileobj(s, f, 16 * 2**20)
    pad()
    header("TRAILER!!!", 0, 0)


def build(iso, server_ip):
    """prepare-iso --pxe gives vmlinuz, initrd.img and a trimmed ISO the installer
    expects at /proxmox.iso. Packing the ISO into the initrd makes one file that
    boots the same in UEFI and BIOS, without relying on iPXE to name it."""
    work = OUT / "prepared"
    shutil.rmtree(work, ignore_errors=True)
    work.mkdir(parents=True)
    subprocess.run(
        ["proxmox-auto-install-assistant", "prepare-iso", str(iso),
         "--fetch-from", "http", "--url", f"http://{server_ip}:{HTTP_PORT}/answer",
         "--output", str(work), "--pxe"],  # --pxe last: some versions take a value after it
        check=True,
    )
    prepared_iso = next(work.glob("*.iso"))
    shutil.move(work / "vmlinuz", OUT / "vmlinuz")
    with open(OUT / "initrd.img", "wb") as f:
        with open(work / "initrd.img", "rb") as raw:
            magic = raw.read(2)
        if magic == b"\x1f\x8b":
            with gzip.open(work / "initrd.img") as g:
                shutil.copyfileobj(g, f, 16 * 2**20)
        else:  # older assistants leave it zstd
            subprocess.run(["zstd", "-dc", str(work / "initrd.img")], stdout=f, check=True)
        append_cpio(f, "proxmox.iso", prepared_iso)
    shutil.rmtree(work)
    print(f"Built {OUT / 'vmlinuz'} and {OUT / 'initrd.img'}")


# ---------- proxyDHCP ----------

def dhcp_options(packet):
    opts, i = {}, 240
    while i + 1 < len(packet) and packet[i] != 255:
        if packet[i] == 0:
            i += 1
            continue
        opts[packet[i]] = packet[i + 2:i + 2 + packet[i + 1]]
        i += 2 + packet[i + 1]
    return opts


def boot_file(opts, server_ip):
    if opts.get(77) == b"iPXE":  # iPXE is running: give it the boot script
        return f"http://{server_ip}:{HTTP_PORT}/boot.ipxe"
    if opts.get(93, b"\0\0") == b"\0\0":  # client arch 0 = legacy BIOS
        return "undionly.kpxe"
    return "ipxe.efi"


def proxy_reply(packet, server_ip, nodes, done, want):
    """The proxyDHCP answer to a PXE client's DHCP packet, or None to stay quiet."""
    if len(packet) < 240 or packet[0] != 1 or packet[236:240] != b"\x63\x82\x53\x63":
        return None
    opts = dhcp_options(packet)
    mac = ":".join(f"{b:02x}" for b in packet[28:34])
    msg_type = opts.get(53, b"\0")[0]
    if not opts.get(60, b"").startswith(b"PXEClient") or msg_type != want:
        return None
    if mac not in nodes or mac in done:
        return None
    bootfile = boot_file(opts, server_ip)
    server = socket.inet_aton(server_ip)
    reply = struct.pack(
        "!4B4s2s2s4s4s4s4s16s64s128s4s",
        2, 1, 6, 0, packet[4:8], b"\0\0", packet[10:12], packet[12:16],
        b"\0" * 4, server, b"\0" * 4, packet[28:44], b"", bootfile.encode(),
        b"\x63\x82\x53\x63",
    )
    out = [
        (53, bytes([2 if msg_type == 1 else 5])),  # DISCOVER -> OFFER, REQUEST -> ACK
        (54, server),
        (60, b"PXEClient"),
        (43, b"\x06\x01\x08\xff"),  # PXE discovery control 8: just download the boot file
        (66, server_ip.encode()),
        (67, bootfile.encode()),
    ]
    if 97 in opts:  # UEFI firmware wants its machine UUID echoed back
        out.append((97, opts[97]))
    for code, value in out:
        reply += bytes([code, len(value)]) + value
    print(f"PXE  {nodes[mac]['hostname']} ({mac}) -> {bootfile}")
    return reply + b"\xff"


def serve_proxy_dhcp(port, server_ip, nodes, done):
    """Port 67 hears the broadcast DISCOVER; port 4011 hears the follow-up REQUEST.
    REQUESTs on 67 are for the router, so they're left alone."""
    want = 1 if port == 67 else 3
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    s.setsockopt(socket.SOL_SOCKET, socket.SO_BROADCAST, 1)
    s.bind(("", port))
    while True:
        packet, addr = s.recvfrom(4096)
        reply = proxy_reply(packet, server_ip, nodes, done, want)
        if reply:
            s.sendto(reply, ("255.255.255.255", 68) if port == 67 else addr)


# ---------- TFTP (read-only, just the two iPXE loaders) ----------

def tftp_send(data, client, opts):
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    s.settimeout(2)
    blksize = 512
    oack = {}
    if "blksize" in opts:
        blksize = max(8, min(int(opts["blksize"]), 1468))
        oack["blksize"] = blksize
    if "tsize" in opts:
        oack["tsize"] = len(data)

    def send(packet, block):
        for _ in range(5):
            s.sendto(packet, client)
            try:
                while True:
                    reply, addr = s.recvfrom(1500)
                    if addr != client:
                        continue
                    op = struct.unpack("!H", reply[:2])[0]
                    if op == 5:  # client cancelled, e.g. it only wanted tsize
                        return False
                    if op == 4 and struct.unpack("!H", reply[2:4])[0] == block & 0xFFFF:
                        return True
            except socket.timeout:
                continue
        return False

    with s:
        if oack:
            body = b"".join(f"{k}\0{v}\0".encode() for k, v in oack.items())
            if not send(b"\x00\x06" + body, 0):
                return
        block = 1
        while True:
            chunk = data[(block - 1) * blksize:block * blksize]
            if not send(struct.pack("!HH", 3, block & 0xFFFF) + chunk, block):
                return
            if len(chunk) < blksize:
                return
            block += 1


def serve_tftp(port):
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    s.bind(("", port))
    while True:
        packet, client = s.recvfrom(1500)
        if packet[:2] != b"\x00\x01":  # read requests only
            continue
        parts = packet[2:].split(b"\0")
        name = parts[0].decode(errors="replace").lstrip("/")
        opts = {parts[i].decode().lower(): parts[i + 1].decode() for i in range(2, len(parts) - 2, 2)}
        if name not in TFTP_FILES:  # fixed list: nothing else on disk can be read
            s.sendto(b"\x00\x05\x00\x01File not found\0", client)
            continue
        print(f"TFTP {client[0]} {name}")
        data = TFTP_FILES[name].read_bytes()
        threading.Thread(target=tftp_send, args=(data, client, opts), daemon=True).start()


# ---------- HTTP: boot script, kernel, initrd, answer files ----------

class Handler(SimpleHTTPRequestHandler):
    answers = {}  # mac -> rendered answer.toml
    nodes = {}
    done = set()

    def do_POST(self):
        if self.path != "/answer":
            return self.send_error(404)
        try:
            info = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
            macs = [nic["mac"].lower() for nic in info["network_interfaces"]]
        except (ValueError, KeyError, TypeError):
            return self.send_error(400, "Expected the installer's system info JSON")
        mac = next((m for m in macs if m in self.answers), None)
        if mac is None:
            print(f"ANSWER no node in pxe.toml for {macs}")
            return self.send_error(404, "Not a node in pxe.toml")
        body = self.answers[mac].encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/toml")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)
        self.done.add(mac)  # it's installing now: don't PXE-boot it again after the reboot
        print(f"ANSWER {self.nodes[mac]['hostname']} ({mac}) is installing")


def serve(dhcp_ports=(67, 4011), tftp_port=69):
    server_ip, nodes = load_config()
    if not (OUT / "initrd.img").exists():
        sys.exit("Run `build` first")
    template = (HERE / "answer.toml").read_text()
    answers = {mac: render_answer(template, mac, node) for mac, node in nodes.items()}
    with tempfile.TemporaryDirectory() as tmp:  # not in out/: that's served to the whole LAN
        for mac, answer in answers.items():
            path = Path(tmp, f"{nodes[mac]['hostname']}.toml")
            path.write_text(answer)
            subprocess.run(["proxmox-auto-install-assistant", "validate-answer", str(path)], check=True)
    for path in TFTP_FILES.values():
        if not path.exists():
            sys.exit(f"{path} is missing: apt install ipxe")
    (OUT / "boot.ipxe").write_text(
        "#!ipxe\n"
        f"kernel http://{server_ip}:{HTTP_PORT}/vmlinuz initrd=initrd.img {KERNEL_ARGS}\n"
        f"initrd http://{server_ip}:{HTTP_PORT}/initrd.img\n"
        "boot\n"
    )

    done = set()
    Handler.answers, Handler.nodes, Handler.done = answers, nodes, done
    for port in dhcp_ports:
        threading.Thread(target=serve_proxy_dhcp, args=(port, server_ip, nodes, done), daemon=True).start()
    threading.Thread(target=serve_tftp, args=(tftp_port,), daemon=True).start()
    http = ThreadingHTTPServer(("", HTTP_PORT), partial(Handler, directory=str(OUT)))
    print(f"Ready for: {', '.join(n['hostname'] for n in nodes.values())}. Ctrl+C to stop.")
    try:
        http.serve_forever()
    except KeyboardInterrupt:
        pass


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("build").add_argument("iso", type=Path, help="Proxmox VE ISO, 8.4 or newer")
    sub.add_parser("serve")
    args = parser.parse_args()
    if args.command == "build":
        build(args.iso, load_config()[0])
    else:
        serve()


if __name__ == "__main__":
    main()
