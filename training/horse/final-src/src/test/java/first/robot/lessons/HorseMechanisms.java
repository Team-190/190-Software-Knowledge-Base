package first.robot.lessons;

import first.robot.testing.Peek;
import first.robot.v3_Horse.V3_HorseRobotState;
import first.robot.v3_Horse.subsystems.rollerfloor.V3_HorseRollerFloor;
import org.wpilib.command2.Command;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.simulation.SimHooks;

/** Horse's intake, roller floor and shooter on fake motors, for commands that use them together. */
final class HorseMechanisms {
  final HorseIntake intake = new HorseIntake();
  final Fakes.Roller floorMotor = new Fakes.Roller();
  final V3_HorseRollerFloor floor = HorseLessonTest.offScheduler(new V3_HorseRollerFloor(floorMotor));
  final HorseShooter shooter = new HorseShooter();
  /** When true, the fake hood and flywheel get to wherever they're told, a loop later. */
  boolean shooterArrives = true;

  /** Starts {@code command} by hand. */
  void start(Command command) {
    command.initialize();
  }

  /** Runs {@code command} (already started) and the mechanisms for {@code loops} robot loops. */
  boolean run(Command command, int loops) {
    for (int i = 0; i < loops; i++) {
      if (command.isFinished()) {
        command.end(false);
        return true;
      }
      SimHooks.stepTiming(0.02);
      command.execute();
      intake.intake.periodic();
      floor.periodic();
      shooter.shooter.periodic();
      if (shooterArrives) shooter.arrive();
    }
    return false;
  }

  /** Points RobotState's aim angle {@code degreesOff} away from where the robot faces. */
  static void aimOff(double degreesOff) {
    Peek.setStatic(
        V3_HorseRobotState.class,
        "aimAngle",
        V3_HorseRobotState.getHeading().plus(Rotation2d.fromDegrees(degreesOff)));
  }
}
