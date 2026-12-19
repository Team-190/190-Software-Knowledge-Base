package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import first.robot.subsystems.v1_DoomSpiral.V1_DoomSpiralRobotState;
import first.robot.testing.Peek;
import first.robot.testing.SimRobot;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.kinematics.SwerveModulePosition;
import org.wpilib.simulation.SimHooks;

@Tag("odometry")
@DisplayName("Odometry")
class OdometryTest extends DoomSpiralLessonTest {
  private static SwerveModulePosition[] wheels(double meters, Rotation2d angle) {
    SwerveModulePosition[] p = new SwerveModulePosition[4];
    for (int i = 0; i < 4; i++) p[i] = new SwerveModulePosition(meters, angle);
    return p;
  }

  /** One RobotState loop with the robot facing forward and standing still, wheels at {@code p}. */
  private static void periodic(SwerveModulePosition[] p) {
    V1_DoomSpiralRobotState.periodic(
        Rotation2d.ZERO, 0, p, Peek.field(Peek.field(SimRobot.get(), "robotContainer"), "drive"));
  }

  /** Starts the robot at (3, 4) facing forward, with its wheels at {@code start} meters. */
  private static void startAt(double start, Rotation2d angle) {
    periodic(wheels(start, angle));
    V1_DoomSpiralRobotState.resetPose(new Pose2d(3, 4, Rotation2d.ZERO));
    SimHooks.stepTiming(LOOP);
  }

  @Test
  @DisplayName("When every wheel rolls 1 m forward, the pose moves 1 m forward")
  void forward() {
    startAt(10, Rotation2d.ZERO);
    periodic(wheels(11, Rotation2d.ZERO));
    Pose2d pose = V1_DoomSpiralRobotState.getGlobalPose();
    assertEquals(
        4,
        pose.getX(),
        0.05,
        "The pose didn't follow the wheels. Is RobotState telling localization where they are?");
    assertEquals(
        4, pose.getY(), 0.05, "Rolling straight forward shouldn't move the robot sideways.");
  }

  @Test
  @DisplayName("When the wheels point left and roll, the pose moves left")
  void sideways() {
    Rotation2d left = Rotation2d.fromDegrees(90);
    startAt(0, left);
    periodic(wheels(0.5, left));
    Pose2d pose = V1_DoomSpiralRobotState.getGlobalPose();
    assertEquals(3, pose.getX(), 0.05, "Wheels pointing left shouldn't move the robot forward.");
    assertEquals(4.5, pose.getY(), 0.05, "The pose didn't follow the wheels to the left.");
  }
}
