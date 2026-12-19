package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.v3_Horse.commands.autonomous.V3_HorseAutoBackUpShoot;
import first.robot.v3_Horse.subsystems.shooter.V3_HorseShooterConstants.ShooterGoal;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.command2.Command;
import org.wpilib.hardware.hal.AllianceStationID;
import org.wpilib.hardware.hal.RobotMode;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.simulation.DriverStationSim;

@Tag("51-auto-backup-shoot")
@DisplayName("51 Auto: back up and shoot")
class L51AutoBackupShootTest extends HorseLessonTest {
  private HorseAuto a;
  private Command auto;

  @BeforeEach
  void setUp() {
    DriverStationSim.setAllianceStationId(AllianceStationID.BLUE_1);
    enable(RobotMode.AUTONOMOUS);
    HorsePose.at(new Pose2d(1, 1, Rotation2d.ZERO));
    a = new HorseAuto();
    auto = V3_HorseAutoBackUpShoot.getAutoRoutine(a.drive, a.m.shooter.shooter, a.m.floor, a.m.intake.intake);
    a.m.start(auto);
  }

  @Test
  @DisplayName("It starts by putting the robot at the start of the path")
  void startsAtPath() {
    a.run(auto, 2);
    assertEquals(0, HorseAuto.distanceFrom(HorseAuto.start("BACK_UP_SHOOT", false)), 0.05, "The pose should be reset to where BACK_UP_SHOOT begins.");
  }

  @Test
  @DisplayName("It drives the path")
  void drives() {
    a.run(auto, 60);
    assertTrue(a.fastest > 0.2, "In the first second the drive was never asked to move. It should follow BACK_UP_SHOOT.");
  }

  @Test
  @DisplayName("It finishes with the shooter stopped, even if it never got a shot off")
  void ends() {
    a.m.shooterArrives = false;
    assertTrue(a.run(auto, 1000), "The path plus at most 10 s of shooting is well under 20 s.");
    assertEquals(ShooterGoal.STOP, a.m.shooter.goal(), "The last step stops the shooter.");
  }
}
