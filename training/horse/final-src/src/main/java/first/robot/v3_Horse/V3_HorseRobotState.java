package first.robot.v3_Horse;

import static org.wpilib.units.Units.*;

import edu.wpi.team190.gompeilib.core.logging.Trace;
import edu.wpi.team190.gompeilib.core.state.localization.FieldZone;
import edu.wpi.team190.gompeilib.core.state.localization.Localization;
import edu.wpi.team190.gompeilib.core.utility.tunable.GompeiTunables;
import edu.wpi.team190.gompeilib.subsystems.vision.data.VisionPoseObservation;
import first.robot.FieldConstants;
import first.robot.util.AllianceFlipUtil;
import first.robot.util.HubActivePeriod;
import first.robot.util.NTPrefixes;
import first.robot.v3_Horse.subsystems.shooter.V3_HorseShooterConstants;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import lombok.*;
import org.littletonrobotics.junction.Logger;
import org.wpilib.driverstation.Alliance;
import org.wpilib.driverstation.MatchState;
import org.wpilib.fields.Field;
import org.wpilib.math.geometry.*;
import org.wpilib.math.interpolation.InterpolatingTreeMap;
import org.wpilib.math.interpolation.Interpolator;
import org.wpilib.math.interpolation.InverseInterpolator;
import org.wpilib.math.kinematics.SwerveModulePosition;
import org.wpilib.math.shape.Rectangle2d;
import org.wpilib.math.util.Units;
import org.wpilib.networktables.DoubleArrayPublisher;
import org.wpilib.networktables.NetworkTable;
import org.wpilib.networktables.NetworkTableInstance;
import org.wpilib.networktables.NetworkTablesJNI;
import org.wpilib.networktables.StringPublisher;
import org.wpilib.networktables.StructArrayPublisher;
import org.wpilib.system.Timer;
import org.wpilib.tunable.Tunable;
import org.wpilib.units.measure.Angle;
import org.wpilib.units.measure.AngularVelocity;
import org.wpilib.units.measure.Distance;

public class V3_HorseRobotState {
  @Getter private static final Field fieldLayout;
  @Getter private static Rotation2d cardinalDirection;

  private static double robotYawVelocity;

  private static final FieldZone globalZone;
  private static final FieldZone blueHubZone;
  private static final FieldZone redHubZone;
  private static final FieldZone blueTowerZone;
  private static final FieldZone redTowerZone;

  private static final Localization localization;

  @Getter private static Distance distanceToHub;
  @Getter private static Distance distanceToFeedTranslation;

  /** Field heading that points the shooter at the hub (in alliance zone) or nearest feed point. */
  @Getter private static Rotation2d aimAngle;

  @Getter private static boolean inAllianceZone;

  private static final InterpolatingTreeMap<Distance, Rotation2d> shootAngleTree;
  private static final InterpolatingTreeMap<Distance, AngularVelocity> shootSpeedTree;
  private static final InterpolatingTreeMap<Distance, Rotation2d> feedAngleTree;
  private static final InterpolatingTreeMap<Distance, AngularVelocity> feedSpeedTree;

  @Getter private static Rotation2d scoreAngle;
  @Getter private static AngularVelocity scoreVelocity;
  @Getter private static Rotation2d feedAngle;
  @Getter private static AngularVelocity feedVelocity;

  @Getter private static final LEDStates ledStates;

  @Setter @Getter private static long headingUpdateTimestamp;

  @Setter @Getter private static boolean isHopperRunning;

  private static final NetworkTable dashboardField =
      NetworkTableInstance.getDefault().getTable("DashboardField");
  private static final StringPublisher dashboardFieldType =
      dashboardField.getStringTopic(".type").publish();
  private static final DoubleArrayPublisher dashboardRobot =
      dashboardField.getDoubleArrayTopic("Robot").publish();
  private static final StructArrayPublisher<Pose2d> dashboardTrajectory =
      dashboardField.getStructArrayTopic("trajectory", Pose2d.struct).publish();

