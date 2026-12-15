// Practice kit stand-in (platform/java-playground): the same class name and methods as WPILib, with no robot behind it.
package org.wpilib.util;

public final class UsageReporting {
  private UsageReporting() {}

  public static void reportUsage(String resource, String data) {}

  public static void reportUsage(String resource, int instanceNumber, String data) {}
}
