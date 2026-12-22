package first.robot.lessons;

import static org.wpilib.units.Units.Meters;
import static org.wpilib.units.Units.Volts;

import edu.wpi.team190.gompeilib.subsystems.extension.ExtensionIO;
import first.robot.RobotState;
import first.robot.subsystems.v2_Redundancy.superstructure.intake.V2_RedundancyIntake;
import first.robot.subsystems.v2_Redundancy.superstructure.manipulator.V2_RedundancyManipulator;
import first.robot.subsystems.v2_Redundancy.superstructure.manipulator.V2_RedundancyManipulatorRollerIO;
import org.wpilib.command2.Command;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.simulation.SimHooks;
import org.wpilib.units.measure.Distance;
import org.wpilib.units.measure.Voltage;

/** Redundancy's intake and manipulator on pretend motors. */
final class RedBench {
  /** The intake slide's motor. Moves 0.01 m per loop per volt when driven open loop. */
  static final class Slide implements ExtensionIO {
    double meters;
    Double goalMeters;
    Double volts;
    double torqueAmps;
    Distance seededTo;
    /** How far it moves toward a position goal each loop. */
    double metersPerLoop;

    @Override
    public void updateInputs(ExtensionIOInputs inputs) {
      if (volts != null) meters += volts * 0.01;
      if (goalMeters != null && metersPerLoop > 0) {
        double error = goalMeters - meters;
        meters += Math.copySign(Math.min(Math.abs(error), metersPerLoop), error);
      }
      inputs.position = Meters.of(meters);
      inputs.torqueCurrentAmps = new double[] {torqueAmps};
    }

    @Override
    public void setPositionGoal(Distance goal) {
      goalMeters = goal.in(Meters);
      volts = null;
    }

    @Override
    public void setVoltageGoal(Voltage v) {
      volts = v.in(Volts);
      goalMeters = null;
    }

    @Override
    public void setPosition(Distance p) {
      meters = p.in(Meters);
      seededTo = p;
    }

    @Override
    public boolean atPositionGoal(Distance reference) {
      return Math.abs(meters - reference.in(Meters)) <= 0.01;
    }
  }

  static final class ManipulatorRoller implements V2_RedundancyManipulatorRollerIO {
    double velocity;
    double acceleration;
    double torqueAmps;
    double volts;

    @Override
    public void updateInputs(V2_RedundancyManipulatorRollerIOInputs inputs) {
      inputs.velocityRadiansPerSecond = velocity;
      inputs.accelerationRadiansPerSecondSquared = acceleration;
      inputs.torqueCurrentAmps = torqueAmps;
      inputs.appliedVolts = volts;
    }

    @Override
    public void setVoltage(double v) {
      volts = v;
    }
  }

  final Slide slide = new Slide();
  final Fakes.Roller intakeRoller = new Fakes.Roller();
  final V2_RedundancyIntake intake = new V2_RedundancyIntake(slide, intakeRoller);

  final Fakes.Arm arm = new Fakes.Arm();
  final ManipulatorRoller roller = new ManipulatorRoller();
  final V2_RedundancyManipulator manipulator = new V2_RedundancyManipulator(arm, roller);

  RedBench() {
    RobotState.setMode(RobotState.RobotMode.TELEOP);
    RobotState.setHasAlgae(false);
    RobotState.setIntakingAlgae(false);
    RobotState.setIntakingCoral(false);
  }

  void loop() {
    SimHooks.stepTiming(0.02);
    intake.periodic();
    manipulator.periodic();
  }

  void loops(int n) {
    for (int i = 0; i < n; i++) loop();
  }

  /** Runs {@code command} a loop at a time, calling {@code each} first; returns the loops it took, or -1. */
  int run(Command command, int maxLoops, Runnable each) {
    command.initialize();
    for (int i = 0; i < maxLoops; i++) {
      each.run();
      loop();
      command.execute();
      if (command.isFinished()) {
        command.end(false);
        loop();
        return i + 1;
      }
    }
    command.end(true);
    return -1;
  }

  static double deg(Rotation2d r) {
    return r.getDegrees();
  }
}
