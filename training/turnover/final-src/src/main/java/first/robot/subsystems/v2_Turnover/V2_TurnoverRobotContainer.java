package first.robot.subsystems.v2_Turnover;

import static org.wpilib.units.Units.*;

import com.pathplanner.lib.auto.NamedCommands;
import com.pathplanner.lib.commands.FollowPathCommand;
import com.pathplanner.lib.commands.PathfindingCommand;
import com.pathplanner.lib.util.PathPlannerLogging;
import edu.wpi.team190.gompeilib.core.io.components.inertial.GyroIO;
import edu.wpi.team190.gompeilib.core.io.components.inertial.GyroIOPigeon2;
import edu.wpi.team190.gompeilib.core.robot.RobotContainer;
import edu.wpi.team190.gompeilib.core.robot.RobotMode;
import edu.wpi.team190.gompeilib.subsystems.drivebases.swervedrive.SwerveDrive;
import edu.wpi.team190.gompeilib.subsystems.drivebases.swervedrive.SwerveModuleIO;
import edu.wpi.team190.gompeilib.subsystems.drivebases.swervedrive.SwerveModuleIOSim;
import edu.wpi.team190.gompeilib.subsystems.drivebases.swervedrive.SwerveModuleIOTalonFX;
import edu.wpi.team190.gompeilib.subsystems.generic.flywheel.GenericFlywheelIO;
import edu.wpi.team190.gompeilib.subsystems.generic.flywheel.GenericFlywheelIOTalonFX;
import edu.wpi.team190.gompeilib.subsystems.generic.flywheel.GenericFlywheelIOTalonFXSim;
import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRollerIO;
import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRollerIOSim;
import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRollerIOTalonFX;
import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRollerIOTalonFXSim;
import edu.wpi.team190.gompeilib.subsystems.vision.Vision;
import edu.wpi.team190.gompeilib.subsystems.vision.camera.CameraStaticLimelight;
import edu.wpi.team190.gompeilib.subsystems.vision.io.CameraIOLimelight;
import first.robot.Constants;
import first.robot.FieldConstants;
import first.robot.RobotConfig;
import first.robot.commands.shared.AdjustPathCommand.PathAdjustmentMode;
import first.robot.commands.shared.DriveCommands;
import first.robot.commands.shared.SharedCompositeCommands;
import first.robot.commands.v2_Turnover.V2_TurnoverCompositeCommands;
import first.robot.commands.v2_Turnover.autonomous.V2_TurnoverAutoDepot;
import first.robot.commands.v2_Turnover.autonomous.V2_TurnoverAutoFollowDepot;
import first.robot.commands.v2_Turnover.autonomous.V2_TurnoverAutoFollowDepotBC;
import first.robot.commands.v2_Turnover.autonomous.V2_TurnoverAutoFollowFeedFullLeft;
import first.robot.commands.v2_Turnover.autonomous.V2_TurnoverAutoFollowFeedFullRight;
import first.robot.commands.v2_Turnover.autonomous.V2_TurnoverAutoFollowFeedMiddleLeft;
import first.robot.commands.v2_Turnover.autonomous.V2_TurnoverAutoFollowFeedMiddleRight;
import first.robot.commands.v2_Turnover.autonomous.V2_TurnoverAutoLeftHalf;
import first.robot.commands.v2_Turnover.autonomous.V2_TurnoverAutoLeftOP;
import first.robot.commands.v2_Turnover.autonomous.V2_TurnoverAutoLeftOPBucks;
import first.robot.commands.v2_Turnover.autonomous.V2_TurnoverAutoRightHalf;
import first.robot.commands.v2_Turnover.autonomous.V2_TurnoverAutoRightOP;
import first.robot.commands.v2_Turnover.autonomous.V2_TurnoverAutoRightOPBucks;
import first.robot.subsystems.shared.fourbarlinkage.FourBarLinkageIO;
import first.robot.subsystems.shared.fourbarlinkage.FourBarLinkageIOSim;
import first.robot.subsystems.shared.fourbarlinkage.FourBarLinkageIOTalonFX;
import first.robot.subsystems.shared.hood.HoodIO;
import first.robot.subsystems.shared.hood.HoodIOTalonFX;
import first.robot.subsystems.shared.hood.HoodIOTalonFXSim;
import first.robot.subsystems.shared.intake.Intake;
import first.robot.subsystems.shared.intake.IntakeConstants;
import first.robot.subsystems.shared.intake.IntakeConstants.IntakeState;
import first.robot.subsystems.shared.turret.TurretIO;
import first.robot.subsystems.shared.turret.TurretIOSim;
import first.robot.subsystems.shared.turret.TurretIOTalonFX;
import first.robot.subsystems.v2_Turnover.clopper.V2_TurnoverClopper;
import first.robot.subsystems.v2_Turnover.clopper.V2_TurnoverClopperConstants;
import first.robot.subsystems.v2_Turnover.leds.V2_TurnoverCANdle;
import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShooter;
import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShooterConstants;
import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverSimFuelCount;
// import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverSimFuelCount;
import first.robot.util.AllianceFlipUtil;
import first.robot.util.CV2_input.XKeysInput;
import first.robot.util.CV2_input.XboxElite2Input;
import first.robot.util.FuelSimulator;
import first.robot.util.LTNUpdater;
import first.robot.util.command.ContinuousConditionalCommand;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.BooleanSupplier;
import java.util.function.Supplier;
import java.util.stream.Collectors;
import org.littletonrobotics.junction.Logger;
import org.littletonrobotics.junction.networktables.LoggedNetworkBoolean;
import org.littletonrobotics.junction.networktables.LoggedNetworkChooser;
import org.wpilib.command2.Command;
import org.wpilib.command2.CommandScheduler;
import org.wpilib.command2.Commands;
import org.wpilib.command2.Subsystem;
import org.wpilib.command2.button.RobotModeTriggers;
import org.wpilib.command2.button.Trigger;
import org.wpilib.framework.RobotBase;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.geometry.Transform2d;
import org.wpilib.math.kinematics.ChassisVelocities;
import org.wpilib.math.util.Units;

public class V2_TurnoverRobotContainer implements RobotContainer {
  private GyroIO gyroIO;
  private SwerveDrive drive;
  private V2_TurnoverClopper clopper;
  private Vision vision;
  private V2_TurnoverShooter shooter;
  private Intake intake;
  private FuelSimulator fuelSimulator;
  private V2_TurnoverSimFuelCount simFuelCount;

  private boolean staticShooter = false;

  private final LoggedNetworkChooser<Command> autoChooser;

  private final XboxElite2Input driver = new XboxElite2Input(0);
  private final XKeysInput xkeys = new XKeysInput(1);

  private final Map<LoggedNetworkBoolean, PathAdjustmentMode> pathAdjustmentModeMap;

