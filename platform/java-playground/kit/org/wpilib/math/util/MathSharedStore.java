// Practice kit stand-in (platform/java-playground): the same class name and methods as WPILib, with no robot behind it.
package org.wpilib.math.util;

import frc190.practice.Practice;

public final class MathSharedStore {
  private MathSharedStore() {}

  public static void reportError(String error, StackTraceElement[] stackTrace) {
    System.err.println(error);
  }

  public static double getTimestamp() {
    return Practice.time();
  }
}
