# 📖 DNS and mDNS

People remember names and computers use [addresses](./IP_ADDRESSES.md). **DNS**, the Domain Name System, is the phone book that turns one into the other.
When you open `frc190code.com`, your laptop first asks a DNS server for its address, then connects to that address.

## Names on a Robot: mDNS

A robot has no DNS server, and usually no internet. Instead it uses **mDNS** (multicast DNS), where there's no phone book at all:
your laptop asks *everyone* on the local network, "who is `robot.local`?", and the robot answers for itself.

That's what a name ending in `.local` means. With SystemCore, the robot controller is `robot.local`. On the roboRIO it was
`roboRIO-190-FRC.local`, with the team number in the name.

mDNS has limits worth knowing:

- It only works on **the same local network**. It doesn't cross to another one.
- It uses **UDP port 5353**, so a firewall that blocks that port breaks it.
- Being connected to **another network** at the same time can break it: that network's DNS server may answer that no such name exists.

## Name or Address?

The most useful test in robot networking is to try both:

```sh
ping robot.local
ping 10.1.90.2
```

| Name | Address | So the problem is |
| --- | --- | --- |
| works | works | Not the network. Look at the program you're using. |
| fails | works | Only the name lookup. Use the address for now; check the firewall and disconnect from other networks. |
| fails | fails | The connection itself. Go to [the robot network](./ROBOT_NETWORK.md#when-it-doesnt-work). |

For code that has to work in every match, like a coprocessor finding the robot, prefer the team number or a static address. It's one less
thing that can fail.
