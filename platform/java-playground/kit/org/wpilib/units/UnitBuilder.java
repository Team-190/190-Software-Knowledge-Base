// Copyright (c) FIRST and other WPILib contributors.
// Open Source Software; you can modify and/or share it under the terms of
// the WPILib BSD license file in the root directory of this project.

// Practice kit stand-in (platform/java-playground): WPILib's UnitBuilder without reflection.

package org.wpilib.units;

import java.util.Objects;

public final class UnitBuilder<U extends Unit> {
  private final U m_base;
  private UnaryFunction m_fromBase = UnaryFunction.IDENTITY;
  private UnaryFunction m_toBase = UnaryFunction.IDENTITY;
  private String m_name;
  private String m_symbol;

  public UnitBuilder(U base) {
    this.m_base = Objects.requireNonNull(base, "Base unit cannot be null");
  }

  public UnitBuilder<U> offset(double offset) {
    m_toBase = derivedValue -> derivedValue + offset;
    m_fromBase = baseValue -> baseValue - offset;
    return this;
  }

  // NOTE: This method lives here instead of in MappingBuilder because inner classes can't
  // define static methods prior to Java 16.
  private static double mapValue(
      double value, double inMin, double inMax, double outMin, double outMax) {
    return (value - inMin) * (outMax - outMin) / (inMax - inMin) + outMin;
  }

  public final class MappingBuilder {
    private final double m_minInput;
    private final double m_maxInput;

    private MappingBuilder(double minInput, double maxInput) {
      this.m_minInput = minInput;
      this.m_maxInput = maxInput;
    }

    /**
     * Finalizes the mapping by defining the output range.
     *
     * @param minOutput the minimum output value (does not have to be absolute)
     * @param maxOutput the maximum output value (does not have to be absolute)
     * @return the unit builder, for continued chaining
     */
    public UnitBuilder<U> toOutputRange(double minOutput, double maxOutput) {
      UnitBuilder.this.m_fromBase = x -> mapValue(x, m_minInput, m_maxInput, minOutput, maxOutput);
      UnitBuilder.this.m_toBase = y -> mapValue(y, minOutput, maxOutput, m_minInput, m_maxInput);
      return UnitBuilder.this;
    }
  }

  public MappingBuilder mappingInputRange(double minBase, double maxBase) {
    return new MappingBuilder(minBase, maxBase);
  }

  public UnitBuilder<U> fromBase(UnaryFunction fromBase) {
    this.m_fromBase = Objects.requireNonNull(fromBase, "fromBase function cannot be null");
    return this;
  }

  public UnitBuilder<U> toBase(UnaryFunction toBase) {
    this.m_toBase = Objects.requireNonNull(toBase, "toBase function cannot be null");
    return this;
  }

  public UnitBuilder<U> named(String name) {
    this.m_name = name;
    return this;
  }

  public UnitBuilder<U> symbol(String symbol) {
    this.m_symbol = symbol;
    return this;
  }

  public UnitBuilder<U> splitInto(double fraction) {
    if (fraction == 0) {
      throw new IllegalArgumentException("Fraction must be nonzero");
    }

    return toBase(x -> x / fraction).fromBase(b -> b * fraction);
  }

  public UnitBuilder<U> aggregate(double aggregation) {
    if (aggregation == 0) {
      throw new IllegalArgumentException("Aggregation amount must be nonzero");
    }

    return toBase(x -> x * aggregation).fromBase(b -> b / aggregation);
  }

  @FunctionalInterface
  public interface UnitConstructorFunction<U extends Unit> {
    /**
     * Creates a new unit instance based on its relation to the base unit of measure.
     *
     * @param baseUnit the base unit of the unit system
     * @param toBaseUnits a function that converts values of the new unit to equivalent values in
     *     terms of the base unit
     * @param fromBaseUnits a function that converts values in the base unit to equivalent values in
     *     terms of the new unit
     * @param name the name of the new unit
     * @param symbol the shorthand symbol of the new unit
     * @return a new unit
     */
    U create(
        U baseUnit,
        UnaryFunction toBaseUnits,
        UnaryFunction fromBaseUnits,
        String name,
        String symbol);
  }

  @SuppressWarnings("unchecked")
  public U make(UnitConstructorFunction<U> constructor) {
    Objects.requireNonNull(m_fromBase, "fromBase function was not set");
    Objects.requireNonNull(m_toBase, "toBase function was not set");
    Objects.requireNonNull(m_name, "new unit name was not set");
    Objects.requireNonNull(m_symbol, "new unit symbol was not set");

    return constructor.create(
        (U) m_base.getBaseUnit(),
        m_toBase.pipeTo(m_base.getConverterToBase()),
        m_base.getConverterFromBase().pipeTo(m_fromBase),
        m_name,
        m_symbol);
  }

  @SuppressWarnings({"unchecked", "rawtypes"})
  public U make() {
    return make((UnitConstructorFunction<U>) constructorFor(m_base.getBaseUnit()));
  }

