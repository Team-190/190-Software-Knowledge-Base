// Practice kit stand-in (platform/java-playground): the same class name and methods as WPILib, with no robot behind it.
package org.wpilib.framework;

public abstract class RobotBase {
  public static boolean isReal() {
    return false;
  }

  public static boolean isSimulation() {
    return true;
  }
}
