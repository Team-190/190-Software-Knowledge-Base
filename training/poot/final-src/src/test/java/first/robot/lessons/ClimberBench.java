package first.robot.lessons;

import first.robot.subsystems.v3_Poot.climber.V3_PootClimber;
import first.robot.subsystems.v3_Poot.climber.V3_PootClimberIO;
import org.wpilib.command2.Command;
import org.wpilib.command2.CommandScheduler;

/** Poot's climber on a pretend winch that turns 0.5 rad per loop per volt. */
final class ClimberBench {
  static final class Winch implements V3_PootClimberIO {
    double radians;
    double volts;
    double lowestVolts;

    @Override
    public void updateInputs(V3_PootClimberIOInputs inputs) {
      radians += volts * 0.5;
      inputs.deploymentPositionRadians = radians;
      inputs.deploymentAppliedVolts = volts;
    }

    @Override
    public void setDeploymentVoltage(double v) {
      volts = v;
      lowestVolts = Math.min(lowestVolts, v);
    }
  }

  final Winch winch = new Winch();
  final Fakes.Roller roller = new Fakes.Roller();
  final V3_PootClimber climber = new V3_PootClimber(winch, roller);

  ClimberBench() {
    CommandScheduler.getInstance().unregisterSubsystem(climber);
  }

  void loop() {
    climber.periodic();
  }

  /** Runs {@code command} a loop at a time (the climber's periodic first) until it ends; returns the loops it took, or -1 if it didn't end. */
  int run(Command command, int maxLoops) {
    command.initialize();
    for (int i = 0; i < maxLoops; i++) {
      loop();
      command.execute();
      if (command.isFinished()) {
        command.end(false);
        loop();
        return i + 1;
      }
    }
    command.end(true);
    loop();
    return -1;
  }
}
