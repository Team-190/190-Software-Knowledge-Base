package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.wpilib.units.Units.RadiansPerSecond;

import first.robot.subsystems.v2_Turnover.V2_TurnoverRobotState;
import first.robot.testing.Peek;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Tag;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.geometry.Translation2d;
import org.wpilib.math.interpolation.InterpolatingTreeMap;
import org.wpilib.math.kinematics.ChassisVelocities;
import org.wpilib.units.measure.AngularVelocity;
import org.wpilib.units.measure.Distance;

@Tag("robotstate-shot-results")
@DisplayName("RobotState: using the shot calculator's answer")
class RobotStateShotResultsTest extends TurnoverRobotStateTest {
  /** The robot 3 m in front of the blue hub, in the alliance zone. */
  private void inFrontOfHub() {
    bench.at(new Pose2d(RobotStateBench.hub().minus(new Translation2d(3, 0.3)), Rotation2d.ZERO));
  }

  private static <V> V table(String name) {
    InterpolatingTreeMap<Distance, V> tree = Peek.staticField(V2_TurnoverRobotState.class, name);
    return tree.get(V2_TurnoverRobotState.getDistanceToHub());
  }

  @Test
  @DisplayName("The flywheel speed is the calculator's, plus the team's little extra (UMAMI)")
  void flywheel() {
    inFrontOfHub();
    AngularVelocity umami = Peek.staticField(V2_TurnoverRobotState.class, "UMAMI");
    double expected = table("shootSpeedTree") instanceof AngularVelocity a ? a.plus(umami).in(RadiansPerSecond) : 0;
    assertEquals(expected, V2_TurnoverRobotState.getFlywheelVelocity().in(RadiansPerSecond), 0.5, "Save the calculator's flywheel speed, plus UMAMI.");
  }

  @Test
  @DisplayName("The hood angle is the calculator's")
  void hood() {
    inFrontOfHub();
    bench.loops(60); // the calculator smooths the hood angle; give it time to settle
    Rotation2d expected = table("shootAngleTree");
    assertEquals(expected.getDegrees(), V2_TurnoverRobotState.getHoodAngle().getDegrees(), 0.2, "Save the calculator's hood angle.");
  }

  @Test
  @DisplayName("The turret speed is the calculator's: zero standing still, not zero driving past the hub")
  void turret() {
    inFrontOfHub();
    assertEquals(0, V2_TurnoverRobotState.getTurretVelocity().in(RadiansPerSecond), 1e-9, "Standing still, the calculator says the turret needn't turn.");
    bench.velocity = new ChassisVelocities(0, 1.5, 0);
    bench.loop();
    assertNotEquals(0, V2_TurnoverRobotState.getTurretVelocity().in(RadiansPerSecond), 1e-6, "Driving past the hub, save the calculator's turret speed.");
    bench.velocity = new ChassisVelocities();
  }
}
