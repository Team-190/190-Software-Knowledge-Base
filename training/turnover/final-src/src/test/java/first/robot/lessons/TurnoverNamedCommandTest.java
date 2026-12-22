package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertTrue;

import com.pathplanner.lib.auto.NamedCommands;
import first.robot.subsystems.shared.intake.Intake;
import first.robot.subsystems.v2_Turnover.V2_TurnoverRobotState;
import first.robot.subsystems.v2_Turnover.clopper.V2_TurnoverClopper;
import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShooter;
import org.junit.jupiter.api.AfterEach;
import org.wpilib.command2.Command;
import org.wpilib.command2.CommandScheduler;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;

/** Runs a named command (the ones paths call) on the whole simulated robot, in teleop, in the blue zone. */
abstract class TurnoverNamedCommandTest extends TurnoverControlsTest {
  protected Command running;

  protected void start(String name) {
    assertTrue(NamedCommands.hasCommand(name), "Register a named command called " + name + " (paths call it by name).");
    V2_TurnoverRobotState.resetPose(new Pose2d(2, 4, Rotation2d.ZERO));
    loops(1);
    running = NamedCommands.getCommand(name);
    CommandScheduler.getInstance().schedule(running);
    loops(3);
  }

  @AfterEach
  void cancel() {
    if (running != null) running.cancel();
    loops(1);
  }

  static V2_TurnoverShooter shooter() {
    return part("shooter");
  }

  static Intake intake() {
    return part("intake");
  }

  static V2_TurnoverClopper clopper() {
    return part("clopper");
  }
}
