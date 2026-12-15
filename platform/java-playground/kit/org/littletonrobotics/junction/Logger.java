// Practice kit stand-in (platform/java-playground): AdvantageKit's recordOutput, drawn in the Graph tab.
package org.littletonrobotics.junction;

import frc190.practice.Practice;

public final class Logger {
  private Logger() {}

  public static void recordOutput(String key, double value) {
    send(key, Double.toString(value));
  }

  public static void recordOutput(String key, boolean value) {
    send(key, Boolean.toString(value));
  }

  public static void recordOutput(String key, String value) {
    send(key, "\"" + value);
  }

  public static <E extends Enum<E>> void recordOutput(String key, E value) {
    send(key, "\"" + value.name());
  }

  /** One line the page takes out of the console: web/run.js has the other end. */
  private static void send(String key, String value) {
    System.out.println("\u0001" + key + "\u0001" + Practice.time() + "\u0001" + value);
  }
}
