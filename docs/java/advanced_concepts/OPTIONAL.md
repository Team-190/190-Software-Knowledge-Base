# Optional

`Optional<T>` is a box that holds either one value or nothing. A method that gives back an `Optional`
says, in its type, "there might not be an answer", so everyone calling it knows to check. A method
that gives back `null` instead says nothing, and the first sign of trouble is a
`NullPointerException`.

## Making One

```java
Optional<String> some = Optional.of("2 + 3");   // holds a value (never null)
Optional<String> none = Optional.empty();       // holds nothing
Optional<String> maybe = Optional.ofNullable(x); // empty if x is null
```

## Getting the Value Out

### Check, Then Get

```java run
import java.util.Optional;

Optional<String> last = Optional.of("2 + 3");
if (last.isPresent()) {
    System.out.println("last: " + last.get());
}
```

`get()` on an empty Optional throws, so only call it after checking.

### A Default

```java run
import java.util.Optional;

Optional<Double> reading = Optional.empty();
double distance = reading.orElse(0.0); // the value, or 0.0 if there's none
System.out.println(distance);
```

### Do Something With It, or Something Else

```java run
import java.util.Optional;

Optional<String> last = Optional.empty();
last.ifPresentOrElse(
    line -> System.out.println("again: " + line),
    () -> System.out.println("nothing to run again"));
```

### Change the Value Inside

`map` changes the value if there is one, and stays empty if there isn't:

```java run
import java.util.Optional;

Optional<String> text = Optional.of("42");
Optional<Integer> number = text.map(Integer::parseInt);
System.out.println(number.orElse(-1)); // 42
```

## Optional in Robot Code

WPILib uses `Optional` wherever an answer isn't always there. The best-known one:
`DriverStation.getAlliance()` gives back an `Optional<Alliance>`, because before the robot connects
to the field there is no alliance yet. Vision code does the same: a camera that sees no tag gives
back an empty Optional, not a made-up pose.

```java
DriverStation.getAlliance().ifPresent(alliance -> {
    // flip the path for red
});
```

Use `Optional` for return values that might be missing. Don't use it for fields or parameters: there,
a plain value (and a clear rule about when it's set) reads better.
