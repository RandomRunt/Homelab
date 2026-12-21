"""Run with: python3 -m unittest test_pxe_server.py (from this folder)."""
import json
import socket
import struct
import subprocess
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path

import pxe_server as pxe

MAC = "aa:bb:cc:dd:ee:01"
NODES = {MAC: {"hostname": "pve1", "cidr": "10.0.0.11/24", "disk": "nvme0n1"}}
SERVER = "10.0.0.5"


def dhcp_packet(msg_type, mac=MAC, arch=b"\x00\x07", user_class=None):
    chaddr = bytes.fromhex(mac.replace(":", "")).ljust(16, b"\0")
    packet = struct.pack("!4B4s2s2s4s4s4s4s16s64s128s4s", 1, 1, 6, 0, b"\x12\x34\x56\x78",
                         b"\0\0", b"\x80\x00", b"\0" * 4, b"\0" * 4, b"\0" * 4, b"\0" * 4,
                         chaddr, b"", b"", b"\x63\x82\x53\x63")
    opts = [(53, bytes([msg_type])), (60, b"PXEClient:Arch:00007:UNDI:003016"),
            (93, arch), (97, b"\0" + b"u" * 16)]
    if user_class:
        opts.append((77, user_class))
    return packet + b"".join(bytes([c, len(v)]) + v for c, v in opts) + b"\xff"


class ProxyDhcpTest(unittest.TestCase):
    def test_uefi_discover_gets_ipxe_efi(self):
        reply = pxe.proxy_reply(dhcp_packet(1), SERVER, NODES, set(), want=1)
        self.assertEqual(reply[0], 2)
        self.assertEqual(reply[4:8], b"\x12\x34\x56\x78")
        self.assertEqual(reply[16:20], b"\0" * 4)  # proxyDHCP never hands out an address
        self.assertEqual(socket.inet_ntoa(reply[20:24]), SERVER)
        self.assertEqual(reply[108:236].rstrip(b"\0"), b"ipxe.efi")
        opts = pxe.dhcp_options(reply)
        self.assertEqual(opts[53], b"\x02")
        self.assertEqual(opts[60], b"PXEClient")
        self.assertEqual(opts[97], b"\0" + b"u" * 16)

    def test_bios_and_ipxe_boot_files(self):
        bios = pxe.proxy_reply(dhcp_packet(1, arch=b"\0\0"), SERVER, NODES, set(), want=1)
        self.assertEqual(pxe.dhcp_options(bios)[67], b"undionly.kpxe")
        ipxe = pxe.proxy_reply(dhcp_packet(1, user_class=b"iPXE"), SERVER, NODES, set(), want=1)
        self.assertEqual(pxe.dhcp_options(ipxe)[67], f"http://{SERVER}:8000/boot.ipxe".encode())

    def test_request_on_4011_gets_ack(self):
        reply = pxe.proxy_reply(dhcp_packet(3), SERVER, NODES, set(), want=3)
        self.assertEqual(pxe.dhcp_options(reply)[53], b"\x05")

    def test_stays_quiet(self):
        self.assertIsNone(pxe.proxy_reply(dhcp_packet(1, mac="11:22:33:44:55:66"), SERVER, NODES, set(), 1))
        self.assertIsNone(pxe.proxy_reply(dhcp_packet(1), SERVER, NODES, {MAC}, 1))  # already installed
        self.assertIsNone(pxe.proxy_reply(dhcp_packet(3), SERVER, NODES, set(), 1))  # REQUEST meant for the router
        self.assertIsNone(pxe.proxy_reply(b"junk", SERVER, NODES, set(), 1))


class AnswerTest(unittest.TestCase):
    def test_render(self):
        text = pxe.render_answer('fqdn = "{{hostname}}.x"\nf = "*{{mac-hex}}"', MAC, NODES[MAC])
        self.assertEqual(text, 'fqdn = "pve1.x"\nf = "*aabbccddee01"')

    def test_unfilled_placeholder_fails(self):
        with self.assertRaises(ValueError):
            pxe.render_answer("x = {{missing}}", MAC, NODES[MAC])

    def test_http_answer(self):
        done = set()
        pxe.Handler.answers, pxe.Handler.nodes, pxe.Handler.done = {MAC: "a = 1\n"}, NODES, done
        http = ThreadingHTTPServer(("127.0.0.1", 0), partial(pxe.Handler, directory=tempfile.gettempdir()))
        threading.Thread(target=http.serve_forever, daemon=True).start()
        url = f"http://127.0.0.1:{http.server_port}/answer"

        def post(macs):
            body = json.dumps({"network_interfaces": [{"link": "eno1", "mac": m} for m in macs]}).encode()
            return urllib.request.urlopen(urllib.request.Request(url, body))

        self.assertEqual(post(["00:00:00:00:00:01", MAC.upper()]).read(), b"a = 1\n")
        self.assertEqual(done, {MAC})
        with self.assertRaises(urllib.error.HTTPError):
            post(["11:22:33:44:55:66"])
        http.shutdown()


class CpioTest(unittest.TestCase):
    def test_append_is_aligned_and_complete(self):
        with tempfile.TemporaryDirectory() as tmp:
            src, out = Path(tmp, "iso"), Path(tmp, "initrd")
            src.write_bytes(b"ISO" * 1001)
            with open(out, "wb") as f:
                f.write(b"x" * 5)  # pretend the real initrd ends off a 4-byte boundary
                pxe.append_cpio(f, "proxmox.iso", src)
            data = out.read_bytes()
        start = 8
        self.assertEqual(data[start:start + 6], b"070701")
        size = int(data[start + 54:start + 62], 16)
        namesize = int(data[start + 94:start + 102], 16)
        self.assertEqual(data[start + 110:start + 110 + namesize], b"proxmox.iso\0")
        body = (start + 110 + namesize + 3) // 4 * 4
        self.assertEqual(size, 3003)
        self.assertEqual(data[body:body + size], b"ISO" * 1001)
        self.assertIn(b"TRAILER!!!", data[body + size:])


class TftpTest(unittest.TestCase):
    def test_curl_downloads_with_blksize(self):
        with tempfile.TemporaryDirectory() as tmp:
            src = Path(tmp, "ipxe.efi")
            src.write_bytes(bytes(range(256)) * 4000)  # ~1 MB, like the real ipxe.efi
            pxe.TFTP_FILES["ipxe.efi"] = src
            sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
            sock.bind(("127.0.0.1", 0))
            port = sock.getsockname()[1]
            sock.close()
            threading.Thread(target=pxe.serve_tftp, args=(port,), daemon=True).start()
            for blksize in ("512", "1468"):
                got = subprocess.run(["curl", "-s", "--tftp-blksize", blksize, f"tftp://127.0.0.1:{port}/ipxe.efi"],
                                     capture_output=True, check=True).stdout
                self.assertEqual(got, src.read_bytes())
            missing = subprocess.run(["curl", "-s", f"tftp://127.0.0.1:{port}/etc/passwd"], capture_output=True)
            self.assertNotEqual(missing.returncode, 0)


if __name__ == "__main__":
    unittest.main()