  static {
    fieldLayout = FieldConstants.tagLayoutType.getLayout();

    globalZone = new FieldZone(new HashSet<>(FieldConstants.AprilTags.globalTags));
    blueHubZone = new FieldZone(new HashSet<>(FieldConstants.AprilTags.blueHubTags));
    redHubZone = new FieldZone(new HashSet<>(FieldConstants.AprilTags.redHubTags));
    blueTowerZone = new FieldZone(new HashSet<>(FieldConstants.AprilTags.blueTowerTags));
    redTowerZone = new FieldZone(new HashSet<>(FieldConstants.AprilTags.redTowerTags));

    localization =
        new Localization(
            List.of(globalZone, blueHubZone, redHubZone, blueTowerZone, redTowerZone),
            V3_HorseConstants.DRIVE_CONSTANTS.driveConfig.kinematics(),
            2);

    // #student 29-distance-to-hub How far is the robot from the hub? Use the hub-zone pose and the (alliance-flipped) hub center.
    distanceToHub =
        Distance.ofBaseUnits(
            getHubZonePose()
                .getTranslation()
                .minus(AllianceFlipUtil.apply(FieldConstants.Hub.topCenterPoint.toTranslation2d()))
                .getNorm(),
            Meters);
    // #else
    // distanceToHub = Meters.of(0);
    // #endstudent

    distanceToFeedTranslation =
        Distance.ofBaseUnits(
            getGlobalPose()
                .getTranslation()
                .minus(AllianceFlipUtil.apply(FieldConstants.Outpost.BLUE_FEED_TRANSLATION))
                .getNorm(),
            Meters);

    aimAngle = Rotation2d.fromDegrees(0);

    ledStates = new LEDStates(false, false, false, false, false);

    shootAngleTree =
        new InterpolatingTreeMap<>(
            (start, end, q) ->
                InverseInterpolator.forDouble()
                    .inverseInterpolate(start.in(Meters), end.in(Meters), q.in(Meters)),
            Rotation2d::interpolate);
    shootSpeedTree =
        new InterpolatingTreeMap<>(
            (start, end, q) ->
                InverseInterpolator.forDouble()
                    .inverseInterpolate(start.in(Meters), end.in(Meters), q.in(Meters)),
            (start, end, t) ->
                AngularVelocity.ofBaseUnits(
                    Interpolator.forDouble()
                        .interpolate(start.in(RadiansPerSecond), end.in(RadiansPerSecond), t),
                    RadiansPerSecond));

    feedAngleTree =
        new InterpolatingTreeMap<>(
            (start, end, q) ->
                InverseInterpolator.forDouble()
                    .inverseInterpolate(start.in(Meters), end.in(Meters), q.in(Meters)),
            Rotation2d::interpolate);
    feedSpeedTree =
        new InterpolatingTreeMap<>(
            (start, end, q) ->
                InverseInterpolator.forDouble()
                    .inverseInterpolate(start.in(Meters), end.in(Meters), q.in(Meters)),
            (start, end, t) ->
                AngularVelocity.ofBaseUnits(
                    Interpolator.forDouble()
                        .interpolate(start.in(RadiansPerSecond), end.in(RadiansPerSecond), t),
                    RadiansPerSecond));

    // #student 28-shot-table Put the measured shots (see the lesson's table) into shootAngleTree and shootSpeedTree, one distance at a time.
    shootAngleTree.put(Meters.of(1.090), Rotation2d.fromDegrees(0.17));
    shootSpeedTree.put(Meters.of(1.090), RadiansPerSecond.of(140.0));

    shootAngleTree.put(Meters.of(1.348), Rotation2d.fromDegrees(4.0));
    shootSpeedTree.put(Meters.of(1.348), RadiansPerSecond.of(140.0));

    shootAngleTree.put(Meters.of(1.661), Rotation2d.fromDegrees(8.0));
    shootSpeedTree.put(Meters.of(1.661), RadiansPerSecond.of(145.0));

    shootAngleTree.put(Meters.of(2.0), Rotation2d.fromDegrees(10.0));
    shootSpeedTree.put(Meters.of(2.0), RadiansPerSecond.of(160.0));

    shootAngleTree.put(Meters.of(2.49), Rotation2d.fromDegrees(14.0));
    shootSpeedTree.put(Meters.of(2.49), RadiansPerSecond.of(165.0));

    shootAngleTree.put(Meters.of(3), Rotation2d.fromDegrees(18.0));
    shootSpeedTree.put(Meters.of(3), RadiansPerSecond.of(165.0));

    shootAngleTree.put(Meters.of(3.5), Rotation2d.fromDegrees(22.0));
    shootSpeedTree.put(Meters.of(3.5), RadiansPerSecond.of(165.0));

    shootAngleTree.put(Meters.of(4.0), Rotation2d.fromDegrees(21.3));
    shootSpeedTree.put(Meters.of(4.0), RadiansPerSecond.of(185.0));

    shootAngleTree.put(Meters.of(4.5), Rotation2d.fromDegrees(21.3));
    shootSpeedTree.put(Meters.of(4.5), RadiansPerSecond.of(190.0));
    // #else
    // #endstudent

    feedAngleTree.put(
        Meters.of(0.0),
        Rotation2d.fromDegrees(V3_HorseShooterConstants.HOOD_CONSTANTS.maxAngle.getDegrees()));

    feedSpeedTree.put(
        Meters.of(0.0), RadiansPerSecond.of(Units.rotationsPerMinuteToRadiansPerSecond(4500)));

    scoreAngle = new Rotation2d();
    scoreVelocity = AngularVelocity.ofBaseUnits(0, RadiansPerSecond);
    feedAngle = new Rotation2d();
    feedVelocity = AngularVelocity.ofBaseUnits(0, RadiansPerSecond);

    headingUpdateTimestamp = NetworkTablesJNI.now();

    dashboardFieldType.set("Field2d");
  }

