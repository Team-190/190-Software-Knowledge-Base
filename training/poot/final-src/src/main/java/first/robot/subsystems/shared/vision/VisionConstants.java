package first.robot.subsystems.shared.vision;

import edu.wpi.team190.gompeilib.subsystems.vision.VisionConstants.GompeiVisionConfig;
import edu.wpi.team190.gompeilib.subsystems.vision.camera.CameraType;
import first.robot.subsystems.shared.vision.CameraConstants.ThriftyCamConstants;
import java.util.List;
import org.wpilib.math.geometry.Pose3d;
import org.wpilib.math.geometry.Rotation3d;
import org.wpilib.math.linalg.MatBuilder;
import org.wpilib.math.linalg.Matrix;
import org.wpilib.math.numbers.N1;
import org.wpilib.math.numbers.N3;
import org.wpilib.math.numbers.N5;
import org.wpilib.math.util.Units;

/**
 * Poot's four GompeiVision cameras (ThriftyCams on coprocessors), for GompeiLib's {@code
 * CameraGompeiVision}. Each has its calibration (camera matrix and distortion) and where it sits on
 * the robot.
 */
public class VisionConstants {
  /** Vision poses farther than this outside the field are thrown away. */
  public static final double FIELD_BORDER_MARGIN = 0.5;

  public static final GompeiVisionConfig BACK_BOTTOM_LEFT = // Back Right robot relative
      GompeiVisionConfig.builder()
          .key("camera_backbottomleft")
          .hardwareID("camera_backbottomleft")
          .cameraType(CameraType.THRIFTYCAM)
          .exposure(50.0)
          .gain(0.0)
          .horizontalFOV(ThriftyCamConstants.HORIZONTAL_FOV)
          .width(ThriftyCamConstants.WIDTH)
          .height(ThriftyCamConstants.HEIGHT)
          .cameraMatrix(
              new Matrix<N3, N3>(
                  MatBuilder.fill(
                      N3.instance,
                      N3.instance,
                      1381.859898393546,
                      0,
                      741.0665606797552,
                      0,
                      1388.430990713648,
                      626.5683262179745,
                      0,
                      0,
                      1)))
          .distortionCoefficients(
              new Matrix<N5, N1>(
                  MatBuilder.fill(
                      N5.instance,
                      N1.instance,
                      -0.026870821933410,
                      0.034738098307543,
                      -0.0005183171,
                      0.0005800466,
                      -0.050574364954119)))
          .verticalFOV(ThriftyCamConstants.VERTICAL_FOV)
          .singletagXYStdev(ThriftyCamConstants.SINGLETAG_XY_STANDARD_DEVIATION_COEFFICIENT)
          .thetaStdev(ThriftyCamConstants.THETA_STANDARD_DEVIATION_COEFFICIENT)
          .multitagXYStdev(ThriftyCamConstants.MULTITAG_XY_STANDARD_DEVIATION_COEFFICIENT)
          .robotRelativePose(
              new Pose3d(
                  Units.inchesToMeters(-11.0),
                  Units.inchesToMeters(-11.75),
                  Units.inchesToMeters(9.182678),
                  new Rotation3d(0, Units.degreesToRadians(-20), Units.degreesToRadians(-65))))
          .build();

  public static final GompeiVisionConfig BACK_RIGHT = // Front Left robot relative
      GompeiVisionConfig.builder()
          .key("camera_backright")
          .hardwareID("camera_backright")
          .cameraType(CameraType.THRIFTYCAM)
          .exposure(50.0)
          .gain(0.0)
          .horizontalFOV(ThriftyCamConstants.HORIZONTAL_FOV)
          .width(ThriftyCamConstants.WIDTH)
          .height(ThriftyCamConstants.HEIGHT)
          .cameraMatrix(
              new Matrix<N3, N3>(
                  MatBuilder.fill(
                      N3.instance,
                      N3.instance,
                      1364.233774114576,
                      0,
                      833.9370492297464,
                      0,
                      1359.524805084978,
                      697.4271592073976,
                      0,
                      0,
                      1)))
          .distortionCoefficients(
              new Matrix<N5, N1>(
                  MatBuilder.fill(
                      N5.instance,
                      N1.instance,
                      -0.032643825214208,
                      0.006677356066269,
                      0.0009003298,
                      0.0000022707354437,
                      0.004509255043043)))
          .verticalFOV(ThriftyCamConstants.VERTICAL_FOV)
          .singletagXYStdev(ThriftyCamConstants.SINGLETAG_XY_STANDARD_DEVIATION_COEFFICIENT)
          .thetaStdev(ThriftyCamConstants.THETA_STANDARD_DEVIATION_COEFFICIENT)
          .multitagXYStdev(ThriftyCamConstants.MULTITAG_XY_STANDARD_DEVIATION_COEFFICIENT)
          .robotRelativePose(
              new Pose3d(
                  Units.inchesToMeters(11.0),
                  Units.inchesToMeters(11.75),
                  Units.inchesToMeters(9.182678),
                  new Rotation3d(
                      0, Units.degreesToRadians(-20.0), Units.degreesToRadians(115.0))))
          .build();

