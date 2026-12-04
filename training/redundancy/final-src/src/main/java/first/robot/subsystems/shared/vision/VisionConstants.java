package first.robot.subsystems.shared.vision;

import edu.wpi.team190.gompeilib.subsystems.vision.VisionConstants.StaticLimelightConfig;
import edu.wpi.team190.gompeilib.subsystems.vision.camera.CameraType;
import first.robot.subsystems.shared.vision.CameraConstants.Limelight3GConstants;
import first.robot.subsystems.shared.vision.CameraConstants.Limelight4Constants;
import java.util.List;
import org.wpilib.math.geometry.Rotation3d;
import org.wpilib.math.geometry.Transform3d;
import org.wpilib.math.util.Units;

/**
 * Redundancy's three Limelights, for GompeiLib's {@code CameraStaticLimelight}: what kind each
 * is, how much to trust its pose estimates, and where it sits on the robot.
 */
public class VisionConstants {
  public static final StaticLimelightConfig LIMELIGHT_CENTER =
      StaticLimelightConfig.builder()
          .key("center")
          .cameraType(CameraType.LIMELIGHT_3G)
          .horizontalFOV(Limelight3GConstants.HORIZONTAL_FOV)
          .verticalFOV(Limelight3GConstants.VERTICAL_FOV)
          .megatagXYStdev(Limelight3GConstants.MEGATAG_XY_STANDARD_DEVIATION_COEFFICIENT)
          .metatagThetaStdev(Limelight3GConstants.MEGATAG_THETA_STANDARD_DEVIATION_COEFFICIENT)
          .megatag2XYStdev(Limelight3GConstants.MEGATAG_2_XY_STANDARD_DEVIATION_COEFFICIENT)
          .robotToCameraTransform(
              new Transform3d(
                  -0.211842,
                  -0.004974,
                  0.221448,
                  new Rotation3d(0, 0, Units.degreesToRadians(-180))))
          .enableRewind(false)
          .build();

  public static final StaticLimelightConfig LIMELIGHT_LEFT =
      StaticLimelightConfig.builder()
          .key("left")
          .cameraType(CameraType.LIMELIGHT_4)
          .horizontalFOV(Limelight4Constants.HORIZONTAL_FOV)
          .verticalFOV(Limelight4Constants.VERTICAL_FOV)
          .megatagXYStdev(Limelight4Constants.MEGATAG_XY_STANDARD_DEVIATION_COEFFICIENT)
          .metatagThetaStdev(Limelight4Constants.MEGATAG_THETA_STANDARD_DEVIATION_COEFFICIENT)
          .megatag2XYStdev(Limelight4Constants.MEGATAG_2_XY_STANDARD_DEVIATION_COEFFICIENT)
          .robotToCameraTransform(
              new Transform3d(
                  -0.204072,
                  -0.280928,
                  0.231125,
                  new Rotation3d(0.0, 0, Units.degreesToRadians(225))))
          .enableRewind(false)
          .build();

  public static final StaticLimelightConfig LIMELIGHT_RIGHT =
      StaticLimelightConfig.builder()
          .key("right")
          .cameraType(CameraType.LIMELIGHT_4)
          .horizontalFOV(Limelight4Constants.HORIZONTAL_FOV)
          .verticalFOV(Limelight4Constants.VERTICAL_FOV)
          .megatagXYStdev(Limelight4Constants.MEGATAG_XY_STANDARD_DEVIATION_COEFFICIENT)
          .metatagThetaStdev(Limelight4Constants.MEGATAG_THETA_STANDARD_DEVIATION_COEFFICIENT)
          .megatag2XYStdev(Limelight4Constants.MEGATAG_2_XY_STANDARD_DEVIATION_COEFFICIENT)
          .robotToCameraTransform(
              new Transform3d(
                  -0.204072,
                  0.280928,
                  0.231125,
                  new Rotation3d(0, 0, Units.degreesToRadians(-225))))
          .enableRewind(false)
          .build();

  public static final List<StaticLimelightConfig> LIMELIGHTS =
      List.of(LIMELIGHT_CENTER, LIMELIGHT_LEFT, LIMELIGHT_RIGHT);
}
