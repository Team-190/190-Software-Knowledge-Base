package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.wpilib.units.Units.RadiansPerSecond;

import first.robot.FieldConstants;
import first.robot.testing.Peek;
import first.robot.v3_Horse.V3_HorseRobotState;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.hardware.hal.AllianceStationID;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.geometry.Translation2d;
import org.wpilib.math.interpolation.InterpolatingTreeMap;
import org.wpilib.simulation.DriverStationSim;
import org.wpilib.units.measure.AngularVelocity;
import org.wpilib.units.measure.Distance;

@Tag("30-shot-lookup")
@DisplayName("30 Shooter: look up the shot")
class L30ShotLookupTest extends HorseLessonTest {
  @BeforeEach
  void blue() {
    DriverStationSim.setAllianceStationId(AllianceStationID.BLUE_1);
    DriverStationSim.notifyNewData();
  }

  /** Puts the robot {@code meters} straight back from the blue hub. */
  private static void back(double meters) {
    Translation2d hub = FieldConstants.Hub.topCenterPoint.toTranslation2d();
    HorsePose.at(new Pose2d(hub.minus(new Translation2d(meters, 0)), Rotation2d.ZERO));
  }

  @Test
  @DisplayName("2 m from the hub, the score shot is the table's 2 m row")
  void twoMeters() {
    back(2.0);
    assertNotNull(V3_HorseRobotState.getScoreAngle(), "No score angle was worked out.");
    assertEquals(10.0, V3_HorseRobotState.getScoreAngle().getDegrees(), 0.1, "Look the hood angle up by the distance to the hub.");
    assertEquals(160, V3_HorseRobotState.getScoreVelocity().in(RadiansPerSecond), 0.5, "Look the flywheel speed up by the distance to the hub.");
  }

  @Test
  @DisplayName("The score shot changes as the robot moves")
  void follows() {
    back(3.0);
    assertEquals(18.0, V3_HorseRobotState.getScoreAngle().getDegrees(), 0.1, "At 3 m the table says 18°. The lookup has to happen every loop.");
  }

  @Test
  @DisplayName("The feed shot comes from the feed table, by distance to the feed spot")
  void feed() {
    back(6.0);
    Distance toFeed = Peek.staticField(V3_HorseRobotState.class, "distanceToFeedTranslation");
    InterpolatingTreeMap<Distance, AngularVelocity> speeds = Peek.staticField(V3_HorseRobotState.class, "feedSpeedTree");
    InterpolatingTreeMap<Distance, Rotation2d> angles = Peek.staticField(V3_HorseRobotState.class, "feedAngleTree");
    assertEquals(speeds.get(toFeed).in(RadiansPerSecond), V3_HorseRobotState.getFeedVelocity().in(RadiansPerSecond), 0.5, "Feeding has its own table, looked up by the distance to the feed spot.");
    assertEquals(angles.get(toFeed).getDegrees(), V3_HorseRobotState.getFeedAngle().getDegrees(), 0.1, "The feed hood angle comes from the feed table too.");
  }
}
