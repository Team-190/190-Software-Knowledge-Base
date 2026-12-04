package first.robot.subsystems.shared.hood;

import static org.wpilib.units.Units.Radians;
import static org.wpilib.units.Units.RadiansPerSecond;

import com.ctre.phoenix6.sim.TalonFXSimState;
import org.wpilib.math.system.Models;
import org.wpilib.units.measure.Angle;
import org.wpilib.units.measure.AngularVelocity;
import org.wpilib.system.RobotController;
import org.wpilib.simulation.SingleJointedArmSim;
import edu.wpi.team190.gompeilib.core.GompeiLib;
import edu.wpi.team190.gompeilib.core.logging.Trace;

public class HoodIOTalonFXSim extends HoodIOTalonFX {
  private final SingleJointedArmSim hoodSim;

  private final TalonFXSimState hoodController;

  public HoodIOTalonFXSim(HoodConstants constants) {
    super(constants);

    hoodSim =
        new SingleJointedArmSim(
            Models.singleJointedArmFromPhysicalConstants(
                constants.motorConfig, constants.momentOfInertia, constants.gearRatio),
            constants.motorConfig,
            constants.gearRatio,
            constants.lengthMeters,
            constants.minAngle.getRadians(),
            constants.maxAngle.getRadians(),
            true,
            constants.minAngle.getRadians());

    hoodController = super.hoodMotor.getSimState();
  }

  @Override
  @Trace
  public void updateInputs(HoodIOInputs inputs) {
    // #student shared-hood-sim Simulate the hood: give the physics sim the motor's voltage, step it one loop, then tell the simulated TalonFX where its rotor is (remember the gear ratio).
    hoodController.setSupplyVoltage(RobotController.getBatteryVoltage());
    double hoodVoltage = hoodController.getMotorVoltage();

    hoodSim.setInputVoltage(hoodVoltage);

    hoodSim.update(GompeiLib.getLoopPeriod());

    Angle rotorPosition = Angle.ofBaseUnits(hoodSim.getAngle() * constants.gearRatio, Radians);
    AngularVelocity rotorVelocity =
        AngularVelocity.ofBaseUnits(
            hoodSim.getVelocity() * constants.gearRatio, RadiansPerSecond);
    hoodController.setRawRotorPosition(rotorPosition);
    hoodController.setRotorVelocity(rotorVelocity);

    super.updateInputs(inputs);
    // #else
    // super.updateInputs(inputs);
    // #endstudent
  }
}
