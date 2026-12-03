package first.robot.util;

import java.util.function.BooleanSupplier;
import org.wpilib.command2.Command;
import org.wpilib.command2.CommandScheduler;

/**
 * Runs {@code onTrue} while the condition is true and {@code onFalse} while it's false, switching
 * back and forth as often as the condition changes. WPILib's {@code Commands.either} checks the
 * condition only once, when it starts. 190's code uses the version from Mechanical Advantage (6328);
 * this is the same idea, trimmed down.
 */
public class ContinuousConditionalCommand extends Command {
  private final Command onTrue;
  private final Command onFalse;
  private final BooleanSupplier condition;
  private Command selected;

  public ContinuousConditionalCommand(Command onTrue, Command onFalse, BooleanSupplier condition) {
    this.onTrue = onTrue;
    this.onFalse = onFalse;
    this.condition = condition;
    // These two now belong to this command; the scheduler won't let them be scheduled elsewhere.
    CommandScheduler.getInstance().registerComposedCommands(onTrue, onFalse);
    addRequirements(onTrue.getRequirements());
    addRequirements(onFalse.getRequirements());
  }

  // #region switching
  @Override
  public void initialize() {
    selected = condition.getAsBoolean() ? onTrue : onFalse;
    selected.initialize();
  }

  @Override
  public void execute() {
    Command shouldRun = condition.getAsBoolean() ? onTrue : onFalse;
    if (shouldRun != selected) {
      selected.end(true); // interrupt the old one...
      selected = shouldRun;
      selected.initialize(); // ...and start the new one from the top
    }
    selected.execute();
  }
  // #endregion

  @Override
  public void end(boolean interrupted) {
    selected.end(interrupted);
  }

  @Override
  public boolean isFinished() {
    return selected.isFinished();
  }
}
