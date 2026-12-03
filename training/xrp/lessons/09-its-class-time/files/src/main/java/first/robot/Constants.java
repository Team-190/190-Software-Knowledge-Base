package first.robot;

/** One home for every number the robot uses, so other classes can look them up by name. */
public final class Constants {
  private Constants() {}

  // #region ids
  public static final int LEFT_MOTOR_ID = 0;
  public static final int RIGHT_MOTOR_ID = 1;
  public static final int LEFT_ENCODER_CHANNEL_A = 4;
  public static final int LEFT_ENCODER_CHANNEL_B = 5;
  public static final int RIGHT_ENCODER_CHANNEL_A = 6;
  public static final int RIGHT_ENCODER_CHANNEL_B = 7;
  // #endregion

  // #region conversion
  public static final double PULSES_PER_MOTOR_ROTATION = 12.0;
  public static final double GEAR_RATIO = 48.75;
  public static final double WHEEL_ROTATIONS_PER_PULSE =
      1.0 / (PULSES_PER_MOTOR_ROTATION * GEAR_RATIO);
  // #endregion

  // #region driving
  public static final double DRIVE_SPEED = 0.5;
  public static final double TARGET_DISTANCE_ROTATIONS = 5.0;
  // #endregion
}
