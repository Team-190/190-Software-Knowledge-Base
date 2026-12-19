package first.robot.lessons;

import static org.wpilib.units.Units.Meters;
import static org.wpilib.units.Units.RadiansPerSecond;

import edu.wpi.team190.gompeilib.subsystems.extension.ExtensionIO;
import edu.wpi.team190.gompeilib.subsystems.generic.flywheel.GenericFlywheelIO;
import edu.wpi.team190.gompeilib.subsystems.generic.hood.GenericHoodIO;
import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRollerIO;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.units.measure.AngularVelocity;
import org.wpilib.units.measure.Current;
import org.wpilib.units.measure.Distance;
import org.wpilib.units.measure.Voltage;

/**
 * Motors with nothing attached. Each one remembers what it was last told to do, and reports
 * whatever position or speed the test gives it.
 */
final class Fakes {
  private Fakes() {}

  static final class Roller implements GenericRollerIO {
    /** The last voltage asked for, or null if none yet. */
    Voltage volts;

    @Override
    public void setVoltageGoal(Voltage volts) {
      this.volts = volts;
    }
  }

  static final class Extension implements ExtensionIO {
    /** Where the extension is (set by the test). */
    Distance position = Meters.of(0);
    /** The last position asked for, or null if none yet. */
    Distance goal;

    @Override
    public void updateInputs(ExtensionIOInputs inputs) {
      inputs.position = position;
    }

    @Override
    public void setPositionGoal(Distance goal) {
      this.goal = goal;
    }

    @Override
    public boolean atPositionGoal(Distance reference) {
      return Math.abs(position.in(Meters) - reference.in(Meters)) < 0.01;
    }
  }

  static final class Flywheel implements GenericFlywheelIO {
    /** How fast the flywheel is spinning (set by the test). */
    AngularVelocity velocity = RadiansPerSecond.of(0);
    /** The last speed asked for, or null if none (or it was told to stop). */
    AngularVelocity goal;
    /** The extra current asked for with the last speed. */
    Current current;
    boolean stopped;

    @Override
    public void updateInputs(GenericFlywheelIOInputs inputs) {
      inputs.velocity = velocity;
    }

    @Override
    public void setVelocityGoal(AngularVelocity goal) {
      setVelocityGoal(goal, null);
    }

    @Override
    public void setVelocityGoal(AngularVelocity goal, Current current) {
      this.goal = goal;
      this.current = current;
      stopped = false;
    }

    @Override
    public void setNeutralControl() {
      goal = null;
      current = null;
      stopped = true;
    }

    @Override
    public boolean atVelocityGoal(AngularVelocity reference) {
      return Math.abs(velocity.in(RadiansPerSecond) - reference.in(RadiansPerSecond)) < 1;
    }
  }

  static final class Hood implements GenericHoodIO {
    /** Where the hood is (set by the test). */
    Rotation2d position = Rotation2d.ZERO;
    /** The last angle asked for, or null if none yet. */
    Rotation2d goal;

    @Override
    public void updateInputs(GenericHoodIOInputs inputs) {
      inputs.position = position;
    }

    @Override
    public void setPositionGoal(Rotation2d goal) {
      this.goal = goal;
    }

    @Override
    public boolean atPositionGoal(Rotation2d reference) {
      return Math.abs(position.minus(reference).getDegrees()) < 0.5;
    }
  }
}
