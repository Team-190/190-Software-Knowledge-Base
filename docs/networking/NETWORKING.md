# 🌐 Networking

A robot is a small computer network on wheels. The robot controller, the radio, the vision coprocessors and the Driver
Station laptop are separate computers, and they only act like one robot because they can find each other and exchange
data. When they can't, perfectly good code looks broken: the Driver Station shows no communication, a camera never
reports a target, or a deploy hangs.

[Ethernet](../controls/hardware_communication/ETHERNET.md) and Wi-Fi move the bytes. This section is about everything on top of
that, the questions every message has to answer:

| Question | Answered by |
| --- | --- |
| Which computer is this for? | [IP addresses](./IP_ADDRESSES.md) |
| Which program on that computer, and must it arrive? | [Ports and transport](./PORTS_AND_TRANSPORT.md) |
| What's the address, if I only know a name? | [DNS and mDNS](./DNS.md) |
| How is all of it set up on our robot, and what do I check when it fails? | [The robot network](./ROBOT_NETWORK.md) |
| What do the bytes mean? | The protocol on top, usually [NetworkTables](../robot_code/NETWORKTABLES.md) |

## One Message, Start to Finish

A dashboard on the Driver Station laptop wants live values from the robot. In order:

1. It knows the robot by a name, `robot.local`, so it **looks up** the address: `10.1.90.2`.
2. It checks whether that address is on **its own network**. It is, so the message can go straight there.
3. It opens a connection to **port 5810**, where the robot program's NetworkTables server listens.
4. The laptop's Wi-Fi or Ethernet carries it to the radio, which passes it to the robot controller.

If any one of those steps fails, the dashboard is blank. That's why debugging a network means checking the steps one
at a time instead of guessing.
