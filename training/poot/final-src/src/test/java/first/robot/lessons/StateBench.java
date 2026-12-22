package first.robot.lessons;

import edu.wpi.team190.gompeilib.subsystems.vision.camera.Camera;
import first.robot.RobotState;
import first.robot.testing.Peek;
import org.wpilib.hardware.hal.AllianceStationID;
import org.wpilib.math.estimator.SwerveDrivePoseEstimator;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.interpolation.TimeInterpolatableBuffer;
import org.wpilib.math.kinematics.SwerveDriveOdometry;
import org.wpilib.math.kinematics.SwerveModulePosition;
import org.wpilib.simulation.DriverStationSim;
import org.wpilib.simulation.SimHooks;

/** Runs RobotState by hand: the test says what the gyro and the wheels read each loop. */
final class StateBench {
  private StateBench() {}

  /** What the wheels last read (RobotState keeps them). */
  static SwerveModulePosition[] wheels() {
    SwerveModulePosition[] now = Peek.staticField(RobotState.class, "modulePositions");
    SwerveModulePosition[] copy = new SwerveModulePosition[4];
    for (int i = 0; i < 4; i++) copy[i] = now[i] == null ? new SwerveModulePosition() : new SwerveModulePosition(now[i].distance, now[i].angle);
    return copy;
  }

  /** What the gyro last read. */
  static Rotation2d gyro() {
    Rotation2d g = Peek.staticField(RobotState.class, "robotHeading");
    return g == null ? Rotation2d.ZERO : g;
  }

  /** One RobotState loop, 20 ms later: the gyro reads {@code gyro}, and every wheel, pointing {@code wheelAngle} (robot-relative), has rolled {@code meters} further. */
  static void loop(Rotation2d gyro, double meters, Rotation2d wheelAngle) {
    SwerveModulePosition[] next = wheels();
    for (int i = 0; i < 4; i++) next[i] = new SwerveModulePosition(next[i].distance + meters, wheelAngle);
    SimHooks.stepTiming(0.02);
    RobotState.periodic(gyro, 0, 0, next, new Camera[0]);
  }

  /** One RobotState loop with the robot standing still. */
  static void loop() {
    SwerveModulePosition[] w = wheels();
    loop(gyro(), 0, w[0].angle);
  }

  /**
   * Puts the robot at {@code pose} in every estimate, without RobotState.resetRobotPose (a later
   * lesson): the estimators themselves are told.
   */
  static void place(Pose2d pose) {
    loop();
    for (String name : new String[] {"fieldLocalizer", "reefLocalizer"}) {
      SwerveDrivePoseEstimator e = Peek.staticField(RobotState.class, name);
      e.resetPosition(gyro(), wheels(), pose);
    }
    SwerveDriveOdometry odometry = Peek.staticField(RobotState.class, "odometry");
    odometry.resetPosition(gyro(), wheels(), pose);
    TimeInterpolatableBuffer<Pose2d> buffer = Peek.staticField(RobotState.class, "poseBuffer");
    buffer.clear();
    loop();
  }

  /** Puts the reef estimate at {@code reef} and the field estimate somewhere else. */
  static void place(Pose2d field, Pose2d reef) {
    place(field);
    SwerveDrivePoseEstimator e = Peek.staticField(RobotState.class, "reefLocalizer");
    e.resetPosition(gyro(), wheels(), reef);
  }

  static Pose2d pose(double x, double y, double deg) {
    return new Pose2d(x, y, Rotation2d.fromDegrees(deg));
  }

  static void alliance(String alliance) {
    DriverStationSim.setAllianceStationId(alliance.equals("red") ? AllianceStationID.RED_1 : AllianceStationID.BLUE_1);
    DriverStationSim.notifyNewData();
  }
}
