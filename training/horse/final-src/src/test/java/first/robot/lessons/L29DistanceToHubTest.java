package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.wpilib.units.Units.Meters;

import first.robot.FieldConstants;
import first.robot.v3_Horse.V3_HorseRobotState;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.hardware.hal.AllianceStationID;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.geometry.Translation2d;
import org.wpilib.simulation.DriverStationSim;

/** Puts the robot somewhere on the field, lets RobotState update, and reads how far it thinks the hub is. */
@Tag("29-distance-to-hub")
@DisplayName("29 Shooter: distance to the hub")
class L29DistanceToHubTest extends HorseLessonTest {
  private static final Translation2d BLUE_HUB = FieldConstants.Hub.topCenterPoint.toTranslation2d();

  private static void alliance(AllianceStationID station) {
    DriverStationSim.setAllianceStationId(station);
    DriverStationSim.notifyNewData();
  }

  @AfterEach
  void blue() {
    alliance(AllianceStationID.BLUE_1);
  }

  @Test
  @DisplayName("On blue, it measures to the blue hub")
  void blueHub() {
    alliance(AllianceStationID.BLUE_1);
    HorsePose.at(new Pose2d(BLUE_HUB.plus(new Translation2d(-3, 4)), Rotation2d.ZERO));
    double d = V3_HorseRobotState.getDistanceToHub().in(Meters);
    assertEquals(5, d, 0.01, "3 m back and 4 m over from the hub is 5 m away, straight along the floor.");
  }

  @Test
  @DisplayName("On red, it measures to the red hub")
  void redHub() {
    alliance(AllianceStationID.RED_1);
    Translation2d redHub = new Translation2d(FieldConstants.fieldLength - BLUE_HUB.getX(), FieldConstants.fieldWidth - BLUE_HUB.getY());
    HorsePose.at(new Pose2d(redHub.plus(new Translation2d(2, 0)), Rotation2d.ZERO));
    double d = V3_HorseRobotState.getDistanceToHub().in(Meters);
    assertEquals(2, d, 0.01, "2 m from the red hub. On red, the hub has to be flipped to the other side.");
  }
}