  @Trace
  public static void periodic(
      Rotation2d robotHeading,
      double robotYawVelocity,
      SwerveModulePosition[] modulePositions) {
    V3_HorseRobotState.robotYawVelocity = robotYawVelocity;

    // #student 07-odometry Tell the localization where the wheels are now (time, heading, module positions) so it can update the pose.
    localization.addOdometryObservation(Timer.getTimestamp(), robotHeading, modulePositions);
    // #else
    // #endstudent

    Pose2d robotHubZonePose = getHubZonePose();

    Logger.recordOutput(NTPrefixes.POSE_DATA + "Global Pose", getGlobalPose());
    Logger.recordOutput(NTPrefixes.POSE_DATA + "Bumpers", getBumperOutline(getGlobalPose()));
    Logger.recordOutput(NTPrefixes.POSE_DATA + "Hub Zone Pose", robotHubZonePose);
    Logger.recordOutput(NTPrefixes.POSE_DATA + "Tower Zone Pose", getTowerZonePose());
    Translation2d hubTranslation =
        AllianceFlipUtil.apply(FieldConstants.Hub.topCenterPoint.toTranslation2d());

    // #student 29-distance-to-hub Every loop: how far is the robot from the hub? Same as when RobotState starts.
    distanceToHub =
        Distance.ofBaseUnits(
            getHubZonePose()
                .getTranslation()
                .minus(AllianceFlipUtil.apply(FieldConstants.Hub.topCenterPoint.toTranslation2d()))
                .getNorm(),
            Meters);
    // #else
    // distanceToHub = Meters.of(0);
    // #endstudent
    cardinalDirection =
        Rotation2d.fromRadians(
            Math.round(V3_HorseRobotState.getHeading().getRadians() / (Math.PI / 2.0))
                * (Math.PI / 2.0));
    Translation2d globalTranslation = getGlobalPose().getTranslation();
    Translation2d feedTranslation =
        globalTranslation.nearest(
            List.of(
                AllianceFlipUtil.apply(FieldConstants.Depot.BLUE_FEED_TRANSLATION),
                AllianceFlipUtil.apply(FieldConstants.Outpost.BLUE_FEED_TRANSLATION)));

    distanceToFeedTranslation =
        Distance.ofBaseUnits(globalTranslation.getDistance(feedTranslation), Meters);

    // #student 30-shot-lookup Look up the hood angle and flywheel speed for scoring (by hub distance) and feeding (by feed distance).
    scoreAngle = shootAngleTree.get(distanceToHub);
    scoreVelocity = shootSpeedTree.get(distanceToHub);

    feedAngle = feedAngleTree.get(distanceToFeedTranslation);
    feedVelocity = feedSpeedTree.get(distanceToFeedTranslation);
    // #else
    // #endstudent

    Rectangle2d allianceZone =
        new Rectangle2d(
            AllianceFlipUtil.apply(
                new Translation2d(
                    FieldConstants.LinesVertical.neutralZoneNear,
                    FieldConstants.fieldWidth + Units.inchesToMeters(15))),
            AllianceFlipUtil.apply(new Translation2d(0, -Units.inchesToMeters(-15))));

    inAllianceZone = allianceZone.contains(getGlobalPose().getTranslation());

    Translation2d aimFrom = inAllianceZone ? robotHubZonePose.getTranslation() : globalTranslation;
    Translation2d aimTarget = inAllianceZone ? hubTranslation : feedTranslation;
    // Shooter fires out the back of the robot, so face the rear toward the target
    aimAngle = aimTarget.minus(aimFrom).getAngle().orElse(Rotation2d.ZERO).plus(Rotation2d.PI);

    Logger.recordOutput(NTPrefixes.POSE_DATA + "Distance To Hub", distanceToHub);
    Logger.recordOutput(
        NTPrefixes.POSE_DATA + "Hub Translation", new Pose2d(hubTranslation, new Rotation2d()));
    Logger.recordOutput(NTPrefixes.ROBOT_STATE + "Hood/Feed Angle", feedAngle);
    Logger.recordOutput(NTPrefixes.ROBOT_STATE + "Shooter/Feed Velocity", feedVelocity);

    Logger.recordOutput(
        NTPrefixes.ROBOT_STATE + "Shift Period/Active", HubActivePeriod.isHubActive());
    Logger.recordOutput(
        NTPrefixes.ROBOT_STATE + "Shift Period/Time Remaining",
        (int) HubActivePeriod.getShiftTimeRemaining());
    Logger.recordOutput(
        NTPrefixes.ROBOT_STATE + "Shift Period/Current Shift", HubActivePeriod.getCurrentShift());

    Pose2d robot = getGlobalPose();
    dashboardRobot.set(new double[] {robot.getX(), robot.getY(), robot.getRotation().getDegrees()});
  }

