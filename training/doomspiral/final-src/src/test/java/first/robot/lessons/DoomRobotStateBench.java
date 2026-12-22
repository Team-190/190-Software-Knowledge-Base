package first.robot.lessons;

import edu.wpi.team190.gompeilib.core.state.localization.EstimationRegion;
import edu.wpi.team190.gompeilib.core.state.localization.Localization;
import first.robot.FieldConstants;
import first.robot.subsystems.v1_DoomSpiral.V1_DoomSpiralRobotState;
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
import org.wpilib.math.kinematics.SwerveModulePosition;
import org.wpilib.simulation.DriverStationSim;

/** Runs DoomSpiral's RobotState by hand, with the wheels still. */
final class DoomRobotStateBench {
  private static final SwerveModulePosition[] STILL = {
    new SwerveModulePosition(), new SwerveModulePosition(), new SwerveModulePosition(), new SwerveModulePosition()
  };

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
    V1_DoomSpiralRobotState.resetPose(pose);
    loop();
  }

  /** One RobotState loop. */
  void loop() {
    V1_DoomSpiralRobotState.periodic(Rotation2d.ZERO, 0, STILL, null); // the gyro reads 0; resetPose sets the offset
  }

  /** The estimate RobotState keeps for one set of AprilTags (like FieldConstants.AprilTags.blueHubTags). */
  static EstimationRegion region(List<FieldTag> tags) {
    Localization localization = Peek.staticField(V1_DoomSpiralRobotState.class, "localization");
    List<EstimationRegion> regions = Peek.field(localization, "estimationRegions");
    Set<Integer> ids = tags.stream().map(FieldTag::getID).collect(Collectors.toSet());
    return regions.stream().filter(r -> r.getAprilTags().keySet().equals(ids)).findFirst().orElseThrow();
  }

  /** The top of this alliance's hub, on the field. */
  static Translation2d hub() {
    return AllianceFlipUtil.apply(FieldConstants.Hub.topCenterPoint.toTranslation2d());
  }

  static Pose2d pose(double x, double y, double deg) {
    return new Pose2d(x, y, Rotation2d.fromDegrees(deg));
  }
}
