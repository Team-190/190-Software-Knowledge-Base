# Records

A record is a class whose whole job is to hold a few values that never change. You list the values
once, in the header, and Java writes everything else: the constructor, a method to read each value,
`equals`, `hashCode` and `toString`.

## Declaring a Record

### Record Formula

```java
record [RecordName]([Type] [name], [Type] [name]) {}
```

```java run
// #setup
record Point(double x, double y) {}
// #endsetup
Point a = new Point(1.5, 2);
Point b = new Point(1.5, 2);

System.out.println(a);          // Point[x=1.5, y=2.0]
System.out.println(a.x());      // 1.5: the getter has the field's own name, no "get"
System.out.println(a.equals(b)); // true: same values, so equal
```

Written as a normal class, `Point` would need two `private final` fields, a constructor, two getters,
and three more methods. A record is all of that in one line, and it can't drift out of date when you
add a value.

## What a Record Can't Do

- Its values are `final`: there are no setters. To "change" one, make a new record.
- It can't extend another class (it already extends `Record`), but it can implement interfaces.
- It can't have other instance fields beyond the ones in its header.

## Checking the Values: the Compact Constructor

A record can still refuse bad values. A **compact constructor** has no parameter list: it runs before
the fields are set, with the header's names as its parameters.

```java run
// #setup
record Range(double min, double max) {
    Range {
        if (min > max) {
            throw new IllegalArgumentException("min is bigger than max");
        }
    }
}
// #endsetup
System.out.println(new Range(0, 10));
try {
    new Range(10, 0);
} catch (IllegalArgumentException e) {
    System.out.println("refused: " + e.getMessage());
}
```

## Methods on a Record

A record can have methods of its own, and static ones, like any class:

```java run
// #setup
record Point(double x, double y) {
    double distanceTo(Point other) {
        return Math.hypot(other.x - x, other.y - y);
    }

    static Point origin() {
        return new Point(0, 0);
    }
}
// #endsetup
System.out.println(Point.origin().distanceTo(new Point(3, 4))); // 5.0
```

## Records in Robot Code

Records are everywhere a few values travel together: a vision measurement (a pose, a timestamp and
how much to trust it), a setpoint for a mechanism, or one row of a shot table. WPILib's own
`Pose2d` and `Translation2d` are written as classes, but they act like records: you never change one,
you make a new one.

Use a record when the thing *is* its values. Use a normal class when it has state that changes, like
a subsystem.
