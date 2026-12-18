# TODO date: AdGuard LXC ate every free IP on the network

## Summary

I left the AdGuard LXC (106) on DHCP instead of giving it a static IP. It worked for a while, then it kept asking for new addresses until there were none left on the network.

## Impact

The DHCP pool ran out, so nothing new could get an address.

TODO: what actually stopped working and for how long.

## Timeline

I didn't write times down when this happened, so this is just the order of things.

| Time | What happened |
|---|---|
| TODO | Set up AdGuard in an LXC. Was too lazy to set a static IP so left it on DHCP. |
| TODO | Worked fine for a while. |
| TODO | The LXC started picking up new addresses over and over until the pool was empty. |
| TODO | Set a static IP on the LXC. Problem went away. |

## What caused it

Not confirmed. I never got to the bottom of it at the time.

My best guess is lease churn. Each time the container asked for an address it looked like a new device to the DHCP server (a different client ID or MAC), so it got handed a fresh IP while the old leases were still held. Do that enough times and the pool is gone.

Things I've ruled out or still need to check:

- I don't think AdGuard's own DHCP server was turned on, so it's unlikely it was handing out the addresses itself.
- TODO: check what the DHCP server's lease table looked like (same MAC or different ones).
- TODO: check how the LXC's network was set up in Proxmox at the time.

## How I fixed it

Gave the AdGuard LXC a static IP. It hasn't happened since.

## What I changed so it doesn't happen again

- AdGuard has a static IP now.
- TODO: anything else, e.g. static IPs or DHCP reservations for the other infra LXCs and VMs.

## What I learnt

A DNS server needs a static IP. Every device on the network is told to send its DNS queries to one address. If that address changes, they keep asking the old one and DNS is dead for everyone until it's fixed, even though the internet itself is fine.

Same goes for anything else other things point at, like the router, the NAS and the VPN.

Also, "it's working so I'll sort it later" is how I ended up here.
