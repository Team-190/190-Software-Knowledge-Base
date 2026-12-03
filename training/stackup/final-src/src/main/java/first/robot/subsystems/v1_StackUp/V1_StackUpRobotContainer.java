package first.robot.subsystems.v1_StackUp;

import choreo.auto.AutoChooser;
import first.robot.Constants;
import first.robot.Constants.Mode;
import first.robot.FieldConstants.Reef.ReefPose;
import first.robot.FieldConstants.Reef.ReefState;
import first.robot.RobotContainer;
import first.robot.RobotState;
import first.robot.commands.AutonomousCommands;
import first.robot.commands.CompositeCommands.SharedCommands;
import first.robot.commands.CompositeCommands.V1_StackUpCompositeCommands;
import first.robot.commands.DriveCommands;
import edu.wpi.team190.gompeilib.core.io.components.inertial.GyroIO;
import edu.wpi.team190.gompeilib.core.io.components.inertial.GyroIOPigeon2;
import edu.wpi.team190.gompeilib.subsystems.arm.ArmIO;
import edu.wpi.team190.gompeilib.subsystems.arm.ArmIOSim;
import edu.wpi.team190.gompeilib.subsystems.arm.ArmIOTalonFX;
import edu.wpi.team190.gompeilib.subsystems.drivebases.swervedrive.SwerveModuleIO;
import edu.wpi.team190.gompeilib.subsystems.drivebases.swervedrive.SwerveModuleIOSim;
import edu.wpi.team190.gompeilib.subsystems.drivebases.swervedrive.SwerveModuleIOTalonFX;
import edu.wpi.team190.gompeilib.subsystems.extension.ExtensionIO;
import edu.wpi.team190.gompeilib.subsystems.extension.ExtensionIOSim;
import edu.wpi.team190.gompeilib.subsystems.extension.ExtensionIOTalonFX;
import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRollerIO;
import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRollerIOSim;
import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRollerIOTalonFX;
import edu.wpi.team190.gompeilib.subsystems.vision.Vision;
import edu.wpi.team190.gompeilib.subsystems.vision.camera.Camera;
import edu.wpi.team190.gompeilib.subsystems.vision.camera.CameraStaticLimelight;
import edu.wpi.team190.gompeilib.subsystems.vision.io.CameraIOLimelight;
import first.robot.subsystems.shared.elevator.ElevatorConstants;
import first.robot.subsystems.shared.funnel.FunnelConstants;
import first.robot.subsystems.shared.funnel.FunnelSensorIO;
import first.robot.subsystems.shared.funnel.FunnelSensorIOReal;
import first.robot.subsystems.shared.vision.VisionConstants;
import java.util.List;
import first.robot.subsystems.shared.climber.Climber;
import first.robot.subsystems.shared.climber.ClimberIO;
import first.robot.subsystems.shared.climber.ClimberIOSim;
import first.robot.subsystems.shared.climber.ClimberIOTalonFX;
import first.robot.subsystems.shared.drive.Drive;
import first.robot.subsystems.shared.drive.DriveConstants;
import first.robot.subsystems.shared.elevator.Elevator;
import first.robot.subsystems.shared.elevator.Elevator.ElevatorCSB;
import first.robot.subsystems.shared.elevator.ElevatorConstants.ElevatorPositions;
import first.robot.subsystems.shared.funnel.Funnel;
import first.robot.subsystems.shared.funnel.Funnel.FunnelCSB;
import first.robot.subsystems.v1_StackUp.leds.V1_StackUpLEDs;
import first.robot.subsystems.v1_StackUp.manipulator.V1_StackUpManipulator;
import first.robot.subsystems.v1_StackUp.manipulator.V1_StackUpManipulatorIO;
import first.robot.subsystems.v1_StackUp.manipulator.V1_StackUpManipulatorIOSim;
import first.robot.subsystems.v1_StackUp.manipulator.V1_StackUpManipulatorIOTalonFX;
import first.robot.util.ControllerUtil;
import edu.wpi.team190.gompeilib.core.utility.tunable.GompeiTunables;
import org.wpilib.tunable.Tunable;
import org.littletonrobotics.junction.Logger;
import org.wpilib.command2.Command;
import org.wpilib.command2.Commands;
import org.wpilib.command2.button.CommandXboxController;
import org.wpilib.command2.button.Trigger;
import org.wpilib.fields.Field;
import org.wpilib.fields.Fields;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.networktables.NetworkTablesJNI;
import org.wpilib.tunable.Tunables;

