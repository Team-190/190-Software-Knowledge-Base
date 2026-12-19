package first.robot.lessons;

import first.robot.v3_Horse.V3_HorseRobotState;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.kinematics.SwerveModulePosition;
import org.wpilib.simulation.SimHooks;

/** Puts the robot somewhere on the field and runs RobotState once, with the wheels standing still. */
final class HorsePose {
  private HorsePose() {}

  private static SwerveModulePosition[] still() {
    SwerveModulePosition[] p = new SwerveModulePosition[4];
    for (int i = 0; i < 4; i++) p[i] = new SwerveModulePosition(0, Rotation2d.ZERO);
    return p;
  }

  /** Moves the robot to {@code pose} and runs one RobotState update there, turning at {@code yawRadPerSec}. */
  static void at(Pose2d pose, double yawRadPerSec) {
    V3_HorseRobotState.periodic(Rotation2d.ZERO, yawRadPerSec, still());
    V3_HorseRobotState.resetPose(pose);
    SimHooks.stepTiming(0.02);
    V3_HorseRobotState.periodic(Rotation2d.ZERO, yawRadPerSec, still());
  }

  static void at(Pose2d pose) {
    at(pose, 0);
  }
}
