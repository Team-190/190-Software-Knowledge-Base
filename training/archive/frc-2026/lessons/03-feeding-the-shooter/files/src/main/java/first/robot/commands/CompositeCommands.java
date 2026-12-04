package first.robot.commands;

import first.robot.subsystems.shooter.ShotCalculator.ShotParameters;
import first.robot.subsystems.shooter.Shooter;
import first.robot.subsystems.spindexer.Spindexer;
import first.robot.subsystems.turret.Turret;
import first.robot.util.ContinuousConditionalCommand;
import java.util.function.Supplier;
import org.wpilib.command2.Command;
import org.wpilib.command2.Commands;

/** Commands that coordinate several subsystems, like 2k26's V1_DoomSpiralCompositeCommands. */
public final class CompositeCommands {
  private CompositeCommands() {}

  // #region score
  /**
   * Spin up and track the shot. Whenever the shooter is ready and the turret is on target, feed;
   * the rest of the time, agitate. Runs until interrupted (release the trigger).
   */
  public static Command score(Shooter shooter, Turret turret, Spindexer spindexer, Supplier<ShotParameters> shot) {
    return Commands.parallel(
            shooter.track(shot),
            new ContinuousConditionalCommand(
                spindexer.feed(), spindexer.agitate(), () -> shooter.isReady() && turret.atGoal()))
        .withName("Score");
  }
  // #endregion
}
