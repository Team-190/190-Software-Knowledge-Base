# The Builder Pattern

A constructor with many parameters is hard to read: `new Arm(40, 2.5, 0.1, true, 3)` says nothing
about what each number means, and swapping two of them still compiles. A **builder** sets an
object up one named setting at a time, then makes it.

```java
Calculator calc = Calculator.builder()
    .places(2)
    .angleMode(AngleMode.RADIANS)
    .build();
```

Every setting is named, they can come in any order, and anything left out keeps its default.

## Writing a Builder

### Builder Formula

```java
public class [Thing] {
    public static Builder builder() {
        return new Builder();
    }

    public static class Builder {
        private [Type] [setting] = [default];

        public Builder [setting]([Type] [setting]) {
            this.[setting] = [setting];
            return this; // so the calls chain
        }

        public [Thing] build() {
            return new [Thing]([setting]);
        }
    }
}
```

```java run
// #setup
class Pizza {
    private final String size;
    private final boolean cheese;

    private Pizza(String size, boolean cheese) {
        this.size = size;
        this.cheese = cheese;
    }

    static Builder builder() {
        return new Builder();
    }

    public String toString() {
        return size + (cheese ? " with cheese" : " plain");
    }

    static class Builder {
        private String size = "medium";
        private boolean cheese = true;

        Builder size(String size) {
            this.size = size;
            return this;
        }

        Builder cheese(boolean cheese) {
            this.cheese = cheese;
            return this;
        }

        Pizza build() {
            return new Pizza(size, cheese);
        }
    }
}
// #endsetup
System.out.println(Pizza.builder().size("large").build());  // large with cheese
System.out.println(Pizza.builder().cheese(false).build());   // medium plain
```

The key is `return this;`: each setter gives back the same builder, so the next call goes straight on.

## Checking Settings

A builder is a good place to refuse bad values, either in each setter or all together in `build()`,
before a half-set-up object ever exists:

```java
public Builder places(int places) {
    if (places < 0 || places > 15) {
        throw new IllegalArgumentException("places must be 0 to 15");
    }
    this.places = places;
    return this;
}
```

## Builders in Robot Code

Robot libraries use builders, or the same chained style, for objects with many settings:

- CTRE's Phoenix 6 configs chain: `new TalonFXConfiguration().withSlot0(new Slot0Configs().withKP(2))`.
- GompeiLib's mechanism constants use Lombok's `@Builder`, which writes the whole Builder class for you
  from the fields.
- WPILib's `TrapezoidProfile.Constraints` and `SwerveDriveKinematics` keep plain constructors because
  they only have a few values.

A good rule: past three or four settings, or when most have sensible defaults, reach for a builder.
