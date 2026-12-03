package first.robot;

import static org.wpilib.units.Units.*;

import first.robot.FieldConstants.Reef;
import first.robot.FieldConstants.Reef.ReefPose;
import first.robot.FieldConstants.Reef.ReefState;
import first.robot.subsystems.shared.drive.DriveConstants;
import edu.wpi.team190.gompeilib.core.utility.GeometryUtil;
import edu.wpi.team190.gompeilib.subsystems.vision.VisionConstants.GompeiVisionConfig;
import edu.wpi.team190.gompeilib.subsystems.vision.camera.Camera;
import edu.wpi.team190.gompeilib.subsystems.vision.data.VisionMultiTxTyObservation;
import edu.wpi.team190.gompeilib.subsystems.vision.data.VisionPoseObservation;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;
import java.util.function.Supplier;
import org.wpilib.fields.Field;
import org.wpilib.fields.Fields;
import org.wpilib.math.geometry.Pose3d;
import org.wpilib.math.geometry.Transform2d;
import org.wpilib.math.geometry.Translation2d;
import org.wpilib.math.linalg.VecBuilder;
import first.robot.util.*;
import java.util.Optional;
import lombok.Getter;
import lombok.Setter;
import org.littletonrobotics.junction.Logger;
import org.wpilib.math.estimator.SwerveDrivePoseEstimator;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.interpolation.TimeInterpolatableBuffer;
import org.wpilib.math.kinematics.SwerveDriveOdometry;
import org.wpilib.math.kinematics.SwerveModulePosition;
import org.wpilib.math.linalg.Matrix;
import org.wpilib.math.numbers.N1;
import org.wpilib.math.numbers.N3;
import org.wpilib.math.util.MathUtil;
import org.wpilib.networktables.NetworkTableInstance;
import org.wpilib.networktables.NetworkTablesJNI;
import org.wpilib.system.Timer;

public class RobotState {
  private static Rotation2d robotHeading;
  private static Rotation2d headingOffset;
  private static SwerveModulePosition[] modulePositions;

  /** The 2025 Reefscape field (AndyMark): where every AprilTag is. */
  public static final Supplier<Field> FIELD =
      () -> Field.loadField(Fields.FRC_2025_REEFSCAPE_ANDY_MARK);

  private static final SwerveDrivePoseEstimator fieldLocalizer;
  private static final SwerveDrivePoseEstimator reefLocalizer;
  private static final SwerveDriveOdometry odometry;

  @Getter private static ReefAlignData reefAlignData;
  @Getter private static OperatorInputData OIData;
  @Getter private static HeadingData headingData;

  @Getter @Setter private static RobotMode mode;
  @Getter @Setter private static boolean hasAlgae;
  @Getter private static ScoreSide scoreSide;

  @Getter @Setter private static boolean isIntakingCoral;
  @Getter @Setter private static boolean isIntakingAlgae;
  @Getter @Setter private static boolean isAutoAligning;
  @Getter @Setter private static boolean autoClapOverride;
  @Getter @Setter private static boolean climberReady;

  private static final TimeInterpolatableBuffer<Pose2d> poseBuffer;

  static {
    switch (Constants.ROBOT) {
      case V3_POOT:
      case V3_POOT_SIM:
        break;
    }

    OIData = new OperatorInputData(ReefPose.LEFT, ReefState.STOW);
    scoreSide = ScoreSide.RIGHT;

    robotHeading = new Rotation2d();
    headingOffset = new Rotation2d();
    modulePositions = new SwerveModulePosition[4];

    for (int i = 0; i < modulePositions.length; i++) {
      modulePositions[i] = new SwerveModulePosition();
    }

    fieldLocalizer =
        new SwerveDrivePoseEstimator(
            DriveConstants.DRIVE_CONFIG.kinematics(),
            new Rotation2d(),
            modulePositions,
            new Pose2d());
    reefLocalizer =
        new SwerveDrivePoseEstimator(
            DriveConstants.DRIVE_CONFIG.kinematics(),
            new Rotation2d(),
            modulePositions,
            new Pose2d());
    odometry =
        new SwerveDriveOdometry(
            DriveConstants.DRIVE_CONFIG.kinematics(), new Rotation2d(), modulePositions);

    reefAlignData =
        new ReefAlignData(
            -1, new Pose2d(), new Pose2d(), 0.0, 0.0, false, false, ReefState.ALGAE_INTAKE_BOTTOM);
    headingData = new HeadingData(robotHeading, NetworkTablesJNI.now(), 0.0);

    poseBuffer = TimeInterpolatableBuffer.createBuffer(2.0);
  }

