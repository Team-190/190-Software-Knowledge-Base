package first.robot.lessons;

import first.robot.subsystems.shared.climber.Climber;
import first.robot.subsystems.shared.climber.ClimberConstants;
import first.robot.subsystems.shared.climber.ClimberIO;
import org.wpilib.command2.Command;
import org.wpilib.command2.CommandScheduler;
import org.wpilib.simulation.SimHooks;

/** The shared climber on a pretend winch (turns 0.5 rad per loop per volt) and switches. */
final class ClimberBench {
  static final class Winch implements ClimberIO {
    double radians;
    double volts;
    double highestVolts;
    boolean one;
    boolean two;

    @Override
    public void updateInputs(ClimberIOInputs inputs) {
      radians += volts * 0.5;
      inputs.positionRadians = radians;
      inputs.appliedVolts = volts;
      inputs.redundantSwitchOne = one;
      inputs.redundantSwitchTwo = two;
    }

    @Override
    public void setVoltage(double v) {
      volts = v;
      highestVolts = Math.max(highestVolts, v);
    }

    @Override
    public boolean isClimbed() {
      return radians >= ClimberConstants.CLIMBER_CLIMBED_RADIANS;
    }
  }

  final Winch winch = new Winch();
  final Climber climber = new Climber(winch);

  ClimberBench() {
    CommandScheduler.getInstance().unregisterSubsystem(climber);
  }

  void loop() {
    SimHooks.stepTiming(0.02);
    climber.periodic();
  }

  /** Runs {@code command} a loop at a time until it ends; returns the loops it took, or -1. */
  int run(Command command, int maxLoops) {
    command.initialize();
    for (int i = 0; i < maxLoops; i++) {
      loop();
      command.execute();
      if (command.isFinished()) {
        command.end(false);
        return i + 1;
      }
    }
    command.end(true);
    return -1;
  }
}