  /** The real robot's gyro, a Pigeon 2. (null means: use a stand-in that does nothing.) */
  public static GyroIO realGyro() {
    // #student real-drive Build the Pigeon 2 gyro IO. It tells RobotState when the heading was read.
    return new GyroIOPigeon2(
        V2_TurnoverConstants.DRIVE_CONSTANTS, V2_TurnoverRobotState::setHeadingUpdateTimestamp);
    // #else
    // return null;
    // #endstudent
  }

  /**
   * The real robot's drivetrain, reading {@code gyro}. (null means: use a stand-in that does
   * nothing.)
   */
  public static SwerveDrive realDrive(GyroIO gyro) {
    // #student real-drive Build the SwerveDrive with the gyro and a SwerveModuleIOTalonFX for each corner.
    return new SwerveDrive(
        V2_TurnoverConstants.DRIVE_CONSTANTS,
        gyro,
        new SwerveModuleIOTalonFX(
            V2_TurnoverConstants.DRIVE_CONSTANTS,
            V2_TurnoverConstants.DRIVE_CONSTANTS.driveConfig.frontLeft()),
        new SwerveModuleIOTalonFX(
            V2_TurnoverConstants.DRIVE_CONSTANTS,
            V2_TurnoverConstants.DRIVE_CONSTANTS.driveConfig.frontRight()),
        new SwerveModuleIOTalonFX(
            V2_TurnoverConstants.DRIVE_CONSTANTS,
            V2_TurnoverConstants.DRIVE_CONSTANTS.driveConfig.backLeft()),
        new SwerveModuleIOTalonFX(
            V2_TurnoverConstants.DRIVE_CONSTANTS,
            V2_TurnoverConstants.DRIVE_CONSTANTS.driveConfig.backRight()),
        V2_TurnoverRobotState::getGlobalPose,
        V2_TurnoverRobotState::resetPose);
    // #else
    // return null;
    // #endstudent
  }

  /** The simulated drivetrain. (null means: use a stand-in that does nothing.) */
  public static SwerveDrive simDrive() {
    // #student sim-drive Build the SwerveDrive for simulation: no gyro, and a SwerveModuleIOSim for each corner.
    return new SwerveDrive(
        V2_TurnoverConstants.DRIVE_CONSTANTS,
        new GyroIO() {},
        new SwerveModuleIOSim(
            V2_TurnoverConstants.DRIVE_CONSTANTS,
            V2_TurnoverConstants.DRIVE_CONSTANTS.driveConfig.frontLeft()),
        new SwerveModuleIOSim(
            V2_TurnoverConstants.DRIVE_CONSTANTS,
            V2_TurnoverConstants.DRIVE_CONSTANTS.driveConfig.frontRight()),
        new SwerveModuleIOSim(
            V2_TurnoverConstants.DRIVE_CONSTANTS,
            V2_TurnoverConstants.DRIVE_CONSTANTS.driveConfig.backLeft()),
        new SwerveModuleIOSim(
            V2_TurnoverConstants.DRIVE_CONSTANTS,
            V2_TurnoverConstants.DRIVE_CONSTANTS.driveConfig.backRight()),
        V2_TurnoverRobotState::getGlobalPose,
        V2_TurnoverRobotState::resetPose);
    // #else
    // return null;
    // #endstudent
  }

  /**
   * The real robot's intake; {@code fastIntake} is the fast-intake button. (null means: use a
   * stand-in that does nothing.)
   */
  public static Intake realIntake(BooleanSupplier fastIntake) {
    // #student intake-wiring Build the Intake for the real robot (TalonFX IOs): roller IO, linkage IO, the fast-intake button (driver left bumper), and the LED state setters.
    return new Intake(
        new GenericRollerIOTalonFX(IntakeConstants.INTAKE_ROLLER_CONSTANTS),
        new FourBarLinkageIOTalonFX(IntakeConstants.LINKAGE_CONSTANTS),
        fastIntake,
        new Intake.IntakeStateSetter(
            V2_TurnoverRobotState.getLedStates()::setIntakeIn,
            V2_TurnoverRobotState.getLedStates()::setIntakeCollecting,
            s -> {},
            V2_TurnoverRobotState.getLedStates()::setIntakeSlowRolling));
    // #else
    // return null;
    // #endstudent
  }

  /**
   * The simulated intake; {@code fastIntake} is the fast-intake button. (null means: use a stand-in
   * that does nothing.)
   */
  public static Intake simIntake(BooleanSupplier fastIntake) {
    // #student intake-wiring Build the Intake for simulation (Sim IOs): roller IO, linkage IO, the fast-intake button (driver left bumper), and the LED state setters.
    return new Intake(
        new GenericRollerIOSim(IntakeConstants.INTAKE_ROLLER_CONSTANTS),
        new FourBarLinkageIOSim(IntakeConstants.LINKAGE_CONSTANTS),
        fastIntake,
        new Intake.IntakeStateSetter(
            V2_TurnoverRobotState.getLedStates()::setIntakeIn,
            V2_TurnoverRobotState.getLedStates()::setIntakeCollecting,
            s -> {},
            V2_TurnoverRobotState.getLedStates()::setIntakeSlowRolling));
    // #else
    // return null;
    // #endstudent
  }

