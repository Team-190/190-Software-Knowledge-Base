package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.wpilib.units.Units.Volts;

import edu.wpi.team190.gompeilib.core.utility.Setpoint;
import first.robot.subsystems.v2_Turnover.V2_TurnoverRobotState;
import first.robot.subsystems.v2_Turnover.clopper.V2_TurnoverClopper;
import first.robot.subsystems.v2_Turnover.clopper.V2_TurnoverClopperConstants;
import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShooter;
import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShooterConstants.ShooterGoal;
import first.robot.testing.Peek;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.units.VoltageUnit;

@Tag("bindings-operator-shoot")
@DisplayName("Operator: shooting")
class BindingsOperatorShootTest extends TurnoverControlsTest {
  @Test
  @DisplayName("Holding B8 is like the driver's right bumper: score in your zone, hold on release")
  void b8() {
    V2_TurnoverShooter shooter = part("shooter");
    V2_TurnoverRobotState.resetPose(new Pose2d(2, 4, Rotation2d.ZERO));
    loops(2);
    key("b8", true);
    assertEquals(ShooterGoal.SCORE, shooter.getShooterGoal(), "B8 held in your zone: score.");
    key("b8", false);
    assertEquals(ShooterGoal.STOW, shooter.getShooterGoal(), "Letting go holds.");
  }

  @Test
  @DisplayName("Holding H1, H2 or H3 forces SCORE and feeds, wherever the robot is")
  void forced() {
    V2_TurnoverShooter shooter = part("shooter");
    V2_TurnoverClopper clopper = part("clopper");
    Setpoint<VoltageUnit> floor = Peek.field(clopper, "rollerFloorSetpoint");
    V2_TurnoverRobotState.resetPose(new Pose2d(8, 2, Rotation2d.ZERO)); // outside the zone
    loops(2);
    for (String k : new String[] {"h1", "h2", "h3"}) {
      key(k, true);
      assertEquals(ShooterGoal.SCORE, shooter.getShooterGoal(), k.toUpperCase() + " held: SCORE, even outside the zone.");
      assertEquals(V2_TurnoverClopperConstants.ROLLER_FLOOR_FEED_VOLTAGE.in(Volts), floor.getSetpoint().in(Volts), 1e-9, k.toUpperCase() + " held: feed straight away.");
      key(k, false);
      assertEquals(ShooterGoal.STOW, shooter.getShooterGoal(), "Letting go of " + k.toUpperCase() + " holds.");
    }
  }
}
