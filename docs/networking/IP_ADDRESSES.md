# 🏠 IP Addresses

An **IP address** says which computer a message is for, the way a street address says which house a letter is for. An IPv4
address is four numbers from 0 to 255, like `10.1.90.2`.

## Addresses Come From the Team Number

Every device on an FRC robot has an address of the form `10.TE.AM.x`. `AM` is the last two digits of the team number and
`TE` is whatever comes before them:

| Team | TE | AM | Robot controller |
| --- | --- | --- | --- |
| 190 | 1 | 90 | `10.1.90.2` |
| 1220 | 12 | 20 | `10.12.20.2` |
| 12345 | 123 | 45 | `10.123.45.2` |

That's how many robots share a field without mixing up their messages: each one is its own network, and you can
work out any team's addresses from its number.

## The Subnet Mask: Who Is Nearby?

Before sending, a computer has to decide whether the other address is on its own network. The **subnet mask** tells it which part
of the address to compare. With `255.255.255.0`, the first three numbers must match:

- `10.1.90.5` and `10.1.90.2`: the same network, so send it directly.
- `10.1.90.5` and `10.2.54.2`: different networks, so give it to the **gateway**, the device that passes messages on to
  other networks.

A wrong mask is a confusing bug, because the address itself looks fine.

## Static or DHCP

A device gets its address in one of two ways:

- **Static:** someone typed it into the device. It never changes, which is what you want for things others have to find,
  like a vision coprocessor.
- **DHCP:** the device asks when it joins, and a DHCP server (on a robot, the radio) lends it a free one. It just works, but
  the address can be different next time. It's right for laptops.

Two devices with the **same address** break each other, often on and off, which makes it look like a loose cable. That's
why static addresses must stay outside the ranges DHCP hands out. [The robot network](./ROBOT_NETWORK.md) has the ranges.

## Addresses Worth Recognizing

| Address | What it tells you |
| --- | --- |
| `127.0.0.1` (`localhost`) | This same computer. A simulated robot is here. |
| `10.TE.AM.x` | A robot's network. |
| `192.168.x.x` | Usually home or school Wi-Fi: this laptop isn't on the robot's network. |
| `169.254.x.x` | The device asked for an address and nobody answered, so it made one up. Expected on a cable straight to the robot; anywhere else, look for a DHCP or cable problem. |
