package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import first.robot.subsystems.shared.fourbarlinkage.FourBarLinkage;
import first.robot.subsystems.shared.fourbarlinkage.FourBarLinkageConstants.LinkageState;
import java.util.List;
import org.wpilib.units.Units;

/** Where the intake's links sit at a few motor angles, measured from the finished robot code. */
final class FourBarAngles {
  private FourBarAngles() {}

  /** Motor angle (degrees), then where the coupler and the follower point (degrees). */
  static final double[][] MEASURED = {
    {9.0, 18.873905, -60.909742},
    {99.5, -19.0662, -118.603126},
    {190.0, -52.651474, 143.68937}
  };

  /** Puts the motor at {@code degrees} and runs one loop. */
  static List<LinkageState> at(FourBarLinkage linkage, FourBarFake io, double degrees) {
    io.position = Units.Degrees.of(degrees);
    linkage.periodic();
    return linkage.getLinkagePoses();
  }

  /** Same direction, give or take {@code tolerance} degrees (and whole turns). */
  static void sameAngle(double expected, double actual, double tolerance, String message) {
    double off = Math.IEEEremainder(actual - expected, 360);
    assertEquals(0, off, tolerance, message + " Expected " + expected + "°, got " + actual + "°.");
  }
}
