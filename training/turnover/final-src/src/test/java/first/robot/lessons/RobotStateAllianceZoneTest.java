package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import first.robot.FieldConstants;
import first.robot.subsystems.v2_Turnover.V2_TurnoverRobotState;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;

@Tag("robotstate-alliance-zone")
@DisplayName("RobotState: in your alliance zone?")
class RobotStateAllianceZoneTest extends TurnoverRobotStateTest {
  @ParameterizedTest(name = "{0} alliance, robot {1} m from the blue wall, {2} m up: {3}")
  @CsvSource({
    "blue, 2, 4, true",
    "blue, 3.5, 1, true",
    "blue, MIDDLE, 4, false",
    "blue, RED_SIDE, 4, false",
    "red, RED_SIDE, 4, true",
    "red, 2, 4, false",
    "red, MIDDLE, 2, false"
  })
  @DisplayName("It's true only inside your own alliance zone")
  void zone(String alliance, String x, double y, boolean expected) {
    double xm =
        switch (x) {
          case "MIDDLE" -> FieldConstants.fieldLength / 2;
          case "RED_SIDE" -> FieldConstants.fieldLength - 2;
          default -> Double.parseDouble(x);
        };
    RobotStateBench.alliance(alliance);
    bench.at(new Pose2d(xm, y, Rotation2d.ZERO));
    assertEquals(
        expected,
        V2_TurnoverRobotState.isInAllianceZone(),
        expected ? "The robot is in your alliance zone." : "The robot is outside your alliance zone.");
  }
}