public class V1_StackUpRobotContainer implements RobotContainer {
  // Subsystems
  private Climber climber;
  private Drive drive;
  private ElevatorCSB elevator;
  private FunnelCSB funnel;
  private V1_StackUpLEDs leds;
  private V1_StackUpManipulator manipulator;
  private Vision vision;

  // Controller
  private final CommandXboxController driver =
      ControllerUtil.withoutDeadband(new CommandXboxController(0));
  private final CommandXboxController operator =
      ControllerUtil.withoutDeadband(new CommandXboxController(1));

  // Auto chooser
  private final AutoChooser autoChooser = new AutoChooser();

  public V1_StackUpRobotContainer() {
    if (Constants.getMode() != Mode.REPLAY) {
      switch (Constants.ROBOT) {
        case V1_STACKUP:
          climber = new Climber(new ClimberIOTalonFX());
          drive =
              new Drive(
                  new GyroIOPigeon2(DriveConstants.DRIVE_CONSTANTS, timestamp -> {}),
                  new SwerveModuleIOTalonFX(DriveConstants.DRIVE_CONSTANTS, DriveConstants.DRIVE_CONFIG.frontLeft()),
                  new SwerveModuleIOTalonFX(DriveConstants.DRIVE_CONSTANTS, DriveConstants.DRIVE_CONFIG.frontRight()),
                  new SwerveModuleIOTalonFX(DriveConstants.DRIVE_CONSTANTS, DriveConstants.DRIVE_CONFIG.backLeft()),
                  new SwerveModuleIOTalonFX(DriveConstants.DRIVE_CONSTANTS, DriveConstants.DRIVE_CONFIG.backRight()));
          elevator = new Elevator(new ExtensionIOTalonFX(ElevatorConstants.ELEVATOR_CONSTANTS)).getCSB();
          funnel = new Funnel(
                      new ArmIOTalonFX(FunnelConstants.CLAP_DADDY_CONSTANTS),
                      new GenericRollerIOTalonFX(FunnelConstants.ROLLER_CONSTANTS),
                      new FunnelSensorIOReal())
                  .getCSB();
          leds = new V1_StackUpLEDs();
          manipulator = new V1_StackUpManipulator(new V1_StackUpManipulatorIOTalonFX());
          vision = new Vision(RobotState.FIELD, limelights());
          break;
        case V1_STACKUP_SIM:
          climber = new Climber(new ClimberIOSim());
          drive =
              new Drive(
                  new GyroIO() {},
                  new SwerveModuleIOSim(DriveConstants.DRIVE_CONSTANTS, DriveConstants.DRIVE_CONFIG.frontLeft()),
                  new SwerveModuleIOSim(DriveConstants.DRIVE_CONSTANTS, DriveConstants.DRIVE_CONFIG.frontRight()),
                  new SwerveModuleIOSim(DriveConstants.DRIVE_CONSTANTS, DriveConstants.DRIVE_CONFIG.backLeft()),
                  new SwerveModuleIOSim(DriveConstants.DRIVE_CONSTANTS, DriveConstants.DRIVE_CONFIG.backRight()));
          elevator = new Elevator(new ExtensionIOSim(ElevatorConstants.ELEVATOR_CONSTANTS)).getCSB();
          funnel = new Funnel(
                      new ArmIOSim(FunnelConstants.CLAP_DADDY_CONSTANTS),
                      new GenericRollerIOSim(FunnelConstants.ROLLER_CONSTANTS),
                      new FunnelSensorIO() {})
                  .getCSB();
          manipulator = new V1_StackUpManipulator(new V1_StackUpManipulatorIOSim());
          vision = new Vision(RobotState.FIELD);
          break;
        default:
          break;
      }
    }

    if (climber == null) {
      climber = new Climber(new ClimberIO() {});
    }
    if (drive == null) {
      drive =
          new Drive(
              new GyroIO() {},
              new SwerveModuleIO() {},
              new SwerveModuleIO() {},
              new SwerveModuleIO() {},
              new SwerveModuleIO() {});
    }
    if (elevator == null) {
      elevator = new Elevator(new ExtensionIO() {}).getCSB();
    }
    if (funnel == null) {
      funnel = new Funnel(new ArmIO() {}, new GenericRollerIO() {}, new FunnelSensorIO() {}).getCSB();
    }
    if (leds == null) {
      leds = new V1_StackUpLEDs();
    }
    if (manipulator == null) {
      manipulator = new V1_StackUpManipulator(new V1_StackUpManipulatorIO() {});
    }
    if (vision == null) {
      vision = new Vision(RobotState.FIELD);
    }

    configureButtonBindings();
    configureAutos();
  }

