package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.testing.SimRobot;
import first.robot.v3_Horse.V3_HorseRobotState;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.hardware.hal.AllianceStationID;
import org.wpilib.hardware.hal.RobotMode;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.simulation.DriverStationSim;
import org.wpilib.simulation.NiDsXboxControllerSim;

@Tag("13-default-command")
@DisplayName("13 Drive with the controller")
class L13DefaultCommandTest extends HorseLessonTest {
  private final NiDsXboxControllerSim driver = new NiDsXboxControllerSim(0);

  @BeforeEach
  void setUp() {
    SimRobot.get();
    DriverStationSim.setAllianceStationId(AllianceStationID.BLUE_1);
    enable(RobotMode.TELEOPERATED);
    loops(5);
  }

  @AfterEach
  void letGo() {
    driver.setLeftX(0);
    driver.setLeftY(0);
    driver.setRightX(0);
    driver.notifyNewData();
    loops(25);
  }

  @Test
  @DisplayName("Pushing the left stick forward drives the robot down the field")
  void forward() {
    Pose2d before = V3_HorseRobotState.getGlobalPose();
    driver.setLeftY(-1); // a controller's Y axis is negative when pushed forward
    driver.notifyNewData();
    loops(50);
    double moved = V3_HorseRobotState.getGlobalPose().getX() - before.getX();
    assertTrue(moved > 0.5, "With the stick held forward for a second, the robot moved " + moved + " m down the field.");
  }

  @Test
  @DisplayName("Pushing the left stick left drives the robot left")
  void left() {
    Pose2d before = V3_HorseRobotState.getGlobalPose();
    driver.setLeftX(-1);
    driver.notifyNewData();
    loops(50);
    double moved = V3_HorseRobotState.getGlobalPose().getY() - before.getY();
    assertTrue(moved > 0.5, "With the stick held left for a second, the robot moved " + moved + " m left. Check the sign.");
  }

  @Test
  @DisplayName("Pushing the right stick right turns the robot clockwise")
  void turn() {
    double before = V3_HorseRobotState.getHeading().getDegrees();
    driver.setRightX(1);
    driver.notifyNewData();
    loops(10);
    double turned = V3_HorseRobotState.getHeading().minus(org.wpilib.math.geometry.Rotation2d.fromDegrees(before)).getDegrees();
    assertTrue(turned < -5, "Right on the stick turned the robot " + turned + "°. Clockwise is negative.");
  }
}