  public RobotState() {}

  public static void periodic(
      Rotation2d robotHeading,
      long latestRobotHeadingTimestamp,
      double robotYawVelocity,
      SwerveModulePosition[] modulePositions,
      Camera[] cameras) {
    RobotState.robotHeading = robotHeading;
    RobotState.modulePositions = modulePositions;

    // #student reef-localizers Feed the new gyro angle and wheel distances to both pose estimators and the plain odometry, and remember the pose.
    fieldLocalizer.updateWithTime(Timer.getTimestamp(), robotHeading, modulePositions);
    reefLocalizer.updateWithTime(Timer.getTimestamp(), robotHeading, modulePositions);
    odometry.update(robotHeading, modulePositions);

    // Add pose to buffer at timestamp
    poseBuffer.addSample(Timer.getTimestamp(), odometry.getPose());
    // #else
    // #endstudent


    NetworkTableInstance.getDefault().flush();

    int closestReefTag = getMinDistanceReefTag();

    // if (RobotMode.disabled()) {
    // resetRobotPose(getRobotPoseField());
    // }


    // Code will set the robot to the correct position based on the reef tag it is
    // closest to for
    // auto
    // alignment to the reef to score coral

    // --- 1. Get the BASE setpoint (the target location on the field) ---

    Pose2d baseCoralSetpoint =
        OIData.currentReefHeight().equals(ReefState.L1)
            ? Reef.reefMap.get(closestReefTag).getPostSetpoint(ReefPose.CENTER)
            : Reef.reefMap.get(closestReefTag).getPostSetpoint(OIData.currentReefPost());

    Pose2d autoAlignCoralSetpoint = baseCoralSetpoint;

    // #student poot-score-side L1 scores straight on (CENTER); otherwise score on whichever side of the robot faces the reef with less turning.
    if (OIData.currentReefHeight().equals(ReefState.L1)) {
      scoreSide = ScoreSide.CENTER;
    } else {

      // --- 2. Automatically determine the closest side of the ROBOT ---
      if (Math.abs(
              MathUtil.angleModulus(
                  baseCoralSetpoint
                      .getRotation()
                      .rotateBy(Rotation2d.fromDegrees(-90))
                      .minus(RobotState.getRobotPoseField().getRotation())
                      .getRadians()))
          <= Math.abs(
              MathUtil.angleModulus(
                  baseCoralSetpoint
                      .getRotation()
                      .rotateBy(Rotation2d.fromDegrees(90))
                      .minus(RobotState.getRobotPoseField().getRotation())
                      .getRadians()))) {
        scoreSide = ScoreSide.RIGHT;
      } else {
        scoreSide = ScoreSide.LEFT;
      }

      // --- 3. Now, create the FINAL setpoint using the newly-set scoreSide ---
      if (scoreSide == ScoreSide.RIGHT) {
        autoAlignCoralSetpoint =
            new Pose2d(
                baseCoralSetpoint.getX(),
                baseCoralSetpoint.getY(),
                baseCoralSetpoint.getRotation().rotateBy(new Rotation2d(-Math.PI / 2)));
      } else {
        autoAlignCoralSetpoint =
            new Pose2d(
                baseCoralSetpoint.getX(),
                baseCoralSetpoint.getY(),
                baseCoralSetpoint.getRotation().rotateBy(new Rotation2d(Math.PI / 2)));
      }
    }
    // #else
    // scoreSide = ScoreSide.CENTER;
    // #endstudent

    // @Author: Abhiraam Venigalla, Ananth Krishna Gomattam, Atharv Joshi, Chris Xu,
    // Anshu Adiga,
    // Adnan Dembele, Hartej Anand
    // Code will rotate the robot if we need to score in a certain region
    // Rotates the robot relative to the reef to the orientation desired

    Pose2d autoAlignAlgaeSetpoint = Reef.reefMap.get(closestReefTag).getAlgaeSetpoint();
    if (scoreSide == ScoreSide.RIGHT) {
      autoAlignAlgaeSetpoint =
          new Pose2d(
              autoAlignAlgaeSetpoint.getX(),
              autoAlignAlgaeSetpoint.getY(),
              autoAlignAlgaeSetpoint.getRotation().rotateBy(new Rotation2d(-Math.PI / 2)));
    } else if (scoreSide == ScoreSide.LEFT) {
      autoAlignAlgaeSetpoint =
          new Pose2d(
              autoAlignAlgaeSetpoint.getX(),
              autoAlignAlgaeSetpoint.getY(),
              autoAlignAlgaeSetpoint.getRotation().rotateBy(new Rotation2d(Math.PI / 2)));
    }

    double distanceToCoralSetpoint =
        RobotState.getRobotPoseReef()
            .getTranslation()
            .getDistance(autoAlignCoralSetpoint.getTranslation());
    double distanceToAlgaeSetpoint =
        RobotState.getRobotPoseReef()
            .getTranslation()
            .getDistance(autoAlignAlgaeSetpoint.getTranslation());

    boolean atCoralSetpoint =
        Math.abs(distanceToCoralSetpoint)
                <= DriveConstants.AUTO_ALIGN_CONSTANTS.linearThreshold().get().in(Meters)
            && Math.abs(
                    autoAlignCoralSetpoint
                        .getRotation()
                        .minus(getRobotPoseReef().getRotation())
                        .getRadians())
                <= DriveConstants.AUTO_ALIGN_CONSTANTS.rotationConstraints().goalTolerance().get().in(Radians);
    boolean atAlgaeSetpoint =
        Math.abs(distanceToAlgaeSetpoint)
                <= DriveConstants.AUTO_ALIGN_CONSTANTS.linearThreshold().get().in(Meters)
            && Math.abs(
                    autoAlignAlgaeSetpoint
                        .getRotation()
                        .minus(getRobotPoseReef().getRotation())
                        .getRadians())
                <= DriveConstants.AUTO_ALIGN_CONSTANTS.rotationConstraints().goalTolerance().get().in(Radians);

    ReefState algaeHeight =
        switch (closestReefTag) {
          case 9, 11, 7, 22, 20, 18 -> ReefState.ALGAE_INTAKE_TOP;
          default -> ReefState.ALGAE_INTAKE_BOTTOM;
        };

    reefAlignData =
        new ReefAlignData(
            closestReefTag,
            autoAlignCoralSetpoint,
            autoAlignAlgaeSetpoint,
            distanceToCoralSetpoint,
            distanceToAlgaeSetpoint,
            atCoralSetpoint,
            atAlgaeSetpoint,
            algaeHeight,
            cameras);

    headingData =
        new HeadingData(
            robotHeading.minus(headingOffset), latestRobotHeadingTimestamp, robotYawVelocity);


    Logger.recordOutput(NTPrefixes.ROBOT_STATE + "Has Algae", hasAlgae);

    Logger.recordOutput(NTPrefixes.POSE_DATA + "Field Pose", fieldLocalizer.getEstimatedPosition());
    Logger.recordOutput(NTPrefixes.POSE_DATA + "Odometry Pose", odometry.getPose());
    Logger.recordOutput(NTPrefixes.POSE_DATA + "Heading Offset", headingOffset);

    Logger.recordOutput(NTPrefixes.OI_DATA + "Reef Post", OIData.currentReefPost());
    Logger.recordOutput(NTPrefixes.OI_DATA + "Reef Height", OIData.currentReefHeight());

    Logger.recordOutput(NTPrefixes.REEF_DATA + "Reef Pose", reefLocalizer.getEstimatedPosition());
    Logger.recordOutput(NTPrefixes.REEF_DATA + "Closest Reef April Tag", closestReefTag);

    Logger.recordOutput(NTPrefixes.CORAL_DATA + "Coral Setpoint", autoAlignCoralSetpoint);
    Logger.recordOutput(NTPrefixes.CORAL_DATA + "Coral Setpoint Error", distanceToCoralSetpoint);
    Logger.recordOutput(NTPrefixes.CORAL_DATA + "At Coral Setpoint", atCoralSetpoint);

    Logger.recordOutput(NTPrefixes.ALGAE_DATA + "Algae Setpoint", autoAlignAlgaeSetpoint);
    Logger.recordOutput(NTPrefixes.ALGAE_DATA + "Algae Setpoint Error", distanceToAlgaeSetpoint);
    Logger.recordOutput(NTPrefixes.ALGAE_DATA + "At Algae Setpoint", atAlgaeSetpoint);
    Logger.recordOutput(NTPrefixes.ALGAE_DATA + "Algae Height", algaeHeight);
    Logger.recordOutput(NTPrefixes.REEF_DATA + "Score Side", scoreSide);
  }

