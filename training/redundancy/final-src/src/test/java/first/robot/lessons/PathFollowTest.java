package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertTrue;

import com.pathplanner.lib.path.PathPlannerPath;
import first.robot.util.AllianceFlipUtil;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.command2.Command;
import org.wpilib.hardware.hal.RobotMode;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Translation2d;
import org.wpilib.math.kinematics.ChassisVelocities;
import org.wpilib.simulation.SimHooks;

@Tag("reef-path-follow")
@DisplayName("Following a path")
class PathFollowTest extends RedundancyLessonTest {
  private static RecordingDrive drive;

  @BeforeEach
  void setUp() {
    if (drive == null) drive = new RecordingDrive();
    enable(RobotMode.AUTONOMOUS);
  }

  @AfterEach
  void backToBlue() {
    StateBench.alliance("blue");
  }

  private static PathPlannerPath path() {
    try {
      return PathPlannerPath.fromPathFile("A_LEFT_PATH1");
    } catch (Exception e) {
      throw new RuntimeException(e);
    }
  }

  /** Which way the path leaves its start, on the field (flipped for red). */
  private static Translation2d leaving(PathPlannerPath path) {
    var poses = path.getPathPoses();
    Translation2d a = AllianceFlipUtil.apply(poses.get(0)).getTranslation();
    Translation2d b = AllianceFlipUtil.apply(poses.get(Math.min(5, poses.size() - 1))).getTranslation();
    Translation2d d = b.minus(a);
    return d.div(d.getNorm());
  }

  /** Field-relative direction of the speeds the drive was given, at heading of {@code pose}. */
  private static Translation2d asked(ChassisVelocities robotRelative, Pose2d pose) {
    Translation2d v = new Translation2d(robotRelative.vx, robotRelative.vy).rotateBy(pose.getRotation());
    return v;
  }

  private static void follows(String alliance) {
    StateBench.alliance(alliance);
    PathPlannerPath path = path();
    Pose2d start = AllianceFlipUtil.apply(path.getStartingHolonomicPose().orElseThrow());
    // The field estimate is 2 m off; the reef estimate is right on the start.
    StateBench.place(new Pose2d(start.getX(), start.getY() + 2, start.getRotation()), start);
    Command follow = drive.followPath(path);
    drive.last = new ChassisVelocities();
    follow.initialize();
    for (int i = 0; i < 15; i++) {
      SimHooks.stepTiming(LOOP);
      follow.execute();
    }
    ChassisVelocities v = drive.last; // before end(): a path that ends at rest stops the drive when it ends
    follow.end(true);
    Translation2d dir = asked(v, start);
    assertTrue(dir.getNorm() > 0.1, "Following the path on " + alliance + ", the drive was never asked to move.");
    double along = dir.div(dir.getNorm()).dot(leaving(path));
    assertTrue(along > 0.8, "On " + alliance + ", the robot should drive the way the path goes (" + leaving(path) + "), but was asked to go " + dir + ". Track the reef pose, and flip the path for red.");
  }

  @Test
  @DisplayName("On blue, the robot drives along the path, tracked with the reef pose")
  void blue() {
    follows("blue");
  }

  @Test
  @DisplayName("On red, the path is flipped to the red side")
  void red() {
    follows("red");
  }
}
