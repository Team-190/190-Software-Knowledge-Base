package first.robot.lessons;

import first.robot.util.AllianceFlipUtil;
import first.robot.v3_Horse.V3_HorseRobotState;
import com.pathplanner.lib.path.PathPlannerPath;
import org.wpilib.command2.Command;
import org.wpilib.math.geometry.Pose2d;

/** Running an auto routine by hand on fake mechanisms and a drivetrain that records what it's told. */
final class HorseAuto {
  final RecordingDrive drive = new RecordingDrive(); // built last, so PathPlanner drives this one
  final HorseMechanisms m = new HorseMechanisms();
  double fastest;

  /** Runs {@code auto} for up to {@code loops} loops; returns whether it finished. */
  boolean run(Command auto, int loops) {
    for (int i = 0; i < loops; i++) {
      if (m.run(auto, 1)) return true;
      fastest = Math.max(fastest, Math.hypot(drive.last.vx, drive.last.vy));
    }
    return false;
  }

  static Pose2d start(String path, boolean mirror) {
    try {
      PathPlannerPath p = PathPlannerPath.fromPathFile(path);
      if (mirror) p = p.mirrorPath();
      return AllianceFlipUtil.apply(p.getStartingHolonomicPose().get());
    } catch (Exception e) {
      throw new IllegalStateException("Couldn't read the path " + path, e);
    }
  }

  static double distanceFrom(Pose2d pose) {
    return V3_HorseRobotState.getGlobalPose().getTranslation().getDistance(pose.getTranslation());
  }
}