  public static final GompeiVisionConfig FRONT_RIGHT = // Back Left robot relative
      GompeiVisionConfig.builder()
          .key("camera_frontright")
          .hardwareID("camera_frontright")
          .cameraType(CameraType.THRIFTYCAM)
          .exposure(50.0)
          .gain(0.0)
          .horizontalFOV(ThriftyCamConstants.HORIZONTAL_FOV)
          .width(ThriftyCamConstants.WIDTH)
          .height(ThriftyCamConstants.HEIGHT)
          .cameraMatrix(
              new Matrix<N3, N3>(
                  MatBuilder.fill(
                      N3.instance,
                      N3.instance,
                      1369.692474966544,
                      0,
                      787.7364691969475,
                      0,
                      1369.438576249971,
                      623.5492216309891,
                      0,
                      0,
                      1)))
          .distortionCoefficients(
              new Matrix<N5, N1>(
                  MatBuilder.fill(
                      N5.instance,
                      N1.instance,
                      -0.012505958090617,
                      -0.055114601985320,
                      0.000799901335506,
                      0.003926554248417,
                      0.079675565790226)))
          .verticalFOV(ThriftyCamConstants.VERTICAL_FOV)
          .singletagXYStdev(ThriftyCamConstants.SINGLETAG_XY_STANDARD_DEVIATION_COEFFICIENT)
          .thetaStdev(ThriftyCamConstants.THETA_STANDARD_DEVIATION_COEFFICIENT)
          .multitagXYStdev(ThriftyCamConstants.MULTITAG_XY_STANDARD_DEVIATION_COEFFICIENT)
          .robotRelativePose(
              new Pose3d(
                  Units.inchesToMeters(-11.0),
                  Units.inchesToMeters(11.75),
                  Units.inchesToMeters(9.182678),
                  new Rotation3d(0, Units.degreesToRadians(-20.0), Units.degreesToRadians(65.0))))
          .build();

  public static final GompeiVisionConfig FRONT_LEFT = // Front Right robot relative
      GompeiVisionConfig.builder()
          .key("camera_frontleft")
          .hardwareID("camera_frontleft")
          .cameraType(CameraType.THRIFTYCAM)
          .exposure(50.0)
          .gain(0.0)
          .horizontalFOV(ThriftyCamConstants.HORIZONTAL_FOV)
          .width(ThriftyCamConstants.WIDTH)
          .height(ThriftyCamConstants.HEIGHT)
          .cameraMatrix(
              new Matrix<N3, N3>(
                  MatBuilder.fill(
                      N3.instance,
                      N3.instance,
                      1110.6402873755883,
                      0,
                      613.8829964701134,
                      0,
                      1105.8384147122115,
                      492.2432667528521,
                      0,
                      0,
                      1)))
          .distortionCoefficients(
              new Matrix<N5, N1>(
                  MatBuilder.fill(
                      N5.instance,
                      N1.instance,
                      -0.028655371446734232,
                      -0.011652596818001043,
                      -0.0013733428778411353,
                      0.003188600213446814,
                      0.03699152783241122)))
          .verticalFOV(ThriftyCamConstants.VERTICAL_FOV)
          .singletagXYStdev(ThriftyCamConstants.SINGLETAG_XY_STANDARD_DEVIATION_COEFFICIENT)
          .thetaStdev(ThriftyCamConstants.THETA_STANDARD_DEVIATION_COEFFICIENT)
          .multitagXYStdev(ThriftyCamConstants.MULTITAG_XY_STANDARD_DEVIATION_COEFFICIENT)
          .robotRelativePose(
              new Pose3d(
                  Units.inchesToMeters(11.0),
                  Units.inchesToMeters(-11.75),
                  Units.inchesToMeters(9.182678),
                  new Rotation3d(
                      0, Units.degreesToRadians(-20.0), Units.degreesToRadians(-115.0))))
          .build();

  public static final List<GompeiVisionConfig> POOT_CAMERAS =
      List.of(BACK_BOTTOM_LEFT, BACK_RIGHT, FRONT_RIGHT, FRONT_LEFT);
}
