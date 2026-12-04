package first.robot.subsystems.v3_Poot;

import first.robot.Constants;
import first.robot.Constants.Mode;
import first.robot.FieldConstants.Reef.ReefPose;
import first.robot.FieldConstants.Reef.ReefState;
import first.robot.RobotContainer;
import first.robot.RobotState;
import first.robot.commands.AutonomousCommands;
import first.robot.commands.CompositeCommands.SharedCommands;
import first.robot.commands.CompositeCommands.V3_PootCompositeCommands;
import first.robot.commands.DriveCommands;
import edu.wpi.team190.gompeilib.core.io.components.inertial.GyroIO;
import edu.wpi.team190.gompeilib.core.io.components.inertial.GyroIOPigeon2;
import edu.wpi.team190.gompeilib.subsystems.drivebases.swervedrive.SwerveModuleIO;
import edu.wpi.team190.gompeilib.subsystems.drivebases.swervedrive.SwerveModuleIOSim;
import edu.wpi.team190.gompeilib.subsystems.drivebases.swervedrive.SwerveModuleIOTalonFX;
import first.robot.subsystems.shared.drive.Drive;
import first.robot.subsystems.shared.drive.DriveConstants;
import edu.wpi.team190.gompeilib.subsystems.arm.ArmIO;
import edu.wpi.team190.gompeilib.subsystems.arm.ArmIOSim;
import edu.wpi.team190.gompeilib.subsystems.arm.ArmIOTalonFX;
import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRollerIO;
import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRollerIOSim;
import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRollerIOTalonFX;
import first.robot.subsystems.v3_Poot.climber.V3_PootClimberConstants;
import first.robot.subsystems.v3_Poot.superstructure.intake.*;
import first.robot.subsystems.v3_Poot.superstructure.manipulator.*;
import edu.wpi.team190.gompeilib.subsystems.extension.ExtensionIO;
import edu.wpi.team190.gompeilib.subsystems.extension.ExtensionIOSim;
import edu.wpi.team190.gompeilib.subsystems.extension.ExtensionIOTalonFX;
import first.robot.subsystems.shared.elevator.Elevator;
import first.robot.subsystems.shared.elevator.ElevatorConstants;

import first.robot.subsystems.shared.elevator.ElevatorConstants.ElevatorPositions;
import edu.wpi.team190.gompeilib.subsystems.vision.Vision;
import edu.wpi.team190.gompeilib.subsystems.vision.camera.Camera;
import edu.wpi.team190.gompeilib.subsystems.vision.camera.CameraGompeiVision;
import edu.wpi.team190.gompeilib.subsystems.vision.io.CameraIOGompeiVision;
import first.robot.subsystems.shared.vision.VisionConstants;
import java.util.List;
import first.robot.subsystems.v3_Poot.climber.V3_PootClimber;
import first.robot.subsystems.v3_Poot.climber.V3_PootClimberIO;
import first.robot.subsystems.v3_Poot.climber.V3_PootClimberIOSim;
import first.robot.subsystems.v3_Poot.climber.V3_PootClimberIOTalonFX;
import first.robot.subsystems.v3_Poot.leds.V3_PootLEDs;
import first.robot.subsystems.v3_Poot.superstructure.V3_PootSuperstructure;
import first.robot.subsystems.v3_Poot.superstructure.V3_PootSuperstructureStates;
import first.robot.subsystems.v3_Poot.superstructure.intake.V3_PootIntake;
import first.robot.subsystems.v3_Poot.superstructure.intake.V3_PootIntakeConstants.IntakePivotState;
import first.robot.subsystems.v3_Poot.superstructure.manipulator.V3_PootManipulator;
import first.robot.subsystems.v3_Poot.superstructure.manipulator.V3_PootManipulatorConstants.ManipulatorRollerState;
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
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.networktables.NetworkTablesJNI;
import org.wpilib.tunable.Tunables;

