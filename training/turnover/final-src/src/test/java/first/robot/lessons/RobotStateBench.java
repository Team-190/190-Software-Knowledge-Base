package first.robot.lessons;

import edu.wpi.team190.gompeilib.core.state.localization.EstimationRegion;
import edu.wpi.team190.gompeilib.core.state.localization.Localization;
import first.robot.FieldConstants;
import first.robot.subsystems.v2_Turnover.V2_TurnoverRobotState;
import first.robot.testing.Peek;
import first.robot.util.AllianceFlipUtil;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import org.wpilib.fields.FieldTag;
import org.wpilib.hardware.hal.AllianceStationID;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.geometry.Translation2d;
import org.wpilib.math.kinematics.ChassisVelocities;
import org.wpilib.math.kinematics.SwerveModulePosition;
import org.wpilib.simulation.DriverStationSim;

/**
 * Turnover's RobotState with the robot put wherever a test wants it: the wheels never move, so the
 * pose stays where the test resets it, and the test says how fast the robot is going.
 */
final class RobotStateBench {
  private static final SwerveModulePosition[] STILL = {
    new SwerveModulePosition(), new SwerveModulePosition(), new SwerveModulePosition(), new SwerveModulePosition()
  };

  ChassisVelocities velocity = new ChassisVelocities();
  Rotation2d turret = Rotation2d.ZERO;
  boolean wrapping;

  /** Plays for {@code alliance} ("blue", "red", or anything else for not known yet). */
  static void alliance(String alliance) {
    DriverStationSim.setAllianceStationId(
        switch (alliance) {
          case "blue" -> AllianceStationID.BLUE_1;
          case "red" -> AllianceStationID.RED_1;
          default -> AllianceStationID.UNKNOWN;
        });
    DriverStationSim.notifyNewData();
  }

  /** Puts the robot at {@code pose} (every pose estimate), then runs RobotState for a loop. */
  void at(Pose2d pose) {
    loop(); // the wheels' last position is now STILL, so a reset sticks
    V2_TurnoverRobotState.resetPose(pose);
    loop();
  }

  /** One RobotState loop, with the wheels not moving. */
  void loop() {
    V2_TurnoverRobotState.periodic(Rotation2d.ZERO, 0, STILL, turret, wrapping, velocity, true, false);
  }

  void loops(int n) {
    for (int i = 0; i < n; i++) loop();
  }

  /** The estimate RobotState keeps for one set of AprilTags (like FieldConstants.AprilTags.blueHubTags). */
  static EstimationRegion region(List<FieldTag> tags) {
    Localization localization = Peek.staticField(V2_TurnoverRobotState.class, "localization");
    List<EstimationRegion> regions = Peek.field(localization, "estimationRegions");
    Set<Integer> ids = tags.stream().map(FieldTag::getID).collect(Collectors.toSet());
    return regions.stream().filter(r -> r.getAprilTags().keySet().equals(ids)).findFirst().orElseThrow();
  }

  /** The top of this alliance's hub, on the field. */
  static Translation2d hub() {
    return AllianceFlipUtil.apply(FieldConstants.Hub.topCenterPoint.toTranslation2d());
  }
}
