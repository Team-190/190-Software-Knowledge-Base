package first.robot.util;

import com.pathplanner.lib.path.PathPlannerPath;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.wpilib.math.geometry.Pose2d;

/**
 * Loads the auto paths in deploy/pathplanner/paths, each once, and reads their ends for either
 * alliance.
 */
public final class AutoPaths {
  private static final Map<String, PathPlannerPath> loaded = new HashMap<>();

  private AutoPaths() {}

  /** The path saved as deploy/pathplanner/paths/{@code name}.path. */
  public static PathPlannerPath load(String name) {
    return loaded.computeIfAbsent(
        name,
        n -> {
          try {
            return PathPlannerPath.fromPathFile(n);
          } catch (Exception e) {
            throw new IllegalStateException(
                "Couldn't load deploy/pathplanner/paths/" + n + ".path: " + e.getMessage(), e);
          }
        });
  }

  /** Where the path starts, flipped for red. */
  public static Pose2d startPose(PathPlannerPath path) {
    return AllianceFlipUtil.apply(path.getStartingHolonomicPose().orElse(new Pose2d()));
  }

  /** Where the path ends (its last point, facing its goal rotation), flipped for red. */
  public static Pose2d endPose(PathPlannerPath path) {
    List<Pose2d> poses = path.getPathPoses();
    return AllianceFlipUtil.apply(
        new Pose2d(
            poses.get(poses.size() - 1).getTranslation(), path.getGoalEndState().rotation()));
  }

  /** Every point of the paths, one after another, flipped for red. */
  public static Pose2d[] poses(PathPlannerPath... paths) {
    return java.util.Arrays.stream(paths)
        .flatMap(p -> p.getPathPoses().stream())
        .map(AllianceFlipUtil::apply)
        .toArray(Pose2d[]::new);
  }
}
