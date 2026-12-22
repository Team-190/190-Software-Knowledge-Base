package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.FieldConstants;
import first.robot.subsystems.v2_Turnover.V2_TurnoverRobotState;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.geometry.Translation2d;

@Tag("robotstate-prohibit-shot")
@DisplayName("RobotState: when not to shoot")
class RobotStateProhibitShotTest extends TurnoverRobotStateTest {
  /** 3 m in front of the blue hub: a fine place to shoot from. */
  private static final Pose2d GOOD = new Pose2d(RobotStateBench.hub().minus(new Translation2d(3, 0.3)), Rotation2d.ZERO);

  @AfterEach
  void unwrapDone() {
    bench.wrapping = false;
  }

  @Test
  @DisplayName("In a good spot, shooting is allowed")
  void good() {
    bench.at(GOOD);
    assertFalse(V2_TurnoverRobotState.isProhibitShot(), "Nothing's in the way here: allow the shot.");
  }

  @Test
  @DisplayName("Not while the turret is unwrapping")
  void unwrapping() {
    bench.wrapping = true;
    bench.at(GOOD);
    assertTrue(V2_TurnoverRobotState.isProhibitShot(), "The turret is swinging round to unwrap: don't shoot.");
  }

  @Test
  @DisplayName("Not while the hood has to tuck")
  void tuck() {
    bench.at(FieldConstants.LeftTrench.BLUE_TRENCH.getCenter());
    assertTrue(V2_TurnoverRobotState.isProhibitShot(), "In the trench the hood is tucked: don't shoot.");
  }

  @Test
  @DisplayName("Not from a no-shoot zone")
  void zone() {
    bench.at(FieldConstants.Tower.BLUE_TOWER.getCenter());
    assertTrue(V2_TurnoverRobotState.isProhibitShot(), "Shooting from the tower zone isn't allowed.");
  }

  @Test
  @DisplayName("Not when the shot isn't possible (too close)")
  void invalid() {
    bench.at(new Pose2d(RobotStateBench.hub(), Rotation2d.ZERO));
    assertTrue(V2_TurnoverRobotState.isProhibitShot(), "Right on top of the hub there's no shot: the calculator says it isn't valid.");
  }
}
