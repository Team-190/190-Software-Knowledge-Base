// Practice kit stand-in (platform/java-playground): tunables go to a dashboard, and there is none.
package org.wpilib.tunable;

public final class TunableRegistry {
  private TunableRegistry() {}

  public static void reportWarning(String message) {}

  public static void publishChild(ComplexTunable parent, String name, ComplexTunable child) {}

  public static void publishChild(ComplexTunable parent, String name, TunableBase child) {}

  public static void removeChild(ComplexTunable parent, String name) {}

  public static void setChildChanged(ComplexTunable parent, String name) {}

  public static void remove(ComplexTunable tunable) {}
}
