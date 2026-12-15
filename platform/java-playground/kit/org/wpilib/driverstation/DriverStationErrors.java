// Practice kit stand-in (platform/java-playground): the same class name and methods as WPILib, with no robot behind it.
package org.wpilib.driverstation;

public final class DriverStationErrors {
  private DriverStationErrors() {}

  public static void reportError(String error, boolean printTrace) {
    System.err.println("Error: " + error);
  }

  public static void reportError(String error, StackTraceElement[] stackTrace) {
    System.err.println("Error: " + error);
  }

  public static void reportWarning(String warning, boolean printTrace) {
    System.err.println("Warning: " + warning);
  }

  public static void reportWarning(String warning, StackTraceElement[] stackTrace) {
    System.err.println("Warning: " + warning);
  }
}
