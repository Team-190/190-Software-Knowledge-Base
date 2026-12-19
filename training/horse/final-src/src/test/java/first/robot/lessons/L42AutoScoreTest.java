package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.v3_Horse.commands.V3_HorseCompositeCommands;
import first.robot.v3_Horse.subsystems.shooter.V3_HorseShooterConstants.ShooterGoal;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.command2.Command;
import org.wpilib.hardware.hal.RobotMode;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;

@Tag("42-auto-score")
@DisplayName("42 Scoring in autonomous")
class L42AutoScoreTest extends HorseLessonTest {
  private static RecordingDrive drive;
  private HorseMechanisms m;
  private Command command;

  @BeforeEach
  void setUp() {
    if (drive == null) drive = new RecordingDrive();
    enable(RobotMode.AUTONOMOUS);
    HorsePose.at(new Pose2d(3, 4, Rotation2d.ZERO));
    HorseShooter.aim(15, 170, 25, 120);
    m = new HorseMechanisms();
    m.shooterArrives = false; // never ready, so only the time limit can end it
    command = V3_HorseCompositeCommands.autoScoreOrFeed(drive, m.floor, m.shooter.shooter, m.intake.intake, 1.0);
    m.start(command);
  }

  @Test
  @DisplayName("It gives up when its time runs out")
  void timesOut() {
    assertFalse(m.run(command, 40), "Its time is 1 s. It shouldn't end sooner.");
    assertTrue(m.run(command, 20), "After 1 s it should give up, even if it never got to shoot.");
  }

  @Test
  @DisplayName("While it waits, the shooter spins up")
  void spinsUp() {
    m.run(command, 5);
    assertNotEquals(ShooterGoal.STOW, m.shooter.goal(), "It should be getting ready to score or feed.");
  }

  @Test
  @DisplayName("While it waits, the robot turns toward the target")
  void aims() {
    HorseMechanisms.aimOff(45);
    m.run(command, 10);
    assertTrue(drive.last.omega > 0.1, "The aim angle is 45° to the left, so the robot should be turning left.");
  }
}