  public V2_TurnoverRobotContainer() {

    if (Constants.getMode() != RobotMode.REPLAY) {
      switch (RobotConfig.ROBOT) {
        case V2_TURNOVER:
          gyroIO = realGyro();
          drive = realDrive(gyroIO);
          intake = realIntake(driver.leftBumper());
          // #student clopper-wiring Build the clopper for the real robot (TalonFX IOs): roller floor, tunnel top, tunnel bottom, side rollers.
          clopper =
              new V2_TurnoverClopper(
                  new GenericRollerIOTalonFX(V2_TurnoverClopperConstants.ROLLER_FLOOR_CONSTANTS),
                  new GenericRollerIOTalonFX(V2_TurnoverClopperConstants.BALL_TUNNEL_TOP_CONSTANTS),
                  new GenericRollerIOTalonFX(
                      V2_TurnoverClopperConstants.BALL_TUNNEL_BOTTOM_CONSTANTS),
                  new GenericRollerIOTalonFX(
                      V2_TurnoverClopperConstants.BALLS_TO_THE_WALL_CONSTANTS));
          // #else
          // #endstudent
          // #student shooter-wiring Build the shooter for the real robot (TalonFX IOs): turret, hood, flywheel IOs, the robot speed, and whether the turret is locked.
          shooter =
              new V2_TurnoverShooter(
                  new TurretIOTalonFX(V2_TurnoverShooterConstants.TURRET_CONSTANTS),
                  new HoodIOTalonFX(V2_TurnoverShooterConstants.HOOD_CONSTANTS),
                  new GenericFlywheelIOTalonFX(V2_TurnoverShooterConstants.SHOOT_CONSTANTS),
                  drive::getMeasuredChassisVelocities,
                  () -> staticShooter);
          // #else
          // #endstudent
          // #student vision-wiring Build Vision with the three Limelights (intake, left, right); each sends pose measurements to RobotState.
          vision =
              new Vision(
                  () -> FieldConstants.tagLayoutType.getLayout(),
                  new CameraStaticLimelight(
                      new CameraIOLimelight(V2_TurnoverConstants.LIMELIGHT_INTAKE_CONFIG),
                      V2_TurnoverConstants.LIMELIGHT_INTAKE_CONFIG,
                      V2_TurnoverRobotState::getHeading,
                      drive::getMeasuredChassisVelocities,
                      V2_TurnoverRobotState::getHeadingUpdateTimestamp,
                      List.of(V2_TurnoverRobotState::addLocalizerVisionMeasurement),
                      List.of()),
                  new CameraStaticLimelight(
                      new CameraIOLimelight(V2_TurnoverConstants.LIMELIGHT_LEFT_CONFIG),
                      V2_TurnoverConstants.LIMELIGHT_LEFT_CONFIG,
                      V2_TurnoverRobotState::getHeading,
                      drive::getMeasuredChassisVelocities,
                      V2_TurnoverRobotState::getHeadingUpdateTimestamp,
                      List.of(V2_TurnoverRobotState::addLocalizerVisionMeasurement),
                      List.of()),
                  new CameraStaticLimelight(
                      new CameraIOLimelight(V2_TurnoverConstants.LIMELIGHT_RIGHT_CONFIG),
                      V2_TurnoverConstants.LIMELIGHT_RIGHT_CONFIG,
                      V2_TurnoverRobotState::getHeading,
                      drive::getMeasuredChassisVelocities,
                      V2_TurnoverRobotState::getHeadingUpdateTimestamp,
                      List.of(V2_TurnoverRobotState::addLocalizerVisionMeasurement),
                      List.of()));
          // #else
          // #endstudent
          new V2_TurnoverCANdle();
          break;
        case V2_TURNOVER_SIM:
          drive = simDrive();
          intake = simIntake(driver.leftBumper());
          // #student clopper-wiring Build the clopper for simulation (Sim IOs): roller floor, tunnel top, tunnel bottom, side rollers.
          clopper =
              new V2_TurnoverClopper(
                  new GenericRollerIOTalonFXSim(V2_TurnoverClopperConstants.ROLLER_FLOOR_CONSTANTS),
                  new GenericRollerIOTalonFXSim(
                      V2_TurnoverClopperConstants.BALL_TUNNEL_TOP_CONSTANTS),
                  new GenericRollerIOTalonFX(
                      V2_TurnoverClopperConstants.BALL_TUNNEL_BOTTOM_CONSTANTS),
                  new GenericRollerIOTalonFXSim(
                      V2_TurnoverClopperConstants.BALLS_TO_THE_WALL_CONSTANTS));
          // #else
          // #endstudent

          // #student shooter-wiring Build the shooter for simulation (Sim IOs): turret, hood, flywheel IOs, the robot speed, and whether the turret is locked.
          shooter =
              new V2_TurnoverShooter(
                  new TurretIOSim(V2_TurnoverShooterConstants.TURRET_CONSTANTS),
                  new HoodIOTalonFXSim(V2_TurnoverShooterConstants.HOOD_CONSTANTS),
                  new GenericFlywheelIOTalonFXSim(V2_TurnoverShooterConstants.SHOOT_CONSTANTS),
                  drive::getMeasuredChassisVelocities,
                  () -> staticShooter);
          // #else
          // #endstudent
          vision = new Vision(() -> FieldConstants.tagLayoutType.getLayout());
          break;
        default:
      }
    }
    if (gyroIO == null) {
      gyroIO = new GyroIO() {};
    }
    if (drive == null) {
      drive =
          new SwerveDrive(
              V2_TurnoverConstants.DRIVE_CONSTANTS,
              gyroIO,
              new SwerveModuleIO() {},
              new SwerveModuleIO() {},
              new SwerveModuleIO() {},
              new SwerveModuleIO() {},
              V2_TurnoverRobotState::getGlobalPose,
              V2_TurnoverRobotState::resetPose);
    }
    if (intake == null) {
      intake =
          new Intake(
              new GenericRollerIO() {},
              new FourBarLinkageIO() {},
              () -> false,
              new Intake.IntakeStateSetter());
    }
    if (clopper == null) {
      clopper =
          new V2_TurnoverClopper(
              new GenericRollerIO() {},
              new GenericRollerIO() {},
              new GenericRollerIO() {},
              new GenericRollerIO() {});
    }
    if (vision == null) {
      vision = new Vision(() -> FieldConstants.tagLayoutType.getLayout());
    }
    if (shooter == null) {
      shooter =
          new V2_TurnoverShooter(
              new TurretIO() {},
              new HoodIO() {},
              new GenericFlywheelIO() {},
              drive::getMeasuredChassisVelocities,
              () -> false);
    }

    pathAdjustmentModeMap =
        new HashMap<>() {
          {
            put(
                new LoggedNetworkBoolean("PathAdjustmentMode/Left Bump", false),
                PathAdjustmentMode.LEFT_BUMP);
            put(
                new LoggedNetworkBoolean("PathAdjustmentMode/Right Bump", false),
                PathAdjustmentMode.RIGHT_BUMP);
            put(
                new LoggedNetworkBoolean("PathAdjustmentMode/Left Trench", false),
                PathAdjustmentMode.LEFT_TRENCH);
            put(
                new LoggedNetworkBoolean("PathAdjustmentMode/Right Trench", false),
                PathAdjustmentMode.RIGHT_TRENCH);
          }
        };

    // Update the pose as soon as the subsystems have read their sensors. The scheduler runs
    // subsystems
    // in the order they're registered, then buttons and commands, so commands always get this
    // loop's pose.
    CommandScheduler.getInstance()
        .registerSubsystem(
            new Subsystem() {
              @Override
              public void periodic() {
                updateRobotState();
              }
            });

    autoChooser = new LoggedNetworkChooser<>("Autonomous Modes");
    configureButtonBindings();
    configureAutos();
    configureFuelSim();
    if (Constants.TUNING_MODE) LTNUpdater.registerV2(drive, intake, shooter);
  }

