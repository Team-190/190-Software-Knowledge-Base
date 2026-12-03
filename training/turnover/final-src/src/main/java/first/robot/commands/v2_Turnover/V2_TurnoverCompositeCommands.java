package first.robot.commands.v2_Turnover;

import org.wpilib.driverstation.RobotState;
import static org.wpilib.units.Units.Volts;

import org.wpilib.command2.Command;
import org.wpilib.command2.Commands;
import edu.wpi.team190.gompeilib.core.utility.phoenix.GainSlot;
import first.robot.subsystems.shared.climber.Climber;
import first.robot.subsystems.shared.climber.ClimberConstants.ClimberGoal;
import first.robot.subsystems.shared.intake.Intake;
import first.robot.subsystems.v2_Turnover.V2_TurnoverRobotState;
import first.robot.subsystems.v2_Turnover.clopper.V2_TurnoverClopper;
import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShooter;
import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShooterConstants.ShooterGoal;
import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShotCalculator;
import first.robot.util.command.ContinuousConditionalCommand;
import java.util.function.BooleanSupplier;
import org.littletonrobotics.junction.Logger;

public class V2_TurnoverCompositeCommands {

  public static Command hold(V2_TurnoverClopper clopper, V2_TurnoverShooter shooter) {
    // #student composite-hold Hold fuel: stop the tunnel and roller floor, idle the clopper, stow the shooter, and clear the shot calculator, all at once.
    return Commands.parallel(
        clopper.stopBallTunnel(),
        clopper.stopRollerFloor(),
        clopper.idle(),
        shooter.setGoal(() -> ShooterGoal.STOW),
        Commands.runOnce(V2_TurnoverShotCalculator::clear));
    // #else
    // return Commands.none();
    // #endstudent
  }

  public static Command holdAndIntake(
      V2_TurnoverClopper clopper, V2_TurnoverShooter shooter, Intake intake) {
    // #student composite-hold-and-intake Like hold, but also: shooter IDLE then stop everything, linkage voltage 0, and run the intake rollers at 8 V.
    return Commands.parallel(
        clopper.stopBallTunnel(),
        clopper.stopRollerFloor(),
        clopper.idle(),
        Commands.sequence(shooter.setGoal(ShooterGoal.IDLE), shooter.stopAll()),
        intake.setLinkageVoltage(0),
        intake.setOverrideRollerVoltage(8),
        Commands.runOnce(V2_TurnoverShotCalculator::clear));
    // #else
    // return Commands.none();
    // #endstudent
  }

  private static boolean toggleShouldHold = false;

  public static Command toggleHold(
      V2_TurnoverClopper clopper, V2_TurnoverShooter shooter, BooleanSupplier invert) {
    return Commands.either(
            hold(clopper, shooter),
            scoreOrFeedCommand(shooter, clopper, invert),
            () -> toggleShouldHold)
        .beforeStarting(
            () -> {
              toggleShouldHold = !toggleShouldHold;
              Logger.recordOutput("Toggle hold", toggleShouldHold);
            });
  }

  // #region score-or-feed
  public static Command scoreOrFeedCommand(
      V2_TurnoverShooter shooter, V2_TurnoverClopper clopper, BooleanSupplier invert) {
    // #student composite-score-or-feed Shooter goal SCORE in the alliance zone, FEED outside it (swapped when invert is held), while running the hopper when ready.
    return Commands.parallel(
        shooter.setGoal(
            () ->
                invert.getAsBoolean()
                    ? (V2_TurnoverRobotState.isInAllianceZone()
                        ? ShooterGoal.FEED
                        : ShooterGoal.SCORE)
                    : (V2_TurnoverRobotState.isInAllianceZone()
                        ? ShooterGoal.SCORE
                        : ShooterGoal.FEED)),
        runHopperWhenReady(shooter, clopper));
    // #else
    // return Commands.none();
    // #endstudent
  }
  // #endregion

  public static Command fixedShotCommand(
      V2_TurnoverShooter shooter,
      V2_TurnoverClopper clopper,
      V2_TurnoverRobotState.FixedShots fixedShot) {
    // #student composite-fixed-shot Clear the shot calculator, run the fixed shot, and run the hopper when ready.
    return Commands.parallel(
        Commands.runOnce(V2_TurnoverShotCalculator::clear),
        shooter.runFixedShot(fixedShot),
        runHopperWhenReady(shooter, clopper));
    // #else
    // return Commands.none();
    // #endstudent
  }

  // #region run-hopper
  public static Command runHopperWhenReady(V2_TurnoverShooter shooter, V2_TurnoverClopper clopper) {
    // #student composite-run-hopper Feed only when allowed and the shooter is ready. If allowed but not ready, stop feeding and push the side rollers back (-5 V). If not allowed, stop.
    return new ContinuousConditionalCommand(
        clopper.feedShooterRollerFloor().alongWith(clopper.feedShooterBallTunnel(), clopper.idle()),
        new ContinuousConditionalCommand(
            clopper
                .setOverrideBallsToWallVoltage(Volts.of(-5))
                .alongWith(clopper.stopBallTunnel(), clopper.stopRollerFloor()),
            clopper.stopBallTunnel().alongWith(clopper.stopRollerFloor(), clopper.idle()),
            () -> !V2_TurnoverRobotState.isProhibitShot() && !shooter.atGoal()),
        () -> !V2_TurnoverRobotState.isProhibitShot() && shooter.atGoal());
    // #else
    // return Commands.none();
    // #endstudent
  }
  // #endregion

  public static Command deployClimber(Intake intake, Climber climber) {
    return Commands.sequence(
        intake.stow(),
        Commands.parallel(
            Commands.sequence(intake.stopCollect()),
            climber.setPositionGoal(ClimberGoal.L1_POSITION_GOAL.getPosition(), GainSlot.ZERO)));
  }

  public static Command unClimbPostAuto(Intake intake, Climber climber) {
    return Commands.parallel(
        intake.stow(), climber.setPositionGoal(ClimberGoal.UNCLIMB.getPosition(), GainSlot.ZERO));
  }
}
