package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.wpilib.units.Units.RadiansPerSecond;

import edu.wpi.team190.gompeilib.subsystems.generic.flywheel.GenericFlywheel;
import first.robot.testing.Peek;
import first.robot.v3_Horse.commands.autonomous.V3_HorseAutoDoubleDip;
import first.robot.v3_Horse.subsystems.intake.V3_HorseIntakeConstants.ExtensionState;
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

@Tag("52-auto-double-dip")
@DisplayName("52 Auto: double dip")
class L52AutoDoubleDipTest extends HorseLessonTest {
  private HorseAuto a;

  @BeforeEach
  void setUp() {
    DriverStationSim.setAllianceStationId(AllianceStationID.BLUE_1);
    enable(RobotMode.AUTONOMOUS);
    HorsePose.at(new Pose2d(1, 1, Rotation2d.ZERO));
    a = new HorseAuto();
  }

  private Command start(boolean mirror) {
    Command auto =
        V3_HorseAutoDoubleDip.getAutoRoutine(a.drive, a.m.shooter.shooter, a.m.floor, a.m.intake.intake, "DOUBLE_DIP_1", "DOUBLE_DIP_2_CHEESY", mirror, 1, 1);
    a.m.start(auto);
    return auto;
  }

  @Test
  @DisplayName("Before driving, the intake goes out and the flywheel spins up")
  void getsReady() {
    a.run(start(false), 3);
    assertEquals(ExtensionState.INTAKE, a.m.intake.intake.getExtensionState(), "Drive out with the intake down, to pick up fuel on the way.");
    GenericFlywheel flywheel = Peek.field(a.m.shooter.shooter, "flywheel");
    assertEquals(165, flywheel.getVelocityGoal().getSetpoint().in(RadiansPerSecond), 0.5, "Spin the flywheel up on the way, so the shot is ready sooner.");
  }

  @Test
  @DisplayName("It starts at the start of the first path, on whichever side it was asked for")
  void startsAtPath() {
    a.run(start(false), 3);
    assertEquals(0, HorseAuto.distanceFrom(HorseAuto.start("DOUBLE_DIP_1", false)), 0.05, "The pose should be reset to where DOUBLE_DIP_1 begins.");
    a = new HorseAuto();
    a.run(start(true), 3);
    assertEquals(0, HorseAuto.distanceFrom(HorseAuto.start("DOUBLE_DIP_1", true)), 0.05, "Mirrored, it starts on the other side.");
  }

  @Test
  @DisplayName("It drives both paths and finishes with the shooter stopped")
  void ends() {
    a.m.shooterArrives = false;
    Command auto = start(false);
    assertTrue(a.run(auto, 1500), "Two paths and two short shots should finish within the 30 s it's given here.");
    assertTrue(a.fastest > 0.2, "The drive was never asked to move.");
    assertEquals(ShooterGoal.STOP, a.m.shooter.goal(), "The last step stops the shooter.");
  }
}