  private void configureFuelSim() {

    fuelSimulator = new FuelSimulator("FuelSim");
    if (RobotBase.isSimulation()) {
      simFuelCount = new V2_TurnoverSimFuelCount(8);

      fuelSimulator.registerRobot(
          V2_TurnoverConstants.DRIVE_CONSTANTS.driveConfig.bumperWidth(),
          V2_TurnoverConstants.DRIVE_CONSTANTS.driveConfig.bumperLength(),
          Units.inchesToMeters(6.0),
          V2_TurnoverRobotState::getGlobalPose,
          () ->
              new ChassisVelocities(
                  drive.getFieldRelativeVelocity().getX(),
                  drive.getFieldRelativeVelocity().getY(),
                  drive.getMeasuredChassisVelocities().omega));

      fuelSimulator.registerIntake(
          IntakeConstants.LINKAGE_OFFSET.getX() - Units.inchesToMeters(4),
          IntakeConstants.LINKAGE_OFFSET.getX(),
          -V2_TurnoverConstants.DRIVE_CONSTANTS.driveConfig.bumperWidth() / 2,
          V2_TurnoverConstants.DRIVE_CONSTANTS.driveConfig.bumperWidth() / 2,
          () ->
              intake.getIntakeState().equals(IntakeState.INTAKE)
                  && intake.atGoal()
                  && simFuelCount.getFuelStored() < V2_TurnoverSimFuelCount.getCapacity(),
          () ->
              simFuelCount.setFuelStored(
                  Math.min(
                      simFuelCount.getFuelStored() + 1, V2_TurnoverSimFuelCount.getCapacity())));

      fuelSimulator.registerShooter(
          () -> simFuelCount.getFuelStored() > 0 && !V2_TurnoverRobotState.isProhibitShot(),
          () -> simFuelCount.setFuelStored(simFuelCount.getFuelStored() - 1),
          shooter.getHoodAngle()::getMeasure,
          shooter.getTurretRotation()::getMeasure,
          shooter::getFlywheelVelocity,
          V2_TurnoverConstants.ROBOT_TO_SHOOTER_TRANSFORM.getMeasureZ());

      fuelSimulator.setSubticks(1);
      fuelSimulator.start();
      fuelSimulator.spawnStartingFuel();
      fuelSimulator.enableAirResistance();

      fuelSimulator.start();
      RobotModeTriggers.autonomous()
          .onTrue(
              Commands.runOnce(
                  () -> {
                    fuelSimulator.clearFuel();
                    fuelSimulator.spawnStartingFuel();
                    simFuelCount.setFuelStored(8);
                  }));
    } else {
      fuelSimulator.stop();
    }
  }

  public Supplier<PathAdjustmentMode[]> getAdjustmentModeSupplier() {
    return () ->
        pathAdjustmentModeMap.entrySet().stream()
            .filter(entry -> entry.getKey().get())
            .map(Map.Entry::getValue)
            .collect(
                Collectors.collectingAndThen(
                    Collectors.<PathAdjustmentMode>toList(),
                    (List<PathAdjustmentMode> list) -> {
                      if (list.isEmpty()) {
                        list.add(PathAdjustmentMode.USE_ANY_AVAILABLE);
                      }
                      return list;
                    }))
            .toArray(PathAdjustmentMode[]::new);
  }