  /** WPILib finds this constructor by reflection, which the browser's Java doesn't have. */
  @SuppressWarnings("rawtypes")
  private static UnitConstructorFunction constructorFor(Unit base) {
    if (base instanceof AngleUnit u) {
      return (UnitConstructorFunction) (b, to, from, name, symbol) -> new AngleUnit(u, to, from, name, symbol);
    }
    if (base instanceof AngularAccelerationUnit u) {
      return (UnitConstructorFunction) (b, to, from, name, symbol) -> new AngularAccelerationUnit(u, to, from, name, symbol);
    }
    if (base instanceof AngularMomentumUnit u) {
      return (UnitConstructorFunction) (b, to, from, name, symbol) -> new AngularMomentumUnit(u, to, from, name, symbol);
    }
    if (base instanceof AngularVelocityUnit u) {
      return (UnitConstructorFunction) (b, to, from, name, symbol) -> new AngularVelocityUnit(u, to, from, name, symbol);
    }
    if (base instanceof CurrentUnit u) {
      return (UnitConstructorFunction) (b, to, from, name, symbol) -> new CurrentUnit(u, to, from, name, symbol);
    }
    if (base instanceof DimensionlessUnit u) {
      return (UnitConstructorFunction) (b, to, from, name, symbol) -> new DimensionlessUnit(u, to, from, name, symbol);
    }
    if (base instanceof DistanceUnit u) {
      return (UnitConstructorFunction) (b, to, from, name, symbol) -> new DistanceUnit(u, to, from, name, symbol);
    }
    if (base instanceof EnergyUnit u) {
      return (UnitConstructorFunction) (b, to, from, name, symbol) -> new EnergyUnit(u, to, from, name, symbol);
    }
    if (base instanceof ForceUnit u) {
      return (UnitConstructorFunction) (b, to, from, name, symbol) -> new ForceUnit(u, to, from, name, symbol);
    }
    if (base instanceof FrequencyUnit u) {
      return (UnitConstructorFunction) (b, to, from, name, symbol) -> new FrequencyUnit(u, to, from, name, symbol);
    }
    if (base instanceof LinearAccelerationUnit u) {
      return (UnitConstructorFunction) (b, to, from, name, symbol) -> new LinearAccelerationUnit(u, to, from, name, symbol);
    }
    if (base instanceof LinearMomentumUnit u) {
      return (UnitConstructorFunction) (b, to, from, name, symbol) -> new LinearMomentumUnit(u, to, from, name, symbol);
    }
    if (base instanceof LinearVelocityUnit u) {
      return (UnitConstructorFunction) (b, to, from, name, symbol) -> new LinearVelocityUnit(u, to, from, name, symbol);
    }
    if (base instanceof MassUnit u) {
      return (UnitConstructorFunction) (b, to, from, name, symbol) -> new MassUnit(u, to, from, name, symbol);
    }
    if (base instanceof MomentOfInertiaUnit u) {
      return (UnitConstructorFunction) (b, to, from, name, symbol) -> new MomentOfInertiaUnit(u, to, from, name, symbol);
    }
    if (base instanceof PowerUnit u) {
      return (UnitConstructorFunction) (b, to, from, name, symbol) -> new PowerUnit(u, to, from, name, symbol);
    }
    if (base instanceof ResistanceUnit u) {
      return (UnitConstructorFunction) (b, to, from, name, symbol) -> new ResistanceUnit(u, to, from, name, symbol);
    }
    if (base instanceof TemperatureUnit u) {
      return (UnitConstructorFunction) (b, to, from, name, symbol) -> new TemperatureUnit(u, to, from, name, symbol);
    }
    if (base instanceof TimeUnit u) {
      return (UnitConstructorFunction) (b, to, from, name, symbol) -> new TimeUnit(u, to, from, name, symbol);
    }
    if (base instanceof TorqueUnit u) {
      return (UnitConstructorFunction) (b, to, from, name, symbol) -> new TorqueUnit(u, to, from, name, symbol);
    }
    if (base instanceof VoltageUnit u) {
      return (UnitConstructorFunction) (b, to, from, name, symbol) -> new VoltageUnit(u, to, from, name, symbol);
    }
    // The general kinds last: some of the ones above are kinds of these.
    if (base instanceof VelocityUnit<?> u) {
      return (UnitConstructorFunction) (b, to, from, name, symbol) -> new VelocityUnit(u, to, from, name, symbol);
    }
    if (base instanceof PerUnit<?, ?> u) {
      return (UnitConstructorFunction) (b, to, from, name, symbol) -> new PerUnit(u, to, from, name, symbol);
    }
    if (base instanceof MultUnit<?, ?> u) {
      return (UnitConstructorFunction) (b, to, from, name, symbol) -> new MultUnit(u, to, from, name, symbol);
    }
    throw new IllegalArgumentException("The practice kit can't derive a unit from " + base.name());
  }
}
