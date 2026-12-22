package first.robot.lessons;

import static org.wpilib.units.Units.Volts;

import edu.wpi.team190.gompeilib.core.utility.phoenix.GainSlot;
import edu.wpi.team190.gompeilib.subsystems.arm.ArmIO;
import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRollerIO;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.units.measure.Voltage;

/** Pretend motors: where the test says they are, and what they were last told. */
final class Fakes {
  private Fakes() {}

  static final class Arm implements ArmIO {
    Rotation2d position = Rotation2d.ZERO;
    Rotation2d positionGoal;
    GainSlot gainSlot;
    Double volts;
    /** How far it moves toward its goal each loop (0: it stays put). */
    double degPerLoop;
    /** The torque current it reports. */
    double torqueAmps;

    @Override
    public void updateInputs(ArmIOInputs inputs) {
      if (positionGoal != null && degPerLoop > 0) {
        double error = positionGoal.minus(position).getDegrees();
        position = position.plus(Rotation2d.fromDegrees(Math.copySign(Math.min(Math.abs(error), degPerLoop), error)));
      }
      inputs.position = position;
      inputs.torqueCurrentAmps = new double[] {torqueAmps};
    }

    @Override
    public void setVoltageGoal(Voltage v) {
      volts = v.in(Volts);
      positionGoal = null;
    }

    @Override
    public void setPositionGoal(Rotation2d goal) {
      positionGoal = goal;
      volts = null;
    }

    @Override
    public void setGainSlot(GainSlot slot) {
      gainSlot = slot;
    }

    /** What the arm's encoder was last told it reads (null if never). */
    Rotation2d seededTo;

    @Override
    public void setPosition(Rotation2d p) {
      position = p;
      seededTo = p;
    }
  }

  static final class Roller implements GenericRollerIO {
    double volts;

    @Override
    public void setVoltageGoal(Voltage v) {
      volts = v.in(Volts);
    }
  }
}