  /** GompeiLib camera observer: every camera's full-field pose estimates feed the field localizer. */
  public static void addFieldLocalizerVisionMeasurements(List<VisionPoseObservation> observations) {
    // #student reef-vision-measurements Add each camera pose estimate to the field localizer, oldest first, skipping empty (zero) poses.
    observations.stream()
        .sorted(Comparator.comparingDouble(VisionPoseObservation::timestamp))
        .filter(observation -> !GeometryUtil.isZero(observation.pose()))
        .forEach(
            observation ->
                fieldLocalizer.addVisionMeasurement(
                    observation.pose(), observation.timestamp(), observation.stddevs()));
    // #else
    // #endstudent
  }

  /**
   * GompeiLib camera observer for the reef localizer. Each observation is one reef tag's corners
   * (tx/ty) and distance. Knowing the tag's place on the field, the robot's heading at that moment,
   * and where the camera sits on the robot, the robot's position can be worked out from that one
   * tag much more precisely than from a full pose solve, which is what lining up on a post needs.
   */
  public static void addReefLocalizerTxTyObservations(
      List<VisionMultiTxTyObservation> observations, GompeiVisionConfig camera) {
    // #student poot-reef-txty Turn each reef tag sighting (tx, ty, distance) into a robot position and give it to the reef localizer.
    Pose3d cameraPose = camera.robotRelativePose();
    observations.stream()
        .sorted(Comparator.comparingDouble(VisionMultiTxTyObservation::timestamp))
        .forEach(
            observation -> {
              int tagId = observation.tagId();
              if (Arrays.stream(FieldConstants.validTags).noneMatch(id -> id == tagId)) return;
              var heading = getBufferedPose(observation.timestamp());
              var tagPose = FIELD.get().getTagPose(tagId);
              if (heading.isEmpty() || tagPose.isEmpty()) return;

              double tx = Arrays.stream(observation.tx()).average().orElse(0.0);
              double ty = Arrays.stream(observation.ty()).average().orElse(0.0);
              // Distance along the floor: camera pitch plus the tag's angle above the camera.
              double distance2d =
                  observation.distance() * Math.cos(-cameraPose.getRotation().getY() - ty);
              Rotation2d camToTagRotation =
                  heading
                      .get()
                      .getRotation()
                      .plus(cameraPose.toPose2d().getRotation().plus(Rotation2d.fromRadians(-tx)));
              Translation2d fieldToCamera =
                  new Pose2d(
                          tagPose.get().toPose2d().getTranslation(),
                          camToTagRotation.plus(Rotation2d.PI))
                      .transformBy(GeometryUtil.toTransform2d(distance2d, 0.0))
                      .getTranslation();
              Pose2d robotPose =
                  new Pose2d(
                          fieldToCamera,
                          heading.get().getRotation().plus(cameraPose.toPose2d().getRotation()))
                      .transformBy(new Transform2d(cameraPose.toPose2d(), Pose2d.ZERO));
              robotPose = new Pose2d(robotPose.getTranslation(), heading.get().getRotation());

              double xyStdDev = camera.multitagXYStdev() * Math.pow(observation.distance(), 1.2);
              reefLocalizer.addVisionMeasurement(
                  robotPose,
                  observation.timestamp(),
                  VecBuilder.fill(xyStdDev, xyStdDev, Double.POSITIVE_INFINITY));
            });
    // #else
    // #endstudent
  }

