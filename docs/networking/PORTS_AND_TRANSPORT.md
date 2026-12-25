# 🚪 Ports and Transport

An [IP address](./IP_ADDRESSES.md) gets a message to the right computer. But a robot controller runs many programs at once: the robot
code, a web dashboard, a deploy service. A **port** is a number from 1 to 65535 that says which one the message is
for. If the address is an apartment building, the port is the apartment.

A program that waits for messages **listens** on a port, and only one program can listen on a given port at a time. That's the reason
for "address already in use" when a second simulation is started while the first is still running.

An address and port are written together with a colon: `10.1.90.2:5810`.

| Port | Used for |
| --- | --- |
| 22 | SSH, a remote terminal |
| 80 | Web pages |
| 5353 | mDNS, finding devices by [name](./DNS.md) |
| 5810 | [NetworkTables](../robot_code/NETWORKTABLES.md) (NT4) |

## TCP and UDP

Networks lose messages. The two main **transport protocols** handle that in opposite ways.

**TCP** is a phone call. The two sides connect first, everything arrives complete and in order, and anything lost is sent
again. The cost is waiting: one lost packet holds up everything behind it.

**UDP** is shouting across a room. Each message is sent once, with no connection and no check that anyone heard. The cost is
that some never arrive, but nothing ever waits for an old one.

| | TCP | UDP |
| --- | --- | --- |
| Arrives? | Yes, or you get an error | Maybe |
| In order? | Yes | Not always |
| After a loss | Waits and resends | Carries on |
| Good for | Code deploys, web pages, NetworkTables | Joystick data, live video |

Joystick data shows why UDP is useful. If one update is lost, the next arrives a few milliseconds later with where the stick is
*now*. Stopping to resend the old position would only make the robot react late.

## Firewalls, and the Field

A **firewall** blocks ports. One on a laptop is a common reason the Driver Station can't see the robot while a teammate's
laptop can.

The competition field blocks ports too. Only the ones listed in the game manual (rule R704 in recent seasons) get through
between the Driver Station and the robot. A dashboard or camera stream on any other port works perfectly in the shop, then
goes dark in the first match. **Check that list every season before choosing a port.**
