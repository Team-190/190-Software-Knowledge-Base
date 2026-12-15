// Practice kit stand-in (platform/java-playground): the same class name and methods as WPILib, with no robot behind it.
package org.wpilib.driverstation;

import frc190.practice.Practice;

/** Enabled in teleop unless {@link Practice#setEnabled} says otherwise. */
public final class RobotState {
  private RobotState() {}

  public static boolean isEnabled() {
    return Practice.isEnabled();
  }

  public static boolean isDisabled() {
    return !Practice.isEnabled();
  }

  public static boolean isAutonomous() {
    return false;
  }

  public static boolean isAutonomousEnabled() {
    return false;
  }

  public static boolean isTeleop() {
    return true;
  }

  public static boolean isTeleopEnabled() {
    return Practice.isEnabled();
  }

  public static boolean isUtility() {
    return false;
  }

  public static boolean isUtilityEnabled() {
    return false;
  }
}