  public static Pose2d getRobotPoseField() {
    return fieldLocalizer.getEstimatedPosition();
  }

  public static Pose2d getRobotPoseReef() {
    return reefLocalizer.getEstimatedPosition();
  }

  public static Pose2d getRobotPoseOdometry() {
    return odometry.getPose();
  }

  private static int getMinDistanceReefTag() {
    // #student reef-closest-tag Which reef AprilTag (face of the reef) is closest to the robot?
    int minDistanceTag = 1;
    double minDistance = Double.POSITIVE_INFINITY;
    for (int i = 0; i < 6; i++) {
      double currentDistance =
          RobotState.getRobotPoseReef()
              .getTranslation()
              .getDistance(
                  AllianceFlipUtil.apply(FieldConstants.Reef.centerFaces[i]).getTranslation());
      if (currentDistance < minDistance) {
        minDistance = currentDistance;
        minDistanceTag = i;
      }
    }

    if (AllianceFlipUtil.shouldFlip()) {
      minDistanceTag =
          switch (minDistanceTag) {
            case 0 -> 7;
            case 1 -> 6;
            case 2 -> 11;
            case 3 -> 10;
            case 4 -> 9;
            case 5 -> 8;
            default -> minDistanceTag;
          };
    } else {
      minDistanceTag =
          switch (minDistanceTag) {
            case 0 -> 18;
            case 1 -> 19;
            case 2 -> 20;
            case 3 -> 21;
            case 4 -> 22;
            case 5 -> 17;
            default -> minDistanceTag;
          };
    }
    return minDistanceTag;
    // #else
    // return Reef.reefMap.keySet().iterator().next();
    // #endstudent
  }