  private void configureButtonBindings() {
    // Generic triggers
    Trigger elevatorStow =
        new Trigger(
            () ->
                elevator.getPosition().equals(ElevatorPositions.CORAL_INTAKE)
                    || elevator.getPosition().equals(ElevatorPositions.STOW));
    Trigger elevatorNotStow =
        new Trigger(
            () ->
                !elevator.getPosition().equals(ElevatorPositions.CORAL_INTAKE)
                    && !elevator.getPosition().equals(ElevatorPositions.STOW));
    Trigger halfScoreTrigger =
        new Trigger(() -> operator.getLeftY() < -DriveConstants.OPERATOR_DEADBAND);
    Trigger unHalfScoreTrigger =
        new Trigger(() -> operator.getLeftY() > DriveConstants.OPERATOR_DEADBAND);

    // Default drive command
    drive.setDefaultCommand(
        DriveCommands.joystickDrive(
            drive,
            () -> -driver.getLeftY(),
            () -> -driver.getLeftX(),
            () -> -driver.getRightX(),
            () -> false,
            driver.view(),
            () -> false));

    // Driver face buttons
    driver.y().and(elevatorStow).onTrue(SharedCommands.setStaticReefHeight(ReefState.L4));
    driver.x().and(elevatorStow).onTrue(SharedCommands.setStaticReefHeight(ReefState.L3));
    driver.b().and(elevatorStow).onTrue(SharedCommands.setStaticReefHeight(ReefState.L2));
    driver.a().and(elevatorStow).onTrue(SharedCommands.setStaticReefHeight(ReefState.L1));

    driver
        .y()
        .and(elevatorNotStow)
        .onTrue(V1_StackUpCompositeCommands.setDynamicReefHeight(ReefState.L4, elevator));
    driver
        .x()
        .and(elevatorNotStow)
        .onTrue(V1_StackUpCompositeCommands.setDynamicReefHeight(ReefState.L3, elevator));
    driver
        .b()
        .and(elevatorNotStow)
        .onTrue(V1_StackUpCompositeCommands.setDynamicReefHeight(ReefState.L2, elevator));
    driver
        .a()
        .and(elevatorNotStow)
        .onTrue(V1_StackUpCompositeCommands.setDynamicReefHeight(ReefState.L1, elevator));

    // Driver triggers
    driver
        .leftTrigger(0.5)
        .whileTrue(V1_StackUpCompositeCommands.intakeCoral(elevator, funnel, manipulator));
    driver
        .rightTrigger(0.5)
        .whileTrue(
            V1_StackUpCompositeCommands.autoScoreCoralSequence(
                drive, elevator, manipulator, vision.getCameras()));

    // Driver bumpers
    driver.leftBumper().onTrue(Commands.runOnce(() -> RobotState.setReefPost(ReefPose.LEFT)));
    driver.rightBumper().onTrue(Commands.runOnce(() -> RobotState.setReefPost(ReefPose.RIGHT)));

    // Driver algae
    /*
     * driver.view().onTrue(manipulator.toggleAlgaeArm());
     * driver
     * .start()
     * .onTrue(AlgaeCommands.twerk(drive, elevator, manipulator,
     * vision.getCameras()));
     */

    // Driver POV
    driver.dpadUp().onTrue(elevator.setPosition());
    driver
        .dpadDown()
        .whileTrue(
            Commands.runOnce(() -> RobotState.resetRobotPose(new Pose2d()))
                .alongWith(SharedCommands.resetHeading(drive)));
    driver.dpadLeft().onTrue(DriveCommands.inchMovement(drive, -0.5, .07));
    driver.dpadRight().onTrue(DriveCommands.inchMovement(drive, 0.5, .07));
    halfScoreTrigger.whileTrue(manipulator.halfScoreCoral());
    unHalfScoreTrigger.whileTrue((manipulator.unHalfScoreCoral()));

    // Operator face buttons
    operator.y().and(elevatorStow).onTrue(SharedCommands.setStaticReefHeight(ReefState.L4));
    operator.x().and(elevatorStow).onTrue(SharedCommands.setStaticReefHeight(ReefState.L3));
    operator.b().and(elevatorStow).onTrue(SharedCommands.setStaticReefHeight(ReefState.L2));
    operator.a().and(elevatorStow).onTrue(SharedCommands.setStaticReefHeight(ReefState.L1));

    operator
        .y()
        .and(elevatorNotStow)
        .onTrue(V1_StackUpCompositeCommands.setDynamicReefHeight(ReefState.L4, elevator));
    operator
        .x()
        .and(elevatorNotStow)
        .onTrue(V1_StackUpCompositeCommands.setDynamicReefHeight(ReefState.L3, elevator));
    operator
        .b()
        .and(elevatorNotStow)
        .onTrue(V1_StackUpCompositeCommands.setDynamicReefHeight(ReefState.L2, elevator));
    operator
        .a()
        .and(elevatorNotStow)
        .onTrue(V1_StackUpCompositeCommands.setDynamicReefHeight(ReefState.L1, elevator));

    // Operator triggers
    operator
        .leftTrigger(0.5)
        .whileTrue(V1_StackUpCompositeCommands.intakeCoralOverride(elevator, funnel, manipulator));
    operator.rightTrigger(0.5).whileTrue(V1_StackUpCompositeCommands.scoreCoral(manipulator));

    // Operator bumpers
    operator.leftBumper().onTrue(Commands.runOnce(() -> RobotState.setReefPost(ReefPose.LEFT)));
    operator.rightBumper().onTrue(Commands.runOnce(() -> RobotState.setReefPost(ReefPose.RIGHT)));

    operator.dpadUp().onTrue(V1_StackUpCompositeCommands.climb(elevator, funnel, climber, drive));
    operator.dpadDown().whileTrue(climber.winchClimber());

    operator
        .menu()
        .onTrue(
            (Commands.runOnce(
                () ->
                    RobotState.resetRobotPose(
                        new Pose2d(0, 0, RobotState.getRobotPoseField().getRotation())))));

    operator.view().whileTrue(V1_StackUpCompositeCommands.emergencyEject(elevator, manipulator));
  }

