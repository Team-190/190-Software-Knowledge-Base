package first.robot.subsystems.v2_Redundancy;

import first.robot.Constants;
import first.robot.Constants.Mode;
import first.robot.FieldConstants.Reef.ReefPose;
import first.robot.FieldConstants.Reef.ReefState;
import first.robot.RobotContainer;
import first.robot.RobotState;
import first.robot.commands.AutonomousCommands;
import first.robot.commands.CompositeCommands.SharedCommands;
import first.robot.commands.CompositeCommands.V2_RedundancyCompositeCommands;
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
import first.robot.subsystems.v2_Redundancy.superstructure.V2_RedundancySuperstructureStates;
import first.robot.subsystems.v2_Redundancy.superstructure.intake.V2_RedundancyIntakeConstants;
import first.robot.subsystems.v2_Redundancy.superstructure.manipulator.V2_RedundancyManipulatorConstants;
import first.robot.subsystems.v2_Redundancy.superstructure.manipulator.V2_RedundancyManipulatorRollerIO;
import first.robot.subsystems.v2_Redundancy.superstructure.manipulator.V2_RedundancyManipulatorRollerIOSim;
import first.robot.subsystems.v2_Redundancy.superstructure.manipulator.V2_RedundancyManipulatorRollerIOTalonFX;
import java.util.List;
import first.robot.subsystems.shared.climber.Climber;
import first.robot.subsystems.shared.climber.ClimberIO;
import first.robot.subsystems.shared.climber.ClimberIOSim;
import first.robot.subsystems.shared.climber.ClimberIOTalonFX;
import first.robot.subsystems.shared.drive.Drive;
import first.robot.subsystems.shared.drive.DriveConstants;
import first.robot.subsystems.shared.elevator.Elevator;
import first.robot.subsystems.shared.elevator.ElevatorConstants.ElevatorPositions;
import first.robot.subsystems.shared.funnel.Funnel;
import first.robot.subsystems.v2_Redundancy.leds.V2_RedundancyLEDs;
import first.robot.subsystems.v2_Redundancy.superstructure.V2_RedundancySuperstructure;
import first.robot.subsystems.v2_Redundancy.superstructure.V2_RedundancySuperstructureStates;
import first.robot.subsystems.v2_Redundancy.superstructure.intake.V2_RedundancyIntake;
import first.robot.subsystems.v2_Redundancy.superstructure.intake.V2_RedundancyIntakeConstants.IntakeRollerState;
import first.robot.subsystems.v2_Redundancy.superstructure.manipulator.V2_RedundancyManipulator;
import first.robot.subsystems.v2_Redundancy.superstructure.manipulator.V2_RedundancyManipulatorConstants.ManipulatorRollerState;
import first.robot.util.ControllerUtil;
import first.robot.util.LoggedChoreo.ChoreoChooser;
import edu.wpi.team190.gompeilib.core.utility.tunable.GompeiTunables;
import org.wpilib.tunable.Tunable;
import org.littletonrobotics.junction.Logger;
import org.wpilib.command2.Command;
import org.wpilib.command2.Commands;
import org.wpilib.command2.button.CommandXboxController;
import org.wpilib.command2.button.Trigger;
import org.wpilib.fields.Field;
import org.wpilib.fields.Fields;
import org.wpilib.networktables.NetworkTablesJNI;
import org.wpilib.tunable.Tunables;

public class V2_RedundancyRobotContainer implements RobotContainer {
  // Subsystems
  private Climber climber;
  private Drive drive;
  private Elevator elevator;
  private Funnel funnel;
  private V2_RedundancyIntake intake;
  private V2_RedundancyLEDs leds;
  private V2_RedundancyManipulator manipulator;
  private V2_RedundancySuperstructure superstructure;
  private Vision vision;

  // Controller
  private final CommandXboxController driver =
      ControllerUtil.withoutDeadband(new CommandXboxController(0));
  private final CommandXboxController operator =
      ControllerUtil.withoutDeadband(new CommandXboxController(1));

