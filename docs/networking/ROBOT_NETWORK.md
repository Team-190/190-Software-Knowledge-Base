# 🤖 The Robot Network

This page puts [addresses](./IP_ADDRESSES.md), [ports](./PORTS_AND_TRANSPORT.md) and [names](./DNS.md) together on 190's robot, where every address starts with `10.1.90`.

:::caution Living Documentation
These numbers follow WPILib's documentation for SystemCore and the VH-109 radio as of December 2026. If something disagrees, trust
[WPILib's IP configuration page](https://docs.wpilib.org/en/stable/docs/networking/networking-introduction/ip-configurations.html).
:::

## Who Is Where

```mermaid
flowchart LR
  DS["Driver Station laptop<br/>10.1.90.5, or DHCP"] -. "Wi-Fi, through the field at events" .- R["Radio<br/>10.1.90.1"]
  R --- C["Robot controller<br/>10.1.90.2"]
  R --- V["Vision coprocessor<br/>10.1.90.11"]
```

| Address | Device |
| --- | --- |
| `10.1.90.1` | Radio |
| `10.1.90.2` | Robot controller |
| `10.1.90.3` | Reserved for the field |
| `10.1.90.4` | Field access point: the gateway at events |
| `10.1.90.5` | Driver Station, if it's set by hand |
| `10.1.90.6` to `.19` | **Our static devices**: coprocessors, cameras |
| `10.1.90.20` to `.199` | Handed out by the field's DHCP |
| `10.1.90.200` to `.219` | Handed out by the radio's DHCP |

Give coprocessors a static address from **.6 to .19** and write it down where the whole team can see it (`.11` above is just an example). An
address from a DHCP range can work for weeks, then collide with a laptop at an event.

## At Home and On the Field

In the shop, your laptop joins the robot's network directly: the radio's Wi-Fi, or a cable. At an event, the radio joins the
**field's** network instead, and the Driver Station is plugged into the field. Three things change:

- The field's DHCP gives the Driver Station its address, so leave the laptop on automatic (DHCP).
- Only the ports the game manual allows get through. See [Ports and Transport](./PORTS_AND_TRANSPORT.md#firewalls-and-the-field).
- Wireless bandwidth is limited and shared by everything you send. Camera streams use the most, so lower their resolution and frame rate first.

## When It Doesn't Work

Go in order, and stop at the first step that fails. That's where the problem is.

1. **Lights and cables.** Does the radio have power? Are the Ethernet lights on at both ends?
2. **The right network.** Is the laptop on the robot's Wi-Fi or cable, and *disconnected from every other network*? Its own address
   should start with `10.1.90` (or `169.254` on a cable straight to the controller). `ipconfig` on Windows shows it; `ip addr` on Linux.
3. **The address.** `ping 10.1.90.2`. If it fails, set the laptop's adapter to automatic (DHCP), turn off its other adapters, and try
   again. Then try USB, to tell a dead controller from a bad connection.
4. **The name.** `ping robot.local`. If only this fails, it's [mDNS](./DNS.md).
5. **The port.** Ping works but the program doesn't? Look for a firewall on the laptop, or a robot program that isn't running.

:::tip
Before an event, test with the laptop's firewall on, only the robot's network connected, and every coprocessor plugged in. That's the closest
you can get to the field in the shop.
:::

If a device works alone but not together with the others, suspect two devices with the same address. If it drops out when the robot moves, suspect
[the radio's power and cables](../hardware_context/RADIO.md#powering-the-radio) before the code.
