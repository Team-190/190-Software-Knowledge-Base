package first.robot.util;

import org.wpilib.command2.button.CommandXboxController;
import org.wpilib.driverstation.XboxController;

public class ControllerUtil {
  /**
   * Removes WPILib's default axis deadbands from a controller. Robot code applies its own tuned
   * deadbands, which would otherwise stack on top of the defaults.
   */
  public static CommandXboxController withoutDeadband(CommandXboxController commandController) {
    XboxController controller = commandController.getController();
    controller.setLeftXDeadband(0.0);
    controller.setLeftYDeadband(0.0);
    controller.setRightXDeadband(0.0);
    controller.setRightYDeadband(0.0);
    controller.setLeftTriggerDeadband(0.0);
    controller.setRightTriggerDeadband(0.0);
    return commandController;
  }
}
