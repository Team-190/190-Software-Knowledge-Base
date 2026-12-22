package first.robot.lessons;

import static org.wpilib.units.Units.Meters;
import static org.wpilib.units.Units.Volts;

import edu.wpi.team190.gompeilib.core.utility.phoenix.GainSlot;
import edu.wpi.team190.gompeilib.subsystems.extension.ExtensionIO;
import first.robot.subsystems.shared.elevator.Elevator;
import org.wpilib.command2.CommandScheduler;
import org.wpilib.units.measure.Distance;
import org.wpilib.units.measure.Voltage;

/** An Elevator on a pretend motor: the test says where it is and sees what it was told. */
final class ElevatorBench {
  static final class Motor implements ExtensionIO {
    double meters;
    Double goalMeters;
    Double volts;
    GainSlot slot;
    int positionGoals;
    /** How far it moves toward its goal each loop (0: it stays put). */
    double metersPerLoop;

    @Override
    public void updateInputs(ExtensionIOInputs inputs) {
      if (goalMeters != null && metersPerLoop > 0) {
        double error = goalMeters - meters;
        meters += Math.copySign(Math.min(Math.abs(error), metersPerLoop), error);
      }
      inputs.position = Meters.of(meters);
      inputs.gainSlot = slot;
    }

    @Override
    public void setPositionGoal(Distance goal) {
      goalMeters = goal.in(Meters);
      volts = null;
      positionGoals++;
    }

    @Override
    public void setVoltageGoal(Voltage v) {
      volts = v.in(Volts);
      goalMeters = null;
    }

    @Override
    public void setGainSlot(GainSlot s) {
      slot = s;
    }
  }

  final Motor motor = new Motor();
  final Elevator elevator = new Elevator(motor);

  ElevatorBench() {
    CommandScheduler.getInstance().unregisterSubsystem(elevator);
  }

  /** One loop: the elevator reads its motor, then tells it what to do. */
  void loop() {
    elevator.periodic();
  }
}