  private void configureAutos() {
    // Named commands that are used during the paths
    // #student autos-named-score Named commands for paths: SCORE_OR_FEED, SCORE_NO_ROLLER (score with intake rollers at 0 V), STOP_OVERRIDE_ROLLER.
    NamedCommands.registerCommand(
        "SCORE_OR_FEED",
        V2_TurnoverCompositeCommands.scoreOrFeedCommand(shooter, clopper, () -> false));

    NamedCommands.registerCommand(
        "SCORE_NO_ROLLER",
        V2_TurnoverCompositeCommands.scoreOrFeedCommand(shooter, clopper, () -> false)
            .alongWith(intake.setOverrideRollerVoltage(0)));

    NamedCommands.registerCommand("STOP_OVERRIDE_ROLLER", intake.stopRollerOverride());
    // #else
    // #endstudent

    // #student autos-named-agitate Named commands that score while slowly squeezing the intake in to push fuel, then deploy again.
    NamedCommands.registerCommand(
        "SCORE_AGITATE_OP_1",
        shooter
            .setGoal(V2_TurnoverShooterConstants.ShooterGoal.SCORE)
            .alongWith(
                clopper.intake(),
                Commands.sequence(
                    Commands.waitSeconds(0.25),
                    intake
                        .setLinkageVoltage(-IntakeConstants.LINKAGE_SLOW_VOLTAGE / 2)
                        .alongWith(intake.stopRollerOverride()),
                    Commands.waitSeconds(5),
                    intake.deploy())));

    NamedCommands.registerCommand(
        "SCORE_AGITATE_OP_2",
        V2_TurnoverCompositeCommands.scoreOrFeedCommand(shooter, clopper, () -> false)
            .alongWith(
                Commands.sequence(
                    intake.stopRollerOverride(),
                    Commands.waitSeconds(.25),
                    intake
                        .setLinkageVoltage(-IntakeConstants.LINKAGE_SLOW_VOLTAGE)
                        .alongWith(intake.stopRollerOverride()),
                    Commands.waitSeconds(1.5),
                    intake.deploy())));
    // #else
    // #endstudent

    // #student autos-named-intake Named commands: HOLD, HOLD_WHILE_INTAKE, DEPLOY (with rollers running), STOP_ROLLER.
    NamedCommands.registerCommand("HOLD", V2_TurnoverCompositeCommands.hold(clopper, shooter));

    NamedCommands.registerCommand(
        "HOLD_WHILE_INTAKE",
        V2_TurnoverCompositeCommands.hold(clopper, shooter)
            .alongWith(intake.setOverrideRollerVoltage(IntakeConstants.INTAKE_VOLTAGE))
            .withName("HOLD_WHILE_INTAKE"));

    NamedCommands.registerCommand(
        "DEPLOY",
        intake.deploy().alongWith(intake.setOverrideRollerVoltage(IntakeConstants.INTAKE_VOLTAGE)));

    NamedCommands.registerCommand("STOP_ROLLER", intake.setOverrideRollerVoltage(0));
    // #else
    // #endstudent

    CommandScheduler.getInstance()
        .schedule(
            FollowPathCommand.warmupCommand(),
            PathfindingCommand.warmupCommand(),
            intake.deploy().ignoringDisable(true));

    if (Constants.TUNING_MODE) {

      // autoChooser.add("Turret Test", V2_TurretTestAuto.getAutoRoutine(drive,
      // shooter));
      autoChooser.add(
          "Drive Feedforward Characterization", DriveCommands.feedforwardCharacterization(drive));
      autoChooser.add(
          "Wheel Radius Characterization",
          DriveCommands.wheelRadiusCharacterization(drive, V2_TurnoverConstants.DRIVE_CONSTANTS));
      autoChooser.add("Intake Linkage SysID", intake.linkageSysId());
      autoChooser.add(
          "Intake Agitate",
          intake
              .deploy()
              .andThen(
                  intake.waitUntilIntakeAtGoal(), intake.stow(), intake.waitUntilIntakeAtGoal())
              .repeatedly());
      autoChooser.add("Shooter Hood SysID", shooter.hoodSysId());
      autoChooser.add(
          "Shooter Hood Agitate",
          Commands.sequence(
                  shooter.setHoodAngle(V2_TurnoverShooterConstants.HOOD_CONSTANTS.minAngle),
                  shooter.waitUntilHoodAtGoal(),
                  shooter.setHoodAngle(V2_TurnoverShooterConstants.HOOD_CONSTANTS.maxAngle),
                  shooter.waitUntilHoodAtGoal())
              .repeatedly());

      autoChooser.add("Shooter Flywheel SysID", shooter.flywheelSysId());
      autoChooser.add(
          "Shooter Flywheel Agitate",
          shooter
              .setFlywheelVelocity(RadiansPerSecond.of(500))
              .andThen(
                  shooter.waitUntilFlywheelAtGoal(),
                  Commands.waitSeconds(5),
                  shooter.setFlywheelVelocity(RadiansPerSecond.of(0)),
                  shooter.waitUntilFlywheelAtGoal(),
                  Commands.waitSeconds(5))
              .repeatedly());
      autoChooser.add("Shooter Turret SysID", shooter.turretSysId());

      autoChooser.add(
          "Shooter Turret Agitate",
          shooter
              .setTurretGoal(V2_TurnoverShooterConstants.TURRET_CONSTANTS.maxAngle)
              .andThen(
                  shooter.waitUntilTurretAtGoal(),
                  shooter.setTurretGoal(V2_TurnoverShooterConstants.TURRET_CONSTANTS.minAngle),
                  shooter.waitUntilTurretAtGoal())
              .repeatedly());
    }

    // #student autos-chooser Add every match auto to the chooser (name -> routine). Most also take the path-adjustment supplier.
    autoChooser.add(
        "Left OP",
        V2_TurnoverAutoLeftOP.getAutoRoutine(
            drive, intake, clopper, shooter, getAdjustmentModeSupplier()));
    autoChooser.add(
        "Right OP",
        V2_TurnoverAutoRightOP.getAutoRoutine(
            drive, intake, clopper, shooter, getAdjustmentModeSupplier()));
    autoChooser.add(
        "Right OP Bucks",
        V2_TurnoverAutoRightOPBucks.getAutoRoutine(
            drive, intake, clopper, shooter, getAdjustmentModeSupplier()));
    autoChooser.add(
        "Left OP Bucks",
        V2_TurnoverAutoLeftOPBucks.getAutoRoutine(
            drive, intake, clopper, shooter, getAdjustmentModeSupplier()));
    autoChooser.add(
        "Left Half",
        V2_TurnoverAutoLeftHalf.getAutoRoutine(
            drive, intake, clopper, shooter, getAdjustmentModeSupplier()));
    autoChooser.add(
        "Right Half",
        V2_TurnoverAutoRightHalf.getAutoRoutine(
            drive, intake, clopper, shooter, getAdjustmentModeSupplier()));
    autoChooser.add("Depot", V2_TurnoverAutoDepot.getAutoRoutine(drive, intake, clopper, shooter));
    autoChooser.add(
        "Feed Full Right",
        V2_TurnoverAutoFollowFeedFullRight.getAutoRoutine(
            drive, intake, clopper, shooter, getAdjustmentModeSupplier()));
    autoChooser.add(
        "Feed Full Left",
        V2_TurnoverAutoFollowFeedFullLeft.getAutoRoutine(
            drive, intake, clopper, shooter, getAdjustmentModeSupplier()));
    autoChooser.add(
        "Feed Middle Right",
        V2_TurnoverAutoFollowFeedMiddleRight.getAutoRoutine(
            drive, intake, clopper, shooter, getAdjustmentModeSupplier()));
    autoChooser.add(
        "Feed Middle Left",
        V2_TurnoverAutoFollowFeedMiddleLeft.getAutoRoutine(
            drive, intake, clopper, shooter, getAdjustmentModeSupplier()));
    autoChooser.add(
        "Follow Depot",
        V2_TurnoverAutoFollowDepot.getAutoRoutine(
            drive, intake, clopper, shooter, getAdjustmentModeSupplier()));
    autoChooser.add(
        "Follow Depot BC",
        V2_TurnoverAutoFollowDepotBC.getAutoRoutine(
            drive, intake, clopper, shooter, getAdjustmentModeSupplier()));
    // #else
    // #endstudent

    PathPlannerLogging.setLogActivePathCallback(
        l -> Logger.recordOutput("Auto/PathPlanner/Path", l.toArray(Pose2d[]::new)));
    PathPlannerLogging.setLogTargetPoseCallback(
        p -> Logger.recordOutput("Auto/PathPlanner/Target", p));
  }

  /**
   * How far (radians) the robot must turn so the turret, at its current angle, points at the target
   * (the hub in the alliance zone, else the feed point). (Training copy: in the 2026 code this is a
   * lambda inside the default drive command.)
   */
  private double hubAimErrorRadians() {
    // #student drive-aim-error From the lookahead pose: the field angle from the turret to the target, minus where the turret points (turret angle + its mounting rotation).
    Pose2d robotPose = V2_TurnoverRobotState.getShootLookaheadPose();
    return (V2_TurnoverRobotState.isInAllianceZone()
            ? AllianceFlipUtil.apply(FieldConstants.Hub.topCenterPoint.toTranslation2d())
            : V2_TurnoverRobotState.getFeedTranslation())
        .minus(
            robotPose
                .transformBy(
                    new Transform2d(
                        V2_TurnoverShooterConstants.TURRET_CONSTANTS.robotToTurretTransform.getX(),
                        V2_TurnoverShooterConstants.TURRET_CONSTANTS.robotToTurretTransform.getY(),
                        Rotation2d.ZERO))
                .getTranslation())
        .getAngle()
        .orElse(Rotation2d.ZERO)
        .minus(
            shooter
                .getTurretRotation()
                .plus(
                    V2_TurnoverShooterConstants.TURRET_CONSTANTS
                        .robotToTurretTransform
                        .getRotation()
                        .toRotation2d()))
        .getRadians();
    // #else
    // return 0.0;
    // #endstudent
  }