  // Auto chooser
  private final ChoreoChooser autoChooser = new ChoreoChooser();

  public V2_RedundancyRobotContainer() {

    if (Constants.getMode() != Mode.REPLAY) {
      switch (Constants.ROBOT) {
        case V2_REDUNDANCY:
          climber = new Climber(new ClimberIOTalonFX());
          drive =
              new Drive(
                  new GyroIOPigeon2(DriveConstants.DRIVE_CONSTANTS, timestamp -> {}),
                  new SwerveModuleIOTalonFX(DriveConstants.DRIVE_CONSTANTS, DriveConstants.DRIVE_CONFIG.frontLeft()),
                  new SwerveModuleIOTalonFX(DriveConstants.DRIVE_CONSTANTS, DriveConstants.DRIVE_CONFIG.frontRight()),
                  new SwerveModuleIOTalonFX(DriveConstants.DRIVE_CONSTANTS, DriveConstants.DRIVE_CONFIG.backLeft()),
                  new SwerveModuleIOTalonFX(DriveConstants.DRIVE_CONSTANTS, DriveConstants.DRIVE_CONFIG.backRight()));
          elevator = new Elevator(new ExtensionIOTalonFX(ElevatorConstants.ELEVATOR_CONSTANTS));
          funnel =
              new Funnel(
                  new ArmIOTalonFX(FunnelConstants.CLAP_DADDY_CONSTANTS),
                  new GenericRollerIOTalonFX(FunnelConstants.ROLLER_CONSTANTS),
                  new FunnelSensorIOReal());
          intake =
              new V2_RedundancyIntake(
                  new ExtensionIOTalonFX(V2_RedundancyIntakeConstants.EXTENSION_CONSTANTS),
                  new GenericRollerIOTalonFX(V2_RedundancyIntakeConstants.ROLLER_CONSTANTS));
          manipulator =
              new V2_RedundancyManipulator(
                  new ArmIOTalonFX(V2_RedundancyManipulatorConstants.ARM_CONSTANTS), new V2_RedundancyManipulatorRollerIOTalonFX());
          vision = new Vision(RobotState.FIELD, limelights());
          break;
        case V2_REDUNDANCY_SIM:
          climber = new Climber(new ClimberIOSim());
          drive =
              new Drive(
                  new GyroIO() {},
                  new SwerveModuleIOSim(DriveConstants.DRIVE_CONSTANTS, DriveConstants.DRIVE_CONFIG.frontLeft()),
                  new SwerveModuleIOSim(DriveConstants.DRIVE_CONSTANTS, DriveConstants.DRIVE_CONFIG.frontRight()),
                  new SwerveModuleIOSim(DriveConstants.DRIVE_CONSTANTS, DriveConstants.DRIVE_CONFIG.backLeft()),
                  new SwerveModuleIOSim(DriveConstants.DRIVE_CONSTANTS, DriveConstants.DRIVE_CONFIG.backRight()));
          elevator = new Elevator(new ExtensionIOSim(ElevatorConstants.ELEVATOR_CONSTANTS));
          funnel =
              new Funnel(
                  new ArmIOSim(FunnelConstants.CLAP_DADDY_CONSTANTS),
                  new GenericRollerIOSim(FunnelConstants.ROLLER_CONSTANTS),
                  new FunnelSensorIO() {});
          intake =
              new V2_RedundancyIntake(
                  new ExtensionIOSim(V2_RedundancyIntakeConstants.EXTENSION_CONSTANTS),
                  new GenericRollerIOSim(V2_RedundancyIntakeConstants.ROLLER_CONSTANTS));
          manipulator =
              new V2_RedundancyManipulator(
                  new ArmIOSim(V2_RedundancyManipulatorConstants.ARM_CONSTANTS), new V2_RedundancyManipulatorRollerIOSim());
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
      elevator = new Elevator(new ExtensionIO() {});
    }
    if (funnel == null) {
      funnel = new Funnel(new ArmIO() {}, new GenericRollerIO() {}, new FunnelSensorIO() {});
    }
    if (intake == null) {
      intake = new V2_RedundancyIntake(new ExtensionIO() {}, new GenericRollerIO() {});
    }
    if (leds == null) {
      leds = new V2_RedundancyLEDs();
    }
    if (manipulator == null) {
      manipulator =
          new V2_RedundancyManipulator(new ArmIO() {}, new V2_RedundancyManipulatorRollerIO() {});
    }
    if (vision == null) {
      vision = new Vision(RobotState.FIELD);
    }
    superstructure = new V2_RedundancySuperstructure(elevator, funnel, intake, manipulator);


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
    // Trigger halfScoreTrigger =
    //     new Trigger(() -> operator.getLeftY() < -DriveConstants.OPERATOR_DEADBAND);
    // Trigger unHalfScoreTrigger =
    //     new Trigger(() -> operator.getLeftY() > DriveConstants.OPERATOR_DEADBAND);

    Trigger operatorFunnelOverride =
        new Trigger(() -> Math.hypot(operator.getRightX(), operator.getRightY()) > 0.5);

    // Default drive command
    drive.setDefaultCommand(
        DriveCommands.joystickDrive(
            drive,
            () -> -driver.getLeftY(),
            () -> -driver.getLeftX(),
            () -> -driver.getRightX(),
            () -> false,
            operator.view(),
            driver.dpadRight()));

    // Driver face buttons
    driver.y().and(elevatorStow).onTrue(SharedCommands.setStaticReefHeight(ReefState.L4));
    driver.x().and(elevatorStow).onTrue(SharedCommands.setStaticReefHeight(ReefState.L3));
    driver.b().and(elevatorStow).onTrue(SharedCommands.setStaticReefHeight(ReefState.L2));
    driver.a().and(elevatorStow).onTrue(SharedCommands.setStaticReefHeight(ReefState.L1));

    driver
        .y()
        .and(elevatorNotStow)
        .onTrue(V2_RedundancyCompositeCommands.setDynamicReefHeight(ReefState.L4, superstructure));
    driver
        .x()
        .and(elevatorNotStow)
        .onTrue(V2_RedundancyCompositeCommands.setDynamicReefHeight(ReefState.L3, superstructure));
    driver
        .b()
        .and(elevatorNotStow)
        .onTrue(V2_RedundancyCompositeCommands.setDynamicReefHeight(ReefState.L2, superstructure));
    driver
        .a()
        .and(elevatorNotStow)
        .onTrue(V2_RedundancyCompositeCommands.setDynamicReefHeight(ReefState.L1, superstructure));

    // Driver triggers
    driver
        .leftTrigger(0.5)
        .whileTrue(V2_RedundancyCompositeCommands.intakeCoralDriverSequence(superstructure, intake))
        .onFalse(superstructure.runGoal(V2_RedundancySuperstructureStates.STOW_DOWN));
    driver
        .rightTrigger(0.5)
        .whileTrue(
            V2_RedundancyCompositeCommands.autoScoreCoralSequence(
                drive, elevator, superstructure, vision.getCameras()));

    // Driver bumpers
    driver
        .leftBumper()
        .whileTrue(V2_RedundancyCompositeCommands.floorIntakeSequence(superstructure))
        .onFalse(
            Commands.deadline(
                    V2_RedundancyCompositeCommands.postFloorIntakeSequence(superstructure),
                    Commands.runOnce(() -> intake.setRollerGoal(IntakeRollerState.OUTTAKE)))
                .andThen(Commands.runOnce(() -> intake.setRollerGoal(IntakeRollerState.STOP))));
    driver.rightBumper().onTrue(Commands.runOnce(() -> RobotState.toggleReefPost()));

    // Driver POV
    driver.dpadUp().onTrue(superstructure.setPosition());
    driver.dpadDown().onTrue(SharedCommands.resetHeading(drive));
    driver.dpadLeft().onTrue(DriveCommands.inchMovement(drive, -0.5, .07));

    driver
        .leftStick()
        .onTrue(
            V2_RedundancyCompositeCommands.scoreCoralSequence(
                elevator, superstructure, () -> RobotState.getReefAlignData().atCoralSetpoint()));

    driver
        .view()
        .whileTrue(
            V2_RedundancyCompositeCommands.intakeAlgaeFromReefSequence(
                drive,
                superstructure,
                () -> RobotState.getReefAlignData().algaeIntakeHeight(),
                vision.getCameras()));

    driver
        .menu()
        .whileTrue(
            V2_RedundancyCompositeCommands.dropAlgae(
                drive,
                elevator,
                manipulator,
                intake,
                superstructure,
                () -> RobotState.getReefAlignData().algaeIntakeHeight(),
                vision.getCameras()));

    // Operator face buttons
    operator.y().and(elevatorStow).onTrue(SharedCommands.setStaticReefHeight(ReefState.L4));
    operator.x().and(elevatorStow).onTrue(SharedCommands.setStaticReefHeight(ReefState.L3));
    operator.b().and(elevatorStow).onTrue(SharedCommands.setStaticReefHeight(ReefState.L2));
    operator.a().and(elevatorStow).onTrue(SharedCommands.setStaticReefHeight(ReefState.L1));

    operator
        .y()
        .and(elevatorNotStow)
        .onTrue(V2_RedundancyCompositeCommands.setDynamicReefHeight(ReefState.L4, superstructure));
    operator
        .x()
        .and(elevatorNotStow)
        .onTrue(V2_RedundancyCompositeCommands.setDynamicReefHeight(ReefState.L3, superstructure));
    operator
        .b()
        .and(elevatorNotStow)
        .onTrue(V2_RedundancyCompositeCommands.setDynamicReefHeight(ReefState.L2, superstructure));
    operator
        .a()
        .and(elevatorNotStow)
        .onTrue(V2_RedundancyCompositeCommands.setDynamicReefHeight(ReefState.L1, superstructure));

    // Operator triggers
    operator
        .leftTrigger(0.5)
        .whileTrue(
            V2_RedundancyCompositeCommands.intakeCoralOperatorSequence(superstructure, intake))
        .onFalse(superstructure.runGoal(V2_RedundancySuperstructureStates.STOW_DOWN));
    operator
        .rightTrigger(0.5)
        .whileTrue(
            superstructure.override(
                () -> manipulator.setRollerGoal(ManipulatorRollerState.SCORE_CORAL), 0.4));

    // Operator bumpers
    operator.leftBumper().onTrue(Commands.runOnce(() -> RobotState.setReefPost(ReefPose.LEFT)));
    operator.rightBumper().onTrue(Commands.runOnce(() -> RobotState.setReefPost(ReefPose.RIGHT)));

    operator.dpadUp().onTrue(V2_RedundancyCompositeCommands.climb(superstructure, climber, drive));
    operator.dpadDown().whileTrue(climber.winchClimberManual());
    operator
        .dpadLeft()
        .whileTrue(superstructure.runGoal(V2_RedundancySuperstructureStates.PROCESSOR))
        .onFalse(
            superstructure
                .runActionWithTimeout(V2_RedundancySuperstructureStates.SCORE_PROCESSOR, 1)
                .finallyDo(() -> RobotState.setHasAlgae(false)));

    operator
        .dpadRight()
        .whileTrue(
            superstructure
                .override(() -> manipulator.setRollerGoal(ManipulatorRollerState.SCORE_ALGAE))
                .finallyDo(() -> RobotState.setHasAlgae(false)));
    operator.menu().whileTrue(superstructure.runGoal(V2_RedundancySuperstructureStates.BARGE));

    operator
        .view()
        .whileTrue(superstructure.runGoal(V2_RedundancySuperstructureStates.BARGE))
        .onFalse(
            superstructure
                .runActionWithTimeout(V2_RedundancySuperstructureStates.SCORE_BARGE, 0.1)
                .finallyDo(() -> RobotState.setHasAlgae(false)));

    // Misc
    operatorFunnelOverride
        .whileTrue(
            Commands.either(
                superstructure.runGoal(V2_RedundancySuperstructureStates.FUNNEL_CLOSE_WITH_STOW_UP),
                superstructure.runGoal(
                    V2_RedundancySuperstructureStates.FUNNEL_CLOSE_WITH_STOW_DOWN),
                () -> RobotState.isHasAlgae()))
        .onFalse(superstructure.runPreviousState());
  }

  /** Redundancy's three Limelights. Each sends its pose estimates to the field localizer. */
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
    AutonomousCommands.loadAutoTrajectories(drive);

    autoChooser.addCmd(
        "Drive FF Characterization", () -> DriveCommands.feedforwardCharacterization(drive));
    autoChooser.addCmd(
        "Wheel Radius Characterization", () -> DriveCommands.wheelRadiusCharacterization(drive));
    autoChooser.addCmd("Elevator Characterization", () -> Commands.sequence(superstructure.runGoal(V2_RedundancySuperstructureStates.OVERRIDE), elevator.sysIdRoutine()));
    autoChooser.addCmd("Funnel Characterization", () -> Commands.sequence(superstructure.runGoal(V2_RedundancySuperstructureStates.OVERRIDE), funnel.sysIdRoutine()));
    autoChooser.addCmd("Intake Characterization", () -> intake.sysIdRoutine(superstructure));
    autoChooser.addCmd(
        "Manipulator Characterization",
        () ->
            Commands.sequence(
                superstructure.runGoal(V2_RedundancySuperstructureStates.L3),
                manipulator.sysIdRoutine(superstructure)));
    // #student red-autos Add the 4-piece left auto to the chooser.
    autoChooser.addRoutine(
        "4 Piece Left",
        () ->
            AutonomousCommands.autoALeft(
                drive, intake, superstructure, vision.getCameras()));
    // #else
    // #endstudent
    autoChooser.addRoutine(
        "4 Piece Right",
        () ->
            AutonomousCommands.autoARight(
                drive, intake, superstructure, vision.getCameras()));

    autoChooser.addRoutine(
        "4 Piece Left Nashoba",
        () ->
            AutonomousCommands.autoALeftNashoba(
                drive, intake, superstructure, vision.getCameras()));

    autoChooser.addRoutine(
        "4 Piece Left D.A.V.E.",
        () ->
            AutonomousCommands.autoALeftDAVE(
                drive, intake, superstructure, vision.getCameras()));

    autoChooser.addRoutine(
        "3 Piece Left",
        () ->
            AutonomousCommands.autoCLeft(
                drive, intake, superstructure, vision.getCameras()));
    autoChooser.addRoutine(
        "3 Piece Left Push",
        () ->
            AutonomousCommands.autoCLeftPush(
                drive, intake, superstructure, vision.getCameras()));
    autoChooser.addRoutine(
        "3 Piece Right",
        () ->
            AutonomousCommands.autoCRight(
                drive, intake, superstructure, vision.getCameras()));
    autoChooser.addRoutine(
        "3 Piece Right Push",
        () ->
            AutonomousCommands.autoCRightPush(
                drive, intake, superstructure, vision.getCameras()));
    autoChooser.addRoutine(
        "2 Piece Left",
        () ->
            AutonomousCommands.autoBLeft(
                drive, intake, superstructure, vision.getCameras()));
    autoChooser.addRoutine(
        "2 Piece Right",
        () ->
            AutonomousCommands.autoBRight(
                drive, intake, superstructure, vision.getCameras()));
    autoChooser.addRoutine(
        "1 Piece Center",
        () ->
            AutonomousCommands.autoDCenter(drive, superstructure, vision.getCameras()));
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


    Logger.recordOutput(
        "Component Poses",
        V2_RedundancyMechanism3d.getPoses(
            elevator.getPositionMeters(),
            funnel.getAngle(),
            manipulator.getArmAngle(),
            intake.getExtension()));
  }

  @Override
  public Command getAutonomousCommand() {
    return autoChooser.selectedCommand();
  }
}
