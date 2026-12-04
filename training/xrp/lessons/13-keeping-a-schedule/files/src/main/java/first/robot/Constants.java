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

  // #region kp
  /**
   * The XRP's gyro reads 180° when it powers on, so 180° is the way the robot faced at the start.
   * Counter-clockwise is positive: 270° is a quarter turn left of that, 90° a quarter turn right.
   */
  public static final double FORWARD_HEADING_DEGREES = 180.0;

  /** How hard to steer back toward our heading, per degree of error. */
  public static final double DRIVE_KP = 0.025;
  // #endregion

  // #region wall
  /** Stop driving if something is closer than this in front of the rangefinder. */
  public static final double WALL_STOP_DISTANCE_METERS = 0.25;
  // #endregion

  // #region turning
  public static final double TURN_KP = 0.015;
  public static final double TURN_KD = 0.0025;
  public static final double MAX_TURN_SPEED = 0.6;
  /** Distance between the centers of the two wheels. */
  public static final double TRACK_WIDTH_INCHES = 6.1;
  // #endregion

  // #region tolerances
  /** A turn is "done" once we are this close to the target... */
  public static final double TURN_TOLERANCE_DEGREES = 2.0;
  /** ...and spinning slower than this. */
  public static final double TURN_SETTLED_RATE_DEGREES_PER_SECOND = 5.0;
  // #endregion
}