public class V3_PootRobotContainer implements RobotContainer {
  // Subsystems
  private Drive drive;
  private Elevator elevator;
  private V3_PootIntake intake;
  private V3_PootManipulator manipulator;
  private V3_PootSuperstructure superstructure;
  private V3_PootClimber climber;
  private V3_PootLEDs leds;
  private Vision vision;

  // Controller
  private static final CommandXboxController driver =
      ControllerUtil.withoutDeadband(new CommandXboxController(0));
  private static final CommandXboxController operator =
      ControllerUtil.withoutDeadband(new CommandXboxController(1));

  // Auto chooser
  private final ChoreoChooser autoChooser = new ChoreoChooser();

  public V3_PootRobotContainer() {

    if (Constants.getMode() != Mode.REPLAY) {
      switch (Constants.ROBOT) {
        case V3_POOT:
          drive =
              new Drive(
                  new GyroIOPigeon2(DriveConstants.DRIVE_CONSTANTS, timestamp -> {}),
                  new SwerveModuleIOTalonFX(
                      DriveConstants.DRIVE_CONSTANTS, DriveConstants.DRIVE_CONFIG.frontLeft()),
                  new SwerveModuleIOTalonFX(
                      DriveConstants.DRIVE_CONSTANTS, DriveConstants.DRIVE_CONFIG.frontRight()),
                  new SwerveModuleIOTalonFX(
                      DriveConstants.DRIVE_CONSTANTS, DriveConstants.DRIVE_CONFIG.backLeft()),
                  new SwerveModuleIOTalonFX(
                      DriveConstants.DRIVE_CONSTANTS, DriveConstants.DRIVE_CONFIG.backRight()));
          elevator = new Elevator(new ExtensionIOTalonFX(ElevatorConstants.ELEVATOR_CONSTANTS));
          intake = new V3_PootIntake(
                  new ArmIOTalonFX(V3_PootIntakeConstants.PIVOT_CONSTANTS),
                  new GenericRollerIOTalonFX(V3_PootIntakeConstants.INNER_ROLLER_CONSTANTS),
                  new GenericRollerIOTalonFX(V3_PootIntakeConstants.OUTER_ROLLER_CONSTANTS),
                  new V3_PootIntakeSensorIOCANrange());
          manipulator = new V3_PootManipulator(
                  new ArmIOTalonFX(V3_PootManipulatorConstants.ARM_CONSTANTS),
                  new GenericRollerIOTalonFX(V3_PootManipulatorConstants.ROLLER_CONSTANTS),
                  new V3_PootManipulatorSensorIOCANrange());
          climber = new V3_PootClimber(
                  new V3_PootClimberIOTalonFX(),
                  new GenericRollerIOTalonFX(V3_PootClimberConstants.ROLLER_CONSTANTS));
          superstructure = new V3_PootSuperstructure(elevator, intake, manipulator);
          leds = new V3_PootLEDs();
          vision = new Vision(RobotState.FIELD, pootCameras());
          break;
        case V3_POOT_SIM:
          drive =
              new Drive(
                  new GyroIO() {},
                  new SwerveModuleIOSim(
                      DriveConstants.DRIVE_CONSTANTS, DriveConstants.DRIVE_CONFIG.frontLeft()),
                  new SwerveModuleIOSim(
                      DriveConstants.DRIVE_CONSTANTS, DriveConstants.DRIVE_CONFIG.frontRight()),
                  new SwerveModuleIOSim(
                      DriveConstants.DRIVE_CONSTANTS, DriveConstants.DRIVE_CONFIG.backLeft()),
                  new SwerveModuleIOSim(
                      DriveConstants.DRIVE_CONSTANTS, DriveConstants.DRIVE_CONFIG.backRight()));
          elevator = new Elevator(new ExtensionIOSim(ElevatorConstants.ELEVATOR_CONSTANTS));
          intake = new V3_PootIntake(
                  new ArmIOSim(V3_PootIntakeConstants.PIVOT_CONSTANTS),
                  new GenericRollerIOSim(V3_PootIntakeConstants.INNER_ROLLER_CONSTANTS),
                  new GenericRollerIOSim(V3_PootIntakeConstants.OUTER_ROLLER_CONSTANTS),
                  new V3_PootIntakeSensorIO() {});
          manipulator = new V3_PootManipulator(
                  new V3_PootManipulatorArmIOSim(V3_PootManipulatorConstants.ARM_CONSTANTS),
                  new GenericRollerIOSim(V3_PootManipulatorConstants.ROLLER_CONSTANTS),
                  new V3_PootManipulatorSensorIO() {});
          climber = new V3_PootClimber(
                  new V3_PootClimberIOSim(), new GenericRollerIOSim(V3_PootClimberConstants.ROLLER_CONSTANTS));
          superstructure = new V3_PootSuperstructure(elevator, intake, manipulator);
          leds = new V3_PootLEDs();
          vision = new Vision(RobotState.FIELD, pootCameras());
          break;
        default:
          break;
      }
    }

    if (vision == null) {
      vision = new Vision(RobotState.FIELD);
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
    if (intake == null) {
      intake = new V3_PootIntake(
              new ArmIO() {},
              new GenericRollerIO() {},
              new GenericRollerIO() {},
              new V3_PootIntakeSensorIO() {});
    }
    if (manipulator == null) {
      manipulator = new V3_PootManipulator(
              new ArmIO() {}, new GenericRollerIO() {}, new V3_PootManipulatorSensorIO() {});
    }
    if (climber == null) {
      climber = new V3_PootClimber(new V3_PootClimberIO() {}, new GenericRollerIO() {});
    }
    if (leds == null) {
      leds = new V3_PootLEDs();
    }
    if (superstructure == null) {
      superstructure = new V3_PootSuperstructure(elevator, intake, manipulator);
    }


    configureButtonBindings();
    configureAutos();
  }

  /**
   * Configure the button bindings for the robot. This method is called in the constructor and is
   * responsible for setting up the default commands for each button on the controllers.
   */
  private void configureButtonBindings() {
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
    drive.setDefaultCommand(
        DriveCommands.joystickDrive(
            drive,
            () -> -driver.getLeftY(),
            () -> -driver.getLeftX(),
            () -> -driver.getRightX(),
            () -> false,
            () -> false,
            driver.dpadRight()));

    driver.dpadDown().onTrue(SharedCommands.resetHeading(drive));

    driver.y().and(elevatorStow).onTrue(SharedCommands.setStaticReefHeight(ReefState.L4));
    driver.x().and(elevatorStow).onTrue(SharedCommands.setStaticReefHeight(ReefState.L3));
    driver.b().and(elevatorStow).onTrue(SharedCommands.setStaticReefHeight(ReefState.L2));
    driver.a().and(elevatorStow).onTrue(SharedCommands.setStaticReefHeight(ReefState.L1));

    driver
        .y()
        .and(elevatorNotStow)
        .onTrue(V3_PootCompositeCommands.setDynamicReefHeight(ReefState.L4, superstructure));
    driver
        .x()
        .and(elevatorNotStow)
        .onTrue(V3_PootCompositeCommands.setDynamicReefHeight(ReefState.L3, superstructure));
    driver
        .b()
        .and(elevatorNotStow)
        .onTrue(V3_PootCompositeCommands.setDynamicReefHeight(ReefState.L2, superstructure));
    driver
        .a()
        .and(elevatorNotStow)
        .onTrue(V3_PootCompositeCommands.setDynamicReefHeight(ReefState.L1, superstructure));

    driver
        .rightTrigger(0.5)
        .whileTrue(V3_PootCompositeCommands.optimalAutoScoreCoralSequence(drive, superstructure));
    driver
        // #student poot-bindings-intake Hold the left trigger to intake coral; on release, finish the handoff.
        .leftTrigger(0.5)
        .whileTrue(
            V3_PootCompositeCommands.intakeCoralDriverSequence(superstructure, intake, manipulator))
        .onFalse(
            V3_PootCompositeCommands.postIntakeCoralSequence(superstructure, intake, manipulator));
        // #else
        // .leftTrigger(0.5);
        // #endstudent

    driver
        .leftBumper()
        .whileTrue(V3_PootCompositeCommands.intakeAlgaeFloor(superstructure, manipulator))
        .onFalse(
            Commands.either(
                superstructure.runGoal(V3_PootSuperstructureStates.STOW_UP),
                superstructure.runGoal(V3_PootSuperstructureStates.STOW_DOWN),
                () -> RobotState.isHasAlgae()));
    driver.rightBumper().onTrue(Commands.runOnce(() -> RobotState.toggleReefPost()));

    driver.dpadUp().onTrue(superstructure.setPosition());
    driver.dpadDown().onTrue(SharedCommands.resetHeading(drive));
    // driver.dpadLeft().onTrue(DriveCommands.inchMovement(drive, -0.5, .07));

    driver
        .leftStick()
        .onTrue(V3_PootCompositeCommands.optimalAutoScoreCoralSequence(drive, superstructure));

    driver
        .view()
        .whileTrue(V3_PootCompositeCommands.intakeAlgaeFromReef(drive, superstructure))
        .whileFalse(V3_PootCompositeCommands.postIntakeAlgaeFromReef(drive, superstructure));

    driver
        .menu()
        .whileTrue(
            V3_PootCompositeCommands.dropAlgae(
                drive,
                elevator,
                manipulator,
                intake,
                superstructure,
                () -> RobotState.getReefAlignData().algaeIntakeHeight()));

    operator.y().onTrue(SharedCommands.setStaticReefHeight(ReefState.L4));
    operator.x().onTrue(SharedCommands.setStaticReefHeight(ReefState.L3));
    operator.b().onTrue(SharedCommands.setStaticReefHeight(ReefState.L2));
    operator.a().onTrue(SharedCommands.setStaticReefHeight(ReefState.L1));

    operator
        .y()
        .and(elevatorNotStow)
        .onTrue(V3_PootCompositeCommands.setDynamicReefHeight(ReefState.L4, superstructure));
    operator
        .x()
        .and(elevatorNotStow)
        .onTrue(V3_PootCompositeCommands.setDynamicReefHeight(ReefState.L3, superstructure));
    operator
        .b()
        .and(elevatorNotStow)
        .onTrue(V3_PootCompositeCommands.setDynamicReefHeight(ReefState.L2, superstructure));
    operator
        .a()
        .and(elevatorNotStow)
        .onTrue(V3_PootCompositeCommands.setDynamicReefHeight(ReefState.L1, superstructure));

    operator
        .rightTrigger(0.5)
        .whileTrue(
            superstructure.override(
                () -> manipulator.setRollerGoal(ManipulatorRollerState.SCORE_CORAL), 0.4));

    operator.leftBumper().onTrue(Commands.runOnce(() -> RobotState.setReefPost(ReefPose.LEFT)));
    operator.rightBumper().onTrue(Commands.runOnce(() -> RobotState.setReefPost(ReefPose.RIGHT)));

    operator
        .dpadUp()
        .onTrue(
            Commands.sequence(
                Commands.runOnce(() -> manipulator.setArmGoal(Rotation2d.fromDegrees(90))),
                Commands.runOnce(() -> elevator.setPosition(() -> ReefState.HANDOFF)),
                Commands.runOnce(() -> intake.setPivotGoal(IntakePivotState.L1)),
                climber.releaseClimber()));
    operator
        .dpadDown()
        .whileTrue(
            Commands.sequence(
                Commands.runOnce(() -> RobotState.setClimberReady(false)),
                Commands.runOnce(() -> elevator.setPosition(() -> ReefState.STOW)),
                climber.winchClimber()));
    operator
        .dpadLeft()
        .whileTrue(superstructure.runGoal(V3_PootSuperstructureStates.PROCESSOR))
        .onFalse(
            superstructure
                .runActionWithTimeout(V3_PootSuperstructureStates.PROCESSOR_SCORE, 1)
                .finallyDo(() -> RobotState.setHasAlgae(false)));

    operator.menu().whileTrue(superstructure.runGoal(V3_PootSuperstructureStates.BARGE));

    operator.view().onTrue(V3_PootCompositeCommands.optimalScoreBarge(superstructure));

    Trigger trigger = driver.dpadLeft();
    Trigger trigger2 = driver.dpadRight();

    trigger.onTrue(superstructure.everythingsFucked(trigger2));
  }

  /**
   * One GompeiLib camera per GompeiVision coprocessor. Each sends its full-field pose estimates to
   * the field localizer and its single-tag tx/ty sightings to the reef localizer.
   */
  private static Camera[] pootCameras() {
    // #student poot-cameras Build a CameraGompeiVision for each camera config, wired to both RobotState localizers.
    return VisionConstants.POOT_CAMERAS.stream()
        .map(
            config ->
                (Camera)
                    new CameraGompeiVision(
                        new CameraIOGompeiVision(config),
                        config,
                        RobotState.FIELD,
                        VisionConstants.FIELD_BORDER_MARGIN,
                        RobotState::getRobotPoseField,
                        List.of(RobotState::addFieldLocalizerVisionMeasurements),
                        List.of(
                            observations ->
                                RobotState.addReefLocalizerTxTyObservations(observations, config))))
        .toArray(Camera[]::new);
    // #else
    // return new Camera[0];
    // #endstudent
  }

  private void configureAutos() {
    autoChooser.addCmd(
        "Drive FF Characterization", () -> DriveCommands.feedforwardCharacterization(drive));
    autoChooser.addCmd(
        "Wheel Radius Characterization", () -> DriveCommands.wheelRadiusCharacterization(drive));
    // #student poot-autos Add the 4-piece right auto ("4 Piece Right Early Madtown") to the chooser.
    autoChooser.addRoutine(
        "4 Piece Right Early Madtown",
        () -> AutonomousCommands.autoERight(drive, superstructure, intake, manipulator));
    // #else
    // #endstudent
    autoChooser.addRoutine(
        "4 Piece Right Late Madtown",
        () -> AutonomousCommands.autoERightBack(drive, superstructure, intake, manipulator));
    autoChooser.addRoutine(
        "4 Piece Left Early Madtown",
        () -> AutonomousCommands.autoELeft(drive, superstructure, intake, manipulator));
    autoChooser.addRoutine(
        "4 Piece Left Late Madtown",
        () -> AutonomousCommands.autoELeftBack(drive, superstructure, intake, manipulator));
    autoChooser.addRoutine(
        "Algae", () -> AutonomousCommands.autoFLeft(drive, superstructure, intake, manipulator));
    autoChooser.addRoutine(
        "1 piece do nothing",
        () -> AutonomousCommands.autoFLeftMinimal(drive, superstructure, intake, manipulator));
    Tunables.publish("Autonomous Modes", autoChooser);
  }

  /**
   * Periodic function for the robot. This function is called every 20ms, and is responsible for
   * updating the robot's state and logging relevant data.
   */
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
        V3_PootMechanism3d.getPoses(
            elevator.getPositionMeters(), intake.getPivotAngle(), manipulator.getArmAngle()));
  }

  /**
   * Returns the autonomous command for the robot. This command will be scheduled for the entire
   * autonomous period.
   *
   * @return the autonomous command for the robot
   */
  @Override
  public Command getAutonomousCommand() {
    return autoChooser.selectedCommand();
  }
}
