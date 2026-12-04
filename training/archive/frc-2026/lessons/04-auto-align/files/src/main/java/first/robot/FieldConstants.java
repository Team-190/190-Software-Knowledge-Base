package first.robot;

import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.geometry.Translation2d;

/**
 * 2026 Rebuilt field. Numbers come from WPILib's AndyMark AprilTag layout, the same source as
 * FieldConstants in 190's 2k26 code. +x points from the blue wall toward the red wall.
 */
public final class FieldConstants {
  private FieldConstants() {}

  public static final double FIELD_LENGTH = 16.518;
  public static final double FIELD_WIDTH = 8.043;

  public static final double HUB_WIDTH = 1.194; // 47 in
  /** Center of the blue hub: AprilTag 26's x plus half the hub's width, centered side to side. */
  public static final Translation2d BLUE_HUB = new Translation2d(4.0079 + HUB_WIDTH / 2, FIELD_WIDTH / 2);
  /** Center of the red hub (AprilTag 4). */
  public static final Translation2d RED_HUB = new Translation2d(11.2978 + HUB_WIDTH / 2, FIELD_WIDTH / 2);

  // #region spots
  /** 1.6 m in front of the blue hub, facing it. */
  public static final Pose2d HUB_FRONT_SPOT = new Pose2d(BLUE_HUB.getX() - 1.6, BLUE_HUB.getY(), Rotation2d.ZERO);
  /** Off the hub's left side, angled in toward it. */
  public static final Pose2d HUB_LEFT_SPOT =
      new Pose2d(BLUE_HUB.getX() - 1.2, BLUE_HUB.getY() + 1.5, Rotation2d.fromDegrees(-45));
  // #endregion
}