  private void configureButtonBindings() {
    Trigger invertScoreLocation = driver.dpadRight();
    // #student bindings-driver-basics D-pad down resets the heading; D-pad up locks the wheels in an X.
    driver
        .dpadDown()
        .onTrue(
            SharedCompositeCommands.resetHeading(
                drive,
                V2_TurnoverRobotState::resetPose,
                () -> V2_TurnoverRobotState.getGlobalPose().getTranslation()));

    driver.dpadUp().onTrue(drive.runOnce(() -> drive.stopWithX()).withName("driver-povUp"));
    // #else
    // #endstudent

    xkeys.g8().whileTrue(drive.run(() -> drive.stopWithX()).withName("xkeys-g8"));

    // #student default-command Default drive: rotation-locked joystick drive that keeps the shooter pointed at the target, switching to cardinal-direction driving while the turret is static.
    drive.setDefaultCommand(
        new ContinuousConditionalCommand(
                DriveCommands.joystickDriveRotationLock(
                    drive,
                    V2_TurnoverConstants.DRIVE_CONSTANTS,
                    () -> -driver.getLeftY(),
                    () -> -driver.getLeftX(),
                    () -> -driver.getRightX(),
                    V2_TurnoverRobotState::getHeading,
                    driver.rightBumper().negate(),
                    this::hubAimErrorRadians,
                    () -> V2_TurnoverRobotState.getTurretVelocity().in(RadiansPerSecond),
                    driver.leftTrigger(),
                    driver.rightTrigger(),
                    DriveCommands::getSlowFactor),
                DriveCommands.joystickDriveWithCardinalDirection(
                    drive,
                    V2_TurnoverConstants.DRIVE_CONSTANTS,
                    () -> -driver.getLeftY(),
                    () -> -driver.getLeftX(),
                    () -> -driver.getRightX(),
                    V2_TurnoverRobotState::getHeading,
                    driver.leftTrigger(),
                    driver.rightTrigger()),
                () -> staticShooter)
            .withName("joystick-drive"));
    // #else
    // #endstudent

    // #student bindings-cardinal Driver left trigger: snap the "last cardinal direction" to the nearest multiple of 90° of the current heading.
    driver
        .leftTrigger()
        .onTrue(
            Commands.runOnce(
                    () ->
                        DriveCommands.setLastCardinalDirection(
                            Math.round(
                                    V2_TurnoverRobotState.getHeading().getRadians()
                                        / (Math.PI / 2.0))
                                * (Math.PI / 2.0)))
                .withName("cardinal-direction-set"));
    // #else
    // #endstudent

    // #student bindings-operator-shooter-tuning Operator nudges: slow factor, flywheel threshold, flywheel speed, hood angle.
    xkeys.b9().onTrue(DriveCommands.decrementSlowFactor().withName("xkeys-b10-true"));
    // #else
    // #endstudent

    // #student bindings-driver-basics D-pad down resets the heading; left bumper collects.
    driver
        .dpadDown()
        .onTrue(
            SharedCompositeCommands.resetHeading(
                    drive,
                    V2_TurnoverRobotState::resetPose,
                    () -> V2_TurnoverRobotState.getGlobalPose().getTranslation())
                .withName("driver-povDown-true"));

    driver.leftBumper().onTrue(intake.collect().withName("driver-leftBumper-true"));
    // #else
    // #endstudent

    // #student bindings-driver-shoot Hold the right bumper to score or feed; let go to hold.
    driver
        .rightBumper()
        .whileTrue(
            V2_TurnoverCompositeCommands.scoreOrFeedCommand(shooter, clopper, invertScoreLocation)
                .withName("driver-rightBumper-while"))
        .onFalse(
            V2_TurnoverCompositeCommands.hold(clopper, shooter)
                .withName("driver-rightBumper-false"));
    // #else
    // #endstudent
    // #student bindings-operator-shoot Operator shooting: B8 like the driver bumper; H1-H3 force SCORE and feed.
    xkeys
        .b8()
        .whileTrue(
            V2_TurnoverCompositeCommands.scoreOrFeedCommand(shooter, clopper, invertScoreLocation)
                .withName("xkeys-b8-while"))
        .onFalse(V2_TurnoverCompositeCommands.hold(clopper, shooter).withName("xkeys-b8-false"));
    // #else
    // #endstudent

    // #student bindings-operator-intake-manual Operator manual intake controls: rollers, roller speed, slow linkage, agitate, re-zero, hold-and-intake.
    xkeys
        .b10()
        .onTrue(
            V2_TurnoverCompositeCommands.holdAndIntake(clopper, shooter, intake)
                .withName("xkeys-b10-true"));
    // #else
    // #endstudent

    // #student bindings-fixed-shots Paddles and B: hold for a fixed shot (left/right trench, left/right corner, tower); release to hold.
    driver
        .topLeftPaddle()
        .whileTrue(
            V2_TurnoverCompositeCommands.fixedShotCommand(
                    shooter, clopper, V2_TurnoverRobotState.FixedShots.LEFT_TRENCH)
                .withName("driver-topLeftPaddle-while"))
        .onFalse(
            V2_TurnoverCompositeCommands.hold(clopper, shooter)
                .withName("driver-topLeftPaddle-false"));

    driver
        .topRightPaddle()
        .whileTrue(
            V2_TurnoverCompositeCommands.fixedShotCommand(
                    shooter, clopper, V2_TurnoverRobotState.FixedShots.RIGHT_TRENCH)
                .withName("driver-topRightPaddle-while"))
        .onFalse(
            V2_TurnoverCompositeCommands.hold(clopper, shooter)
                .withName("driver-topRightPaddle-false"));

    driver
        .bottomLeftPaddle()
        .whileTrue(
            V2_TurnoverCompositeCommands.fixedShotCommand(
                    shooter, clopper, V2_TurnoverRobotState.FixedShots.LEFT_CORNER)
                .withName("driver-topLeftPaddle-while"))
        .onFalse(
            V2_TurnoverCompositeCommands.hold(clopper, shooter)
                .withName("driver-topLeftPaddle-false"));

    driver
        .bottomRightPaddle()
        .whileTrue(
            V2_TurnoverCompositeCommands.fixedShotCommand(
                    shooter, clopper, V2_TurnoverRobotState.FixedShots.RIGHT_CORNER)
                .withName("driver-topRightPaddle-while"))
        .onFalse(
            V2_TurnoverCompositeCommands.hold(clopper, shooter)
                .withName("driver-topRightPaddle-false"));
    // #else
    // #endstudent

    // #student bindings-driver-intake A spits (rollers reversed while held); X and Y move the linkage in slowly while held.
    driver
        .faceDown()
        .whileTrue(
            intake
                .setOverrideRollerVoltage(-IntakeConstants.INTAKE_VOLTAGE)
                .withName("driver-a-while"))
        .onFalse(intake.stopRollerOverride().withName("driver-a-false"));
    // #else
    // #endstudent

    // #student bindings-fixed-shots Paddles and B: hold for a fixed shot (left/right trench, left/right corner, tower); release to hold.
    driver
        .faceRight()
        .whileTrue(
            V2_TurnoverCompositeCommands.fixedShotCommand(
                    shooter, clopper, V2_TurnoverRobotState.FixedShots.TOWER)
                .withName("driver-bottomRightPaddle-while"))
        .onFalse(
            V2_TurnoverCompositeCommands.hold(clopper, shooter)
                .withName("driver-bottomRightPaddle-false"));
    // #else
    // #endstudent

    // #student bindings-driver-intake A spits (rollers reversed while held); X and Y move the linkage in slowly while held.
    driver
        .faceLeft()
        .whileTrue(
            intake
                .setLinkageVoltage(-IntakeConstants.LINKAGE_SLOW_VOLTAGE)
                .withName("xkeys-f1-while"))
        .onFalse(intake.setLinkageVoltage(0).withName("xkeys-f1-false"));
    // #else
    // #endstudent

    // #student bindings-operator-intake-position Operator stow/deploy buttons, and nudging the stow/collect positions.
    xkeys
        .b1()
        .onTrue(intake.stopRollerOverride().alongWith(intake.stow()).withName("xkeys-b1-true"));
    xkeys.b2().onTrue(intake.decrementStowOffset().withName("xkeys-b2-true"));
    xkeys.b3().onTrue(intake.incrementStowOffset().withName("xkeys-b3-true"));
    // #else
    // #endstudent

    // #student bindings-operator-clopper-override Operator overrides for the roller floor, tunnel, and side rollers (while held).
    xkeys
        .b4()
        .whileTrue(
            clopper
                .setOverrideRollerFloorVoltage(
                    V2_TurnoverClopperConstants.ROLLER_FLOOR_FEED_VOLTAGE_SLOW)
                .withName("xkeys-b5-while"));

    xkeys
        .b5()
        .whileTrue(
            clopper
                .setOverrideRollerFloorVoltage(
                    V2_TurnoverClopperConstants.ROLLER_FLOOR_FEED_VOLTAGE_SLOW.unaryMinus())
                .withName("xkeys-b6-true"));

    xkeys
        .c4()
        .whileTrue(
            clopper
                .setOverrideBallTunnelVoltage(V2_TurnoverClopperConstants.BALL_TUNNEL_FEED_VOLTAGE)
                .withName("xkeys-c4-true"));
    xkeys
        .c5()
        .whileTrue(
            clopper
                .setOverrideBallTunnelVoltage(
                    V2_TurnoverClopperConstants.BALL_TUNNEL_FEED_VOLTAGE.unaryMinus())
                .withName("xkeys-c5-true"));

    xkeys.d3().whileTrue(clopper.marcusCommand()).onFalse(clopper.stopBallTunnel());

    xkeys
        .d4()
        .whileTrue(
            clopper
                .setOverrideBallsToWallVoltage(
                    V2_TurnoverClopperConstants.BALLS_TO_THE_WALL_FORWARD_VOLTAGE)
                .withName("xkeys-d4-true"));

    xkeys
        .d5()
        .whileTrue(
            clopper
                .setOverrideBallsToWallVoltage(
                    V2_TurnoverClopperConstants.BALLS_TO_THE_WALL_FORWARD_VOLTAGE.unaryMinus())
                .withName("xkeys-d5-true"));
    // #else
    // #endstudent

    // xkeys
    // .b10()
    // .onTrue(
    // SharedCompositeCommands.resetHeading(
    // drive,
    // V2_TurnoverRobotState::resetPose,
    // V2_TurnoverRobotState.getGlobalPose()::getTranslation)
    // .withName("xkeys-b10-true"));

    // #student bindings-operator-intake-position Operator stow/deploy buttons, and nudging the stow/collect positions.
    xkeys
        .c1()
        .onTrue(intake.deploy().alongWith(intake.stopRollerOverride()).withName("xkeys-c1-true"));
    xkeys.c2().onTrue(intake.decrementCollectOffset().withName("xkeys-c2-true"));
    xkeys.c3().onTrue(intake.incrementCollectOffset().withName("xkeys-c3-true"));
    // #else
    // #endstudent

    // #student bindings-operator-clopper-tuning Operator speed nudges for each clopper roller, and a manual feed (F3).
    xkeys.b6().onTrue(clopper.incrementRollerFloorVelocity().withName("xkeys-b6-true"));
    xkeys.b7().onTrue(clopper.decrementRollerFloorVelocity().withName("xkeys-b7-true"));

    xkeys.c6().onTrue(clopper.incrementBallTunnelVelocity().withName("xkeys-c6-true"));
    xkeys.c7().onTrue(clopper.decrementBallTunnelVelocity().withName("xkeys-c7-true"));

    xkeys.d6().onTrue(clopper.incrementBallsToWallVelocity().withName("xkeys-d6-true"));
    xkeys.d7().onTrue(clopper.decrementBallsToWallVelocity().withName("xkeys-d7-true"));
    // #else
    // #endstudent

    // #student bindings-operator-intake-manual Operator manual intake controls: rollers, roller speed, slow linkage, agitate, re-zero, hold-and-intake.
    xkeys
        .d1()
        .whileTrue(
            intake
                .setOverrideRollerVoltage(IntakeConstants.INTAKE_VOLTAGE)
                .withName("xkeys-d1-while"))
        .onFalse(intake.stopRollerOverride().withName("xkeys-d1-false"));
    // #else
    // #endstudent

    // #student bindings-unjam X-keys D2 (or driver Y): reverse the intake rollers and roller floor together while held.
    xkeys
        .d2()
        .or(driver.faceUp())
        .whileTrue(
            Commands.parallel(
                    intake.setOverrideRollerVoltage(-IntakeConstants.INTAKE_VOLTAGE),
                    clopper.setOverrideRollerFloorVoltage(
                        V2_TurnoverClopperConstants.ROLLER_FLOOR_FEED_VOLTAGE.times(-1)))
                .withName("xkeys-d2-while"))
        .onFalse(
            intake
                .stopRollerOverride()
                .alongWith(clopper.stopRollerFloor())
                .withName("xkeys-d2-false"));
    // #else
    // #endstudent
    // #student bindings-driver-intake A spits (rollers reversed while held); X and Y move the linkage in slowly while held.
    driver
        .faceUp()
        .whileTrue(
            intake
                .setLinkageVoltage(-IntakeConstants.LINKAGE_SLOW_VOLTAGE)
                .withName("driver-y-while"))
        .onFalse(intake.setLinkageVoltage(0).withName("driver-y-false"));
    // #else
    // #endstudent
    // #student bindings-operator-shooter-tuning Operator nudges: slow factor, flywheel threshold, flywheel speed, hood angle.
    xkeys.h5().onTrue(shooter.decrementFlywheelVelocityThreshold().withName("xkeys-h5-true"));
    xkeys.h4().onTrue(shooter.incrementFlywheelVelocityThreshold().withName("xkeys-h4-true"));
    // #else
    // #endstudent

    // #student bindings-operator-intake-manual Operator manual intake controls: rollers, roller speed, slow linkage, agitate, re-zero, hold-and-intake.
    xkeys.e1().onTrue(intake.increaseSpeedOffset().withName("xkeys-e1-true"));
    xkeys.e2().onTrue(intake.decreaseSpeedOffset().withName("xkeys-e2-true"));

    xkeys
        .f1()
        .whileTrue(
            intake
                .setLinkageVoltage(-IntakeConstants.LINKAGE_SLOW_VOLTAGE)
                .withName("xkeys-f1-while"))
        .onFalse(intake.setLinkageVoltage(0).withName("xkeys-f1-false"));

    xkeys
        .f2()
        .whileTrue(
            intake
                .setLinkageVoltage(IntakeConstants.LINKAGE_SLOW_VOLTAGE)
                .withName("xkeys-f2-while"))
        .onFalse(intake.setLinkageVoltage(0).withName("xkeys-f2-false"));
    // #else
    // #endstudent

    // #student bindings-operator-shooter-tuning Operator nudges: slow factor, flywheel threshold, flywheel speed, hood angle.
    xkeys.f4().onTrue(shooter.incrementFlywheelVelocity().withName("xkeys-f4-true"));
    xkeys.f5().onTrue(shooter.decrementFlywheelVelocity().withName("xkeys-f5-true"));
    xkeys.f6().onTrue(shooter.incrementHoodAngle().withName("xkeys-f6-true"));
    xkeys.f7().onTrue(shooter.decrementHoodAngle().withName("xkeys-f7-true"));
    // #else
    // #endstudent

    // #student bindings-operator-intake-manual Operator manual intake controls: rollers, roller speed, slow linkage, agitate, re-zero, hold-and-intake.
    xkeys
        .g1()
        .or(xkeys.g2().or(xkeys.g3()))
        .whileTrue(intake.agitate().withName("xkeys-g1-g2-g3-while"));
    // #else
    // #endstudent

    // #student bindings-operator-turret Operator turret/hood fixes: stow, lock the turret, nudge/reset the turret zero, slow manual turn, re-zero the hood.
    xkeys
        .g4()
        .onTrue(
            shooter
                .setGoal(V2_TurnoverShooterConstants.ShooterGoal.STOW)
                .withName("xkeys-g4-true"));

    xkeys
        .g5()
        .onTrue(Commands.runOnce(() -> staticShooter = !staticShooter).withName("xkeys-g5-true"));
    xkeys.g6().onTrue(shooter.incrementTurretZero().withName("xkeys-g6-true"));
    xkeys.g7().onTrue(shooter.decrementTurretZero().withName("xkeys-g7-true"));

    xkeys.g9().onTrue(shooter.zero().withName("xkeys-g9"));
    // #else
    // #endstudent
    // #student bindings-operator-clopper-tuning Operator speed nudges for each clopper roller, and a manual feed (F3).
    xkeys
        .f3()
        .whileTrue(
            clopper
                .feedShooterBallTunnel()
                .alongWith(clopper.feedShooterRollerFloor())
                .withName("xkeys-f3-while"))
        .onFalse(
            clopper
                .stopBallTunnel()
                .alongWith(clopper.stopRollerFloor())
                .withName("xkeys-f3-false"));
    // #else
    // #endstudent

    // #student bindings-operator-turret Operator turret/hood fixes: stow, lock the turret, nudge/reset the turret zero, slow manual turn, re-zero the hood.
    xkeys.g10().onTrue(shooter.resetTurretZero().withName("xkeys-g10-true"));
    // #else
    // #endstudent

    // #student bindings-operator-shoot Operator shooting: B8 like the driver bumper; H1-H3 force SCORE and feed.
    xkeys
        .h1()
        .or(xkeys.h2().or(xkeys.h3()))
        .whileTrue(
            shooter
                .setGoal(V2_TurnoverShooterConstants.ShooterGoal.SCORE)
                .alongWith(clopper.intake())
                .withName("xkeys-h1-h2-h3-while"))
        .onFalse(
            V2_TurnoverCompositeCommands.hold(clopper, shooter).withName("xkeys-h1-h2-h3-false"));
    // #else
    // #endstudent

    // xkeys.h4().onTrue(); SLOW WRAP MODE
    // xkeys.h5().onTrue(); FAST WRAP MODE

    // #student bindings-operator-turret Operator turret/hood fixes: stow, lock the turret, nudge/reset the turret zero, slow manual turn, re-zero the hood.
    xkeys
        .h6()
        .whileTrue(shooter.clockwiseSlow().withName("xkeys-h6-while"))
        .onFalse(shooter.stopTurret().withName("xkeys-h6-false"));
    xkeys
        .h7()
        .whileTrue(shooter.counterClockwiseSlow().withName("xkeys-h7-while"))
        .onFalse(shooter.stopTurret().withName("xkeys-h7-false"));
    // #else
    // #endstudent

    // #student bindings-operator-intake-manual Operator manual intake controls: rollers, roller speed, slow linkage, agitate, re-zero, hold-and-intake.
    xkeys.h9().onTrue(intake.resetIntakeZero().withName("xkeys-h9-true"));
    // #else
    // #endstudent

    // #student bindings-operator-turret Operator turret/hood fixes: stow, lock the turret, nudge/reset the turret zero, slow manual turn, re-zero the hood.
    xkeys
        .h10()
        .whileTrue(shooter.resetHoodZero().withName("xkeys-h10-while"))
        .onFalse(
            shooter
                .setGoal(() -> V2_TurnoverShooterConstants.ShooterGoal.IDLE)
                .withName("xkeys-h10-false"));
    // #else
    // #endstudent
  }

  /** Runs every loop, after every subsystem's periodic() and before any command. */
  private void updateRobotState() {
    // #student robotstate-update Every loop, hand RobotState what it needs from the subsystems: gyro, yaw rate, module positions, turret, robot speed, intake stowed, shoot button held.
    V2_TurnoverRobotState.periodic(
        drive.getRawGyroRotation(),
        drive.getYawVelocity(),
        drive.getModulePositions(),
        shooter.getTurretRotation(),
        shooter.isTurretWrapping(),
        drive.getMeasuredChassisVelocities(),
        intake.isIntakeAtStow(),
        driver.rightBumper().getAsBoolean());
    // #else
    // #endstudent
  }

  @Override
  public void robotPeriodic() {
    fuelSimulator.updateSim();
    Logger.recordOutput(
        "Mechanism 3d", V2_TurnoverMechanism3d.getPoses(Rotation2d.ZERO, intake, shooter));
  }

  @Override
  public Command getAutonomousCommand() {
    return autoChooser.get();
  }
}
