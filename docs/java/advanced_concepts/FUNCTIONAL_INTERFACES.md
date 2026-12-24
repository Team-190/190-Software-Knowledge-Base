# Functional Interfaces

A functional interface is an interface with exactly one abstract method. That one method is what
makes lambdas work: when Java sees a lambda where a functional interface is expected, the lambda
becomes that method. See [Lambda Expressions](./LAMBDAS.md) for the syntax.

You can write your own, but `java.util.function` already has one for almost every shape of function.
Knowing them by name makes robot code much easier to read.

## The Common Ones

| Interface | Takes | Gives back | Its method | Example |
| --- | --- | --- | --- | --- |
| `Supplier<T>` | nothing | a T | `get()` | `() -> gyro.getAngle()` |
| `Consumer<T>` | a T | nothing | `accept(t)` | `volts -> motor.setVoltage(volts)` |
| `Function<T, R>` | a T | an R | `apply(t)` | `meters -> meters * 39.37` |
| `Predicate<T>` | a T | a boolean | `test(t)` | `x -> x > 0` |
| `BiFunction<T, U, R>` | a T and a U | an R | `apply(t, u)` | `(a, b) -> a + b` |
| `Runnable` | nothing | nothing | `run()` | `() -> System.out.println("hi")` |

For numbers there are versions without boxing, like `DoubleSupplier` (`getAsDouble()`),
`DoubleUnaryOperator` (`applyAsDouble(x)`) and `BooleanSupplier` (`getAsBoolean()`).

```java run
import java.util.function.*;

DoubleUnaryOperator square = x -> x * x;
DoubleSupplier five = () -> 5;
Predicate<String> isEmpty = String::isEmpty;

System.out.println(square.applyAsDouble(five.getAsDouble())); // 25.0
System.out.println(isEmpty.test(""));                         // true
```

## Functions as Values

Because a lambda is a value, you can keep functions in variables, lists and maps, and choose one
while the program runs:

```java run
import java.util.Map;
import java.util.function.DoubleUnaryOperator;

Map<String, DoubleUnaryOperator> functions = Map.of(
    "sqrt", Math::sqrt,
    "double", x -> x * 2);

System.out.println(functions.get("sqrt").applyAsDouble(16)); // 4.0
```

## Suppliers in Robot Code

Suppliers are how commands read live values. A command made with `() -> controller.getLeftY()`
asks the controller every loop, but one made with `controller.getLeftY()` would read it once, when
the command was made, and drive forever at that speed.

```java
// Reads the stick every loop:
drive.setDefaultCommand(drive.joystickDrive(() -> -controller.getLeftY(), () -> -controller.getRightX()));
```

`BooleanSupplier` is what a `Trigger` wraps, and `Runnable` is what `Commands.runOnce` takes.
