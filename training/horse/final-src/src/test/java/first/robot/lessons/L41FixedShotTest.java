package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;

import first.robot.v3_Horse.V3_HorseRobotState.FixedShots;
import first.robot.v3_Horse.commands.V3_HorseCompositeCommands;
import first.robot.v3_Horse.subsystems.rollerfloor.V3_HorseRollerFloorConstants.RollerFloorState;
import first.robot.v3_Horse.subsystems.shooter.V3_HorseShooterConstants.ShooterGoal;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.command2.Command;

@Tag("41-fixed-shot")
@DisplayName("41 Fixed shots")
class L41FixedShotTest extends HorseLessonTest {
  private static RecordingDrive drive;

  @AfterEach
  void zone() {
    HorseShooter.inAllianceZone(false);
  }

  private static Command start(HorseMechanisms m) {
    if (drive == null) drive = new RecordingDrive();
    HorseShooter.inAllianceZone(true);
    Command c = V3_HorseCompositeCommands.fixedShotCommand(drive, m.floor, m.shooter.shooter, m.intake.intake, FixedShots.CORNER);
    m.start(c);
    return c;
  }

  @Test
  @DisplayName("It sets up the fixed shot it was given")
  void setsShot() {
    HorseMechanisms m = new HorseMechanisms();
    m.run(start(m), 3);
    assertEquals(ShooterGoal.FIXED_SHOTS, m.shooter.goal(), "The shooter should be on the fixed shot.");
  }

  @Test
  @DisplayName("It waits about a second after the shooter is ready before feeding")
  void waitsASecond() {
    HorseMechanisms m = new HorseMechanisms();
    Command c = start(m);
    m.run(c, 30); // ready after a couple of loops, then about half a second
    assertNotEquals(RollerFloorState.RUN, m.floor.getRollerFloorGoal(), "The shot settles for a second before fuel goes in.");
    m.run(c, 40);
    assertEquals(RollerFloorState.RUN, m.floor.getRollerFloorGoal(), "After that second, the floor feeds fuel in.");
  }

  @Test
  @DisplayName("It doesn't feed while the shooter isn't ready")
  void waitsForShooter() {
    HorseMechanisms m = new HorseMechanisms();
    m.shooterArrives = false;
    m.run(start(m), 100);
    assertNotEquals(RollerFloorState.RUN, m.floor.getRollerFloorGoal(), "Two seconds in, the flywheel still isn't at speed. Keep waiting.");
  }
}
