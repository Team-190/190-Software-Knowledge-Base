// Practice kit stand-in (platform/java-playground): the same class name and methods as WPILib, with no robot behind it.
package org.wpilib.system;

public class Watchdog implements AutoCloseable {
  public Watchdog(double timeout, Runnable callback) {}

  @Override
  public void close() {}

  public void setTimeout(double timeout) {}

  public boolean isExpired() {
    return false;
  }

  public void addEpoch(String epochName) {}

  public void printEpochs() {}

  public void reset() {}

  public void enable() {}

  public void disable() {}
}
