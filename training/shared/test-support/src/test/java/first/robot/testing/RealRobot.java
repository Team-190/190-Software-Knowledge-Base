package first.robot.testing;

import java.io.BufferedReader;
import java.io.File;
import java.io.InputStreamReader;
import java.lang.reflect.Array;
import java.lang.reflect.Field;
import java.lang.reflect.Modifier;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.IdentityHashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.TimeUnit;
import org.wpilib.hardware.hal.HAL;
import org.wpilib.simulation.DriverStationSim;

/**
 * The robot as it is built for the real robot: what each part of it ended up made of. The robot's own
 * {@code Robot()} constructor runs, unchanged, with {@code RobotConfig.ROBOT} set to the real robot
 * and on "real hardware" ({@link Pretend}), so it builds the hardware IO, whichever way the student
 * wrote that code.
 *
 * <p>That builds the whole robot, which would leave buttons, autos and dashboards behind for every
 * other test, so it happens in a separate Java process. It runs once per test run.
 *
 * <p>It also reports which log receivers the real robot's start-up added ({@link #logReceivers}).
 *
 * <p>The answer maps each part's path, like {@code robotContainer.drive.gyroIO}, to the name of
 * its class, like {@code GyroIOPigeon2}. Logging is not started, so nothing is written anywhere.
 */
public final class RealRobot {
  private RealRobot() {}

  private static Map<String, String> parts;
  private static String failure;

  /**
   * What each part of the real robot (built with {@code RobotConfig.ROBOT = realRobotType}) is made
   * of. Throws, with the robot's own error, if building it failed.
   */
  public static synchronized Map<String, String> parts(String realRobotType) {
    if (parts == null && failure == null) build(realRobotType);
    if (failure != null) throw new AssertionError("Building the real robot failed:\n" + failure);
    return parts;
  }

  private static final String RECEIVERS = "(log receivers)";

  /** The class names of the log receivers the real robot's start-up added, sorted. */
  public static List<String> logReceivers(String realRobotType) {
    String all = parts(realRobotType).get(RECEIVERS);
    return all == null || all.isEmpty() ? List.of() : List.of(all.split(","));
  }

  /** The class names of {@code objects}, sorted. */
  public static List<String> names(List<?> objects) {
    return objects.stream().map(o -> o.getClass().getSimpleName()).sorted().toList();
  }

  /** The class name of the part at {@code path}, or null if there's no such part. */
  public static String part(String realRobotType, String path) {
    return parts(realRobotType).get(path);
  }

  private static void build(String realRobotType) {
    String java = ProcessHandle.current().info().command().orElse(System.getProperty("java.home") + File.separator + "bin" + File.separator + "java");
    List<String> cmd = new ArrayList<>(List.of(java, "-cp", System.getProperty("java.class.path")));
    String lib = System.getProperty("java.library.path");
    if (lib != null) cmd.add("-Djava.library.path=" + lib);
    cmd.add(RealRobot.class.getName());
    cmd.add(realRobotType);
    try {
      Process p = new ProcessBuilder(cmd).redirectErrorStream(true).start();
      Map<String, String> found = new LinkedHashMap<>();
      StringBuilder output = new StringBuilder();
      try (BufferedReader r = new BufferedReader(new InputStreamReader(p.getInputStream(), StandardCharsets.UTF_8))) {
        String line;
        while ((line = r.readLine()) != null) {
          if (line.startsWith(PREFIX)) {
            String[] kv = line.substring(PREFIX.length()).split("=", 2);
            found.put(kv[0], kv[1]);
          } else {
            output.append(line).append('\n');
          }
        }
      }
      if (!p.waitFor(120, TimeUnit.SECONDS)) p.destroyForcibly();
      if (p.exitValue() != 0 || found.isEmpty()) failure = output.toString();
      else parts = Collections.unmodifiableMap(found);
    } catch (Exception e) {
      failure = e.toString();
    }
  }

  private static final String PREFIX = "@part ";

  /** In the separate process: build the real robot and print its parts. */
  public static void main(String[] args) {
    int status = 0;
    try {
      HAL.initialize();
      DriverStationSim.setDsAttached(true);
      DriverStationSim.notifyNewData();
      Object robot = Pretend.robot(args[0]).onRealHardware(true).skipLoggerStart().construct("first.robot.Robot");
      print("", robot, 0, Collections.newSetFromMap(new IdentityHashMap<>()));
      System.out.println(PREFIX + RECEIVERS + "=" + String.join(",", names(LogReceivers.all())));
    } catch (Throwable t) {
      t.printStackTrace(System.out);
      status = 1;
    }
    System.out.flush();
    // The real robot's hardware threads would keep this process alive.
    Runtime.getRuntime().halt(status);
  }

  /** Prints every field of {@code o} that holds robot or GompeiLib parts, a few levels deep. */
  private static void print(String path, Object o, int depth, Set<Object> seen) {
    if (o == null || depth > 6 || !seen.add(o)) return;
    for (Class<?> c = o.getClass(); c != null && c != Object.class; c = c.getSuperclass()) {
      for (Field f : c.getDeclaredFields()) {
        if (Modifier.isStatic(f.getModifiers()) || f.isSynthetic()) continue;
        Object v;
        try {
          f.setAccessible(true);
          v = f.get(o);
        } catch (RuntimeException | IllegalAccessException e) {
          continue;
        }
        if (v == null) continue;
        String p = path.isEmpty() ? f.getName() : path + "." + f.getName();
        if (v.getClass().isArray() && !v.getClass().getComponentType().isPrimitive()) {
          for (int i = 0; i < Array.getLength(v); i++) visit(p + "[" + i + "]", Array.get(v, i), depth, seen);
        } else if (v instanceof List<?> list) {
          for (int i = 0; i < list.size(); i++) visit(p + "[" + i + "]", list.get(i), depth, seen);
        } else {
          visit(p, v, depth, seen);
        }
      }
    }
  }

  private static void visit(String path, Object v, int depth, Set<Object> seen) {
    if (v == null) return;
    String name = v.getClass().getName();
    boolean ours = name.startsWith("first.robot.") || name.startsWith("edu.wpi.team190.");
    if (!ours) return;
    String simple = v.getClass().getSimpleName();
    System.out.println(PREFIX + path + "=" + (simple.isEmpty() ? name : simple));
    if (!v.getClass().isSynthetic() && !name.contains("$$Lambda")) print(path, v, depth + 1, seen);
  }
}