  public static void addLocalizerVisionMeasurement(List<VisionPoseObservation> observations) {
    // #student 50-vision-measurements Feed camera pose observations into localization, but only when the robot is spinning slower than 20°/s (blurry otherwise).
    if (Math.abs(robotYawVelocity) <= Units.degreesToRadians(20.0))
      localization.addPoseObservations(observations);
    // #else
    // #endstudent
  }

  public static void resetPose(Pose2d pose) {
    localization.resetPose(pose);
  }

  /** The four corners of the bumpers on the field, back to the first one to close the outline. */
  private static Pose2d[] getBumperOutline(Pose2d robot) {
    double x = V3_HorseConstants.DRIVE_CONSTANTS.driveConfig.bumperLength() / 2.0;
    double y = V3_HorseConstants.DRIVE_CONSTANTS.driveConfig.bumperWidth() / 2.0;
    return new Pose2d[] {
      robot.transformBy(new Transform2d(x, y, Rotation2d.ZERO)),
      robot.transformBy(new Transform2d(x, -y, Rotation2d.ZERO)),
      robot.transformBy(new Transform2d(-x, -y, Rotation2d.ZERO)),
      robot.transformBy(new Transform2d(-x, y, Rotation2d.ZERO)),
      robot.transformBy(new Transform2d(x, y, Rotation2d.ZERO))
    };
  }

  public static Rotation2d getHeading() {
    return localization.getHeading();
  }

  public static Pose2d getGlobalPose() {
    return localization.getEstimatedPose(globalZone);
  }

  public static Pose2d getHubZonePose() {
    Pose2d hubZonePose;

    // use alliance pose if alliance is known, else fallback to global pose

    Optional<Alliance> alliance = MatchState.getAlliance();

    if (alliance.isPresent()) {
      if (alliance.get() == Alliance.RED) {
        hubZonePose = localization.getEstimatedPose(redHubZone);
      } else {
        hubZonePose = localization.getEstimatedPose(blueHubZone);
      }
    } else {
      // fall back to global pose if no alliance
      hubZonePose = getGlobalPose();
    }
    return hubZonePose;
  }

  public static Pose2d getTowerZonePose() {
    Pose2d towerZonePose;

    // use alliance pose if alliance is known, else fallback to global pose

    Optional<Alliance> alliance = MatchState.getAlliance();

    if (alliance.isPresent()) {
      if (alliance.get() == Alliance.RED) {
        towerZonePose = localization.getEstimatedPose(redTowerZone);
      } else {
        towerZonePose = localization.getEstimatedPose(blueTowerZone);
      }
    } else {
      // fall back to global pose if no alliance
      towerZonePose = getGlobalPose();
    }

    return towerZonePose;
  }

  public record FixedShotParameters(
      Tunable<Angle> hoodAngle, Tunable<AngularVelocity> flywheelSpeed) {}

  /** Robot angles are blue-alliance field headings; they are alliance-flipped at use time. */
  @RequiredArgsConstructor
  public enum FixedShots {
    FRONT_TOWER(
        new FixedShotParameters(
            GompeiTunables.value(
                "FixedShots/Front-Tower/Angle",
                Rotation2d.fromRadians(0.3490658503988659).getMeasure()),
            GompeiTunables.value("FixedShots/Front-Tower/Speed", RadiansPerSecond.of(155.0)))),
    SIDE_TOWER(
        new FixedShotParameters(
            GompeiTunables.value(
                "FixedShots/Side-Tower/Angle",
                Rotation2d.fromRadians(0.3490658503988659).getMeasure()),
            GompeiTunables.value("FixedShots/Side-Tower/Speed", RadiansPerSecond.of(165.0)))),
    CORNER(
        new FixedShotParameters(
            GompeiTunables.value(
                "FixedShots/Corner/Angle", Rotation2d.fromRadians(0.4517551306747923).getMeasure()),
            GompeiTunables.value("FixedShots/Corner/Speed", RadiansPerSecond.of(185))));

    @Getter private final FixedShotParameters parameters;
  }

  public static void setAutoTrajectory(Pose2d... trajectory) {
    dashboardTrajectory.set(trajectory);
  }

  @Data
  @AllArgsConstructor
  public static class LEDStates {
    boolean IntakeCollecting, IntakeIn, ShooterPrepping, ShooterShooting, Spitting;
  }
}
