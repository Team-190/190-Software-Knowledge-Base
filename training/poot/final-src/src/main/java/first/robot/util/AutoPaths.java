package first.robot.util;

import com.pathplanner.lib.path.PathPlannerPath;
import java.util.HashMap;
import java.util.Map;

/** Loads the auto paths in deploy/pathplanner/paths, each once. */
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
}
