// Copyright (c) 2023 FRC 6328
// http://github.com/Mechanical-Advantage
//
// Use of this source code is governed by an MIT-style
// license that can be found in the LICENSE file at
// the root directory of this project.

package first.robot.util;

import org.wpilib.driverstation.DriverStationErrors;

/** Class for managing persistent alerts to be sent over NetworkTables. */
public class Alert {
  private final org.wpilib.util.Alert alert;
  private final AlertType type;
  private String text;

  /**
   * Creates a new Alert in the default group.
   *
   * @param text Text to be displayed when the alert is active.
   * @param type Alert level specifying urgency.
   */
  public Alert(String text, AlertType type) {
    alert = new org.wpilib.util.Alert(text, text, toLevel(type));
    this.text = text;
    this.type = type;
  }

  /**
   * Creates a new Alert.
   *
   * @param group Group identifier, also used as NetworkTables title
   * @param text Text to be displayed when the alert is active.
   * @param type Alert level specifying urgency.
   */
  public Alert(String group, String text, AlertType type) {
    alert = new org.wpilib.util.Alert(group, text, text, toLevel(type));
    this.text = text;
    this.type = type;
  }

  /**
   * Sets whether the alert should currently be displayed. When activated, the alert text will also
   * be sent to the console.
   */
  public void set(boolean active) {
    if (active && !alert.get()) {
      switch (type) {
        case ERROR:
          DriverStationErrors.reportError(text, false);
          break;
        case WARNING:
          DriverStationErrors.reportWarning(text, false);
          break;
        case INFO:
          System.out.println(text);
          break;
      }
    }
    alert.set(active);
  }

  /** Returns whether the alert is currently active. */
  public boolean isActive() {
    return alert.get();
  }

  /** Updates current alert text. */
  public void setText(String text) {
    if (alert.get() && !text.equals(this.text)) {
      switch (type) {
        case ERROR:
          DriverStationErrors.reportError(text, false);
          break;
        case WARNING:
          DriverStationErrors.reportWarning(text, false);
          break;
        case INFO:
          System.out.println(text);
          break;
      }
    }
    this.text = text;
    alert.setText(text);
  }

  private static org.wpilib.util.Alert.Level toLevel(AlertType type) {
    return switch (type) {
      case ERROR -> org.wpilib.util.Alert.Level.HIGH;
      case WARNING -> org.wpilib.util.Alert.Level.MEDIUM;
      case INFO -> org.wpilib.util.Alert.Level.LOW;
    };
  }

  /** Represents an alert's level of urgency. */
  public static enum AlertType {
    /**
     * High priority alert - displayed first on the dashboard with a red "X" symbol. Use this type
     * for problems which will seriously affect the robot's functionality and thus require immediate
     * attention.
     */
    ERROR,

    /**
     * Medium priority alert - displayed second on the dashboard with a yellow "!" symbol. Use this
     * type for problems which could affect the robot's functionality but do not necessarily require
     * immediate attention.
     */
    WARNING,

    /**
     * Low priority alert - displayed last on the dashboard with a green "i" symbol. Use this type
     * for problems which are unlikely to affect the robot's functionality, or any other alerts
     * which do not fall under "ERROR" or "WARNING".
     */
    INFO
  }
}