  public static void resetRobotPose(Pose2d pose) {
    // #student reef-reset-pose Tell every pose estimator "the robot is here now".
    headingOffset = robotHeading.minus(pose.getRotation());
    fieldLocalizer.resetPosition(robotHeading, modulePositions, pose);
    reefLocalizer.resetPosition(robotHeading, modulePositions, pose);
    odometry.resetPosition(robotHeading, modulePositions, pose);
    poseBuffer.clear();
    // #else
    // #endstudent
  }

  public static void setReefPost(ReefPose post) {
    ReefState height = OIData.currentReefHeight();
    OIData = new OperatorInputData(post, height);
  }

  public static void toggleReefPost() {
    // #student reef-toggle-post Switch the selected reef post between LEFT and RIGHT.
    ReefState height = OIData.currentReefHeight();
    if (OIData.currentReefPost().equals(ReefPose.LEFT)) {
      OIData = new OperatorInputData(ReefPose.RIGHT, height);
    } else {
      OIData = new OperatorInputData(ReefPose.LEFT, height);
    }
    // #else
    // #endstudent
  }

  public static void setReefHeight(ReefState height) {
    ReefPose post = OIData.currentReefPost();
    OIData = new OperatorInputData(post, height);
  }

  public static Optional<Pose2d> getBufferedPose(double timestamp) {
    return poseBuffer.getSample(timestamp);
  }

  public record ReefAlignData(
      int closestReefTag,
      Pose2d coralSetpoint,
      Pose2d algaeSetpoint,
      double distanceToCoralSetpoint,
      double distanceToAlgaeSetpoint,
      boolean atCoralSetpoint,
      boolean atAlgaeSetpoint,
      ReefState algaeIntakeHeight,
      Camera... cameras) {}

  public record OperatorInputData(ReefPose currentReefPost, ReefState currentReefHeight) {}

  public record HeadingData(
      Rotation2d robotHeading, long latestRobotHeadingTimestamp, double robotYawVelocity) {}


  public enum RobotMode {
    DISABLED,
    TELEOP,
    AUTO;

    public static boolean enabled(RobotMode mode) {
      return mode.equals(TELEOP) || mode.equals(AUTO);
    }

    public static boolean disabled(RobotMode mode) {
      return mode.equals(DISABLED);
    }

    public static boolean teleop(RobotMode mode) {
      return mode.equals(TELEOP);
    }

    public static boolean auto(RobotMode mode) {
      return mode.equals(AUTO);
    }

    public static boolean enabled() {
      return enabled(RobotState.getMode());
    }

    public static boolean disabled() {
      return disabled(RobotState.getMode());
    }

    public static boolean teleop() {
      return teleop(RobotState.getMode());
    }

    public static boolean auto() {
      return auto(RobotState.getMode());
    }
  }

  public enum ScoreSide {
    LEFT,
    RIGHT,
    CENTER
  }
}
