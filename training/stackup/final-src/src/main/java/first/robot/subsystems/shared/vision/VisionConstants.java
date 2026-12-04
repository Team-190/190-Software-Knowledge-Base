package first.robot.subsystems.shared.vision;

import edu.wpi.team190.gompeilib.subsystems.vision.VisionConstants.StaticLimelightConfig;
import edu.wpi.team190.gompeilib.subsystems.vision.camera.CameraType;
import first.robot.subsystems.shared.vision.CameraConstants.Limelight3GConstants;
import java.util.List;
import org.wpilib.math.geometry.Rotation3d;
import org.wpilib.math.geometry.Transform3d;
import org.wpilib.math.util.Units;

/**
 * StackUp's three Limelights, for GompeiLib's {@code CameraStaticLimelight}: what kind each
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
                  -0.211842, 0.0, 0.226176, new Rotation3d(0, 0, Units.degreesToRadians(-180))))
          .enableRewind(false)
          .build();

  public static final StaticLimelightConfig LIMELIGHT_LEFT =
      StaticLimelightConfig.builder()
          .key("left")
          .cameraType(CameraType.LIMELIGHT_3G)
          .horizontalFOV(Limelight3GConstants.HORIZONTAL_FOV)
          .verticalFOV(Limelight3GConstants.VERTICAL_FOV)
          .megatagXYStdev(Limelight3GConstants.MEGATAG_XY_STANDARD_DEVIATION_COEFFICIENT)
          .metatagThetaStdev(Limelight3GConstants.MEGATAG_THETA_STANDARD_DEVIATION_COEFFICIENT)
          .megatag2XYStdev(Limelight3GConstants.MEGATAG_2_XY_STANDARD_DEVIATION_COEFFICIENT)
          .robotToCameraTransform(
              new Transform3d(
                  -0.203974,
                  -0.281026,
                  0.237475,
                  new Rotation3d(0.0, 0, Units.degreesToRadians(225))))
          .enableRewind(false)
          .build();

  public static final StaticLimelightConfig LIMELIGHT_RIGHT =
      StaticLimelightConfig.builder()
          .key("right")
          .cameraType(CameraType.LIMELIGHT_3G)
          .horizontalFOV(Limelight3GConstants.HORIZONTAL_FOV)
          .verticalFOV(Limelight3GConstants.VERTICAL_FOV)
          .megatagXYStdev(Limelight3GConstants.MEGATAG_XY_STANDARD_DEVIATION_COEFFICIENT)
          .metatagThetaStdev(Limelight3GConstants.MEGATAG_THETA_STANDARD_DEVIATION_COEFFICIENT)
          .megatag2XYStdev(Limelight3GConstants.MEGATAG_2_XY_STANDARD_DEVIATION_COEFFICIENT)
          .robotToCameraTransform(
              new Transform3d(
                  -0.203974,
                  0.281026,
                  0.237475,
                  new Rotation3d(0, 0, Units.degreesToRadians(-225))))
          .enableRewind(false)
          .build();

  public static final List<StaticLimelightConfig> LIMELIGHTS =
      List.of(LIMELIGHT_CENTER, LIMELIGHT_LEFT, LIMELIGHT_RIGHT);
}
