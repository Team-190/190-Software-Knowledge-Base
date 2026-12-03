package first.robot.subsystems.v1_DoomSpiral.swank;

import static first.robot.subsystems.v1_DoomSpiral.swank.V1_DoomSpiralSwankConstants.SWANK_VOLTAGE;
import static first.robot.subsystems.v1_DoomSpiral.swank.V1_DoomSpiralSwankState.*;

import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.command2.Command;
import org.wpilib.command2.SubsystemBase;
import first.robot.FieldConstants;
import first.robot.subsystems.v1_DoomSpiral.V1_DoomSpiralRobotState;
import org.littletonrobotics.junction.AutoLogOutput;
import org.littletonrobotics.junction.Logger;

public class V1_DoomSpiralSwank extends SubsystemBase {
  private final V1_DoomSpiralSwankIO io;
  private final V1_DoomSpiralSwankIOInputsAutoLogged inputs;

  private double voltageGoal;

  @AutoLogOutput(key = "Swank/Current State")
  private V1_DoomSpiralSwankState currentState;

  public V1_DoomSpiralSwank(V1_DoomSpiralSwankIO io) {
    this.io = io;
    this.inputs = new V1_DoomSpiralSwankIOInputsAutoLogged();

    voltageGoal = 0;
    currentState = IDLE;

    setDefaultCommand(runOnce(() -> currentState = OPEN_LOOP_AUTO_ENABLE));
  }

  public void periodic() {
    io.updateInputs(inputs);
    Logger.processInputs("Swank", inputs);

    // #student swank-periodic Manual voltage in OPEN_LOOP_VOLTAGE_CONTROL; in OPEN_LOOP_AUTO_ENABLE only when on the bump at the right angle; nothing when IDLE.
    switch (currentState) {
      case OPEN_LOOP_VOLTAGE_CONTROL:
        io.setVoltage(voltageGoal);
        break;
      case OPEN_LOOP_AUTO_ENABLE:
        if (checkBumpPosition() && checkBumpAngle()) {
          io.setVoltage(getSwankVoltage());
        }
        break;
      case IDLE:
        break;
    }
    // #else
    // #endstudent
  }

  public Command setVoltage(double voltage) {
    // #student swank-commands While running: manual voltage control at this voltage.
    return run(
        () -> {
          currentState = OPEN_LOOP_VOLTAGE_CONTROL;
          voltageGoal = voltage;
        });
    // #else
    // return runOnce(() -> {});
    // #endstudent
  }

  public Command stop() {
    // #student swank-commands While running: IDLE, voltage 0.
    return run(
        () -> {
          currentState = IDLE;
          voltageGoal = 0;
        });
    // #else
    // return runOnce(() -> {});
    // #endstudent
  }

  @AutoLogOutput(key = "Swank/BumpAngle")
  public boolean checkBumpAngle() {
    // #student swank-bump-angle Is the robot facing roughly sideways (within 30° of +90° or -90°)?

    boolean frontCheck =
        Math.abs(
                V1_DoomSpiralRobotState.getHeading()
                    .relativeTo(new Rotation2d(Math.PI / 2))
                    .getRadians())
            < Math.PI / 6;
    boolean backCheck =
        Math.abs(
                V1_DoomSpiralRobotState.getHeading()
                    .relativeTo(new Rotation2d(-Math.PI / 2))
                    .getRadians())
            < Math.PI / 6;

    return (frontCheck && backCheck);
    // #else
    // return false;
    // #endstudent
  }

  @AutoLogOutput(key = "Swank/BumpPosition")
  public boolean checkBumpPosition() {
    // #student swank-bump-position Is the robot in a bump zone (between the start/end lines of the left or right bump) and near a hub line?
    boolean withinLeftBumpStart =
        V1_DoomSpiralRobotState.getGlobalPose().getY()
            < FieldConstants.LinesHorizontal.leftBumpStart;
    boolean withinLeftBumpEnd =
        V1_DoomSpiralRobotState.getGlobalPose().getY() > FieldConstants.LinesHorizontal.leftBumpEnd;
    boolean withinRightBumpStart =
        V1_DoomSpiralRobotState.getGlobalPose().getY()
            < FieldConstants.LinesHorizontal.rightBumpStart;
    boolean withinRightBumpEnd =
        V1_DoomSpiralRobotState.getGlobalPose().getY()
            > FieldConstants.LinesHorizontal.rightBumpEnd;
    boolean withinRange =
        (Math.abs(
                    V1_DoomSpiralRobotState.getGlobalPose().getX()
                        - FieldConstants.LinesVertical.hubCenter)
                < 1
            || Math.abs(
                    V1_DoomSpiralRobotState.getGlobalPose().getY()
                        - FieldConstants.LinesVertical.oppHubCenter)
                < 1);

    return ((withinLeftBumpStart && withinLeftBumpEnd)
        || (withinRightBumpStart && withinRightBumpEnd) && withinRange);
    // #else
    // return false;
    // #endstudent
  }

  public double getSwankVoltage() {
    // #student swank-voltage Which way to push: depends on which way the robot is turned and which side of the hub it is on (both flip on the opponent half).
    boolean isTurnedLeft = V1_DoomSpiralRobotState.getHeading().getRadians() > Math.PI / 2;
    boolean onOpponentSide =
        V1_DoomSpiralRobotState.getGlobalPose().getX() > FieldConstants.LinesVertical.center;
    boolean isRobotSideLeft =
        V1_DoomSpiralRobotState.getGlobalPose().getX() < FieldConstants.LinesVertical.hubCenter;
    if (onOpponentSide) {
      isTurnedLeft = !isTurnedLeft;
      isRobotSideLeft =
          V1_DoomSpiralRobotState.getGlobalPose().getX()
              < FieldConstants.LinesVertical.oppHubCenter;
    }
    if (isRobotSideLeft ^ isTurnedLeft) {
      return -SWANK_VOLTAGE;
    } else {
      return SWANK_VOLTAGE;
    }
    // #else
    // return 0.0;
    // #endstudent
  }
}