  /** StackUp's three Limelights. Each sends its pose estimates to the field localizer. */
  private Camera[] limelights() {
    // #student reef-limelights Build a CameraStaticLimelight for each config, sending pose estimates to the field localizer.
    return VisionConstants.LIMELIGHTS.stream()
        .map(
            config ->
                (Camera)
                    new CameraStaticLimelight(
                        new CameraIOLimelight(config),
                        config,
                        RobotState::getHeading,
                        drive::getMeasuredChassisVelocities,
                        RobotState::getHeadingTimestamp,
                        List.of(RobotState::addFieldLocalizerVisionMeasurements),
                        List.of()))
        .toArray(Camera[]::new);
    // #else
    // return new Camera[0];
    // #endstudent
  }

  private void configureAutos() {
    AutonomousCommands.loadAutoTrajectoriesOld(drive);

    autoChooser.addCmd("None", Commands::none);
    autoChooser.addCmd(
        "Drive FF Characterization", () -> DriveCommands.feedforwardCharacterization(drive));
    autoChooser.addCmd(
        "Wheel Radius Characterization", () -> DriveCommands.wheelRadiusCharacterization(drive));
    autoChooser.addCmd(
        "4 Piece Left",
        () ->
            AutonomousCommands.autoALeft(
                drive, elevator, funnel, manipulator, vision.getCameras()));
    autoChooser.addCmd(
        "4 Piece Right",
        () ->
            AutonomousCommands.autoARight(
                drive, elevator, funnel, manipulator, vision.getCameras()));
    autoChooser.addCmd(
        "3 Piece Left",
        () ->
            AutonomousCommands.autoCLeft(
                drive, elevator, funnel, manipulator, vision.getCameras()));
    autoChooser.addCmd(
        "3 Piece Right",
        () ->
            AutonomousCommands.autoCRight(
                drive, elevator, funnel, manipulator, vision.getCameras()));
    autoChooser.addCmd(
        "2 Piece Left",
        () ->
            AutonomousCommands.autoBLeft(
                drive, elevator, funnel, manipulator, vision.getCameras()));
    autoChooser.addCmd(
        "2 Piece Right",
        () ->
            AutonomousCommands.autoBRight(
                drive, elevator, funnel, manipulator, vision.getCameras()));
    autoChooser.addCmd(
        "1 Piece Center",
        () ->
            AutonomousCommands.autoDCenter(
                drive, elevator, manipulator, vision.getCameras()));
    Tunables.publish("Autonomous Modes", autoChooser);
  }

  @Override
  public void robotPeriodic() {
    RobotState.periodic(
        drive.getRawGyroRotation(),
        NetworkTablesJNI.now(),
        drive.getYawVelocity(),
        drive.getModulePositions(),
        vision.getCameras());


    if (Constants.getMode().equals(Mode.SIM)) {
      Logger.recordOutput(
          "Component Poses",
          V1_StackUpMechanism3d.getPoses(elevator.getPositionMeters(), funnel.getAngle()));
    }
  }

  @Override
  public Command getAutonomousCommand() {
    return autoChooser.selectedCommand();
  }
}
