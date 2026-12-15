package frc190.practice;

import java.util.ArrayList;
import java.util.List;

/**
 * A robot's clock for a snippet. Time only moves between loops, so five seconds of robot time take
 * no time at all, and every run gives the same result.
 */
public final class Practice {
  /** A robot's loop: 50 times a second. */
  public static final double LOOP_SECONDS = 0.02;

  private static final List<PracticeMotor> motors = new ArrayList<>();
  private static long loops;
  private static boolean enabled = true;

  private Practice() {}

  /** Runs {@code periodic} once per 20 ms loop for this many seconds of robot time. */
  public static void run(double seconds, Runnable periodic) {
    long end = loops + Math.round(seconds / LOOP_SECONDS);
    while (loops < end) {
      periodic.run();
      for (PracticeMotor motor : motors) {
        motor.step(LOOP_SECONDS);
      }
      loops++;
    }
  }

  /** Seconds since the program started, in robot time. */
  public static double time() {
    return loops / 50.0;
  }

  public static long nanos() {
    return loops * 20_000_000L;
  }

  /** True from {@code start} until {@code end} seconds: a driver holding a button, for a Trigger. */
  public static boolean between(double start, double end) {
    return time() >= start - 1e-9 && time() < end - 1e-9;
  }

  public static boolean isEnabled() {
    return enabled;
  }

  public static void setEnabled(boolean value) {
    enabled = value;
  }

  static void add(PracticeMotor motor) {
    motors.add(motor);
  }
}
