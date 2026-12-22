package first.robot.lessons;

import static org.wpilib.units.Units.Radians;
import static org.wpilib.units.Units.Volts;

import edu.wpi.team190.gompeilib.core.utility.phoenix.GainSlot;
import edu.wpi.team190.gompeilib.subsystems.arm.ArmIO;
import first.robot.subsystems.shared.climber.Climber;
import org.wpilib.command2.CommandScheduler;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.units.measure.Voltage;

/** The shared climber on a fake arm motor, off the scheduler. */
final class ClimberBench {
  /** The arm motor: where the test says it is, and what it was last told. */
  static final class ArmFake implements ArmIO {
    Rotation2d position = Rotation2d.ZERO;
    Rotation2d positionGoal;
    GainSlot gainSlot;
    Double volts;
    boolean atGoal;

    @Override
    public void updateInputs(ArmIOInputs inputs) {
      inputs.position = position;
    }

    @Override
    public void setVoltageGoal(Voltage voltageGoal) {
      volts = voltageGoal.in(Volts);
      positionGoal = null;
    }

    @Override
    public void setPositionGoal(Rotation2d positionGoal) {
      this.positionGoal = positionGoal;
      volts = null;
    }

    @Override
    public boolean atPositionGoal(Rotation2d positionReference) {
      return atGoal;
    }

    @Override
    public void setGainSlot(GainSlot gainSlot) {
      this.gainSlot = gainSlot;
    }

    double goalDeg() {
      return positionGoal == null ? Double.NaN : positionGoal.getDegrees();
    }
  }

  final ArmFake arm = new ArmFake();
  final Climber climber = new Climber(arm, () -> Radians.of(0));

  ClimberBench() {
    CommandScheduler.getInstance().unregisterSubsystem(climber);
  }

  void loop() {
    climber.periodic();
  }
}
