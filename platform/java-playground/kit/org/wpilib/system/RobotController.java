// Practice kit stand-in (platform/java-playground): the same class name and methods as WPILib, with no robot behind it.
package org.wpilib.system;

import frc190.practice.Practice;

/** The clock is {@link Practice}'s: it only moves between loops. */
public final class RobotController {
  private RobotController() {}

  public static long getTime() {
    return Practice.nanos();
  }

  public static long getMonotonicTime() {
    return Practice.nanos();
  }

  public static double getBatteryVoltage() {
    return 12.0;
  }
}
