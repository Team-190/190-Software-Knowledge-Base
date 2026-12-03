package first.robot.subsystems.v2_Redundancy.superstructure.manipulator;

import static first.robot.util.PhoenixUtil.*;
import static org.wpilib.units.Units.*;

import com.ctre.phoenix6.StatusSignal;
import com.ctre.phoenix6.configs.TalonFXConfiguration;
import com.ctre.phoenix6.controls.VoltageOut;
import com.ctre.phoenix6.hardware.TalonFX;
import com.ctre.phoenix6.signals.InvertedValue;
import com.ctre.phoenix6.signals.NeutralModeValue;
import first.robot.util.PhoenixUtil;
import org.wpilib.units.measure.AngularAcceleration;
import org.wpilib.units.measure.AngularVelocity;
import org.wpilib.units.measure.Current;
import org.wpilib.units.measure.Temperature;
import org.wpilib.units.measure.Voltage;

public class V2_RedundancyManipulatorRollerIOTalonFX implements V2_RedundancyManipulatorRollerIO {
  private final TalonFX talonFX;
  private final VoltageOut voltageRequest = new VoltageOut(0);
  private final StatusSignal<AngularVelocity> velocity;
  private final StatusSignal<AngularAcceleration> acceleration;
  private final StatusSignal<Voltage> appliedVolts;
  private final StatusSignal<Current> supplyCurrent;
  private final StatusSignal<Current> torqueCurrent;
  private final StatusSignal<Temperature> temperature;

  public V2_RedundancyManipulatorRollerIOTalonFX() {
    talonFX = new TalonFX(V2_RedundancyManipulatorConstants.ROLLER_CAN_ID, PhoenixUtil.DEFAULT_CAN_BUS);
    TalonFXConfiguration config = new TalonFXConfiguration();
    config.MotorOutput.NeutralMode = NeutralModeValue.Coast;
    config.MotorOutput.Inverted = InvertedValue.Clockwise_Positive;
    config.CurrentLimits.SupplyCurrentLimit = 40;
    config.CurrentLimits.SupplyCurrentLimitEnable = true;
    config.CurrentLimits.StatorCurrentLimit = 40;
    config.CurrentLimits.StatorCurrentLimitEnable = true;
    tryUntilOk(5, () -> talonFX.getConfigurator().apply(config, 0.25));

    velocity = talonFX.getVelocity();
    acceleration = talonFX.getAcceleration();
    appliedVolts = talonFX.getMotorVoltage();
    supplyCurrent = talonFX.getSupplyCurrent();
    torqueCurrent = talonFX.getTorqueCurrent();
    temperature = talonFX.getDeviceTemp();
    PhoenixUtil.registerSignals(
        false, velocity, acceleration, appliedVolts, supplyCurrent, torqueCurrent, temperature);
  }

  @Override
  public void updateInputs(V2_RedundancyManipulatorRollerIOInputs inputs) {
    inputs.velocityRadiansPerSecond = velocity.getValue().in(RadiansPerSecond);
    inputs.accelerationRadiansPerSecondSquared = acceleration.getValue().in(RadiansPerSecondPerSecond);
    inputs.appliedVolts = appliedVolts.getValueAsDouble();
    inputs.supplyCurrentAmps = supplyCurrent.getValueAsDouble();
    inputs.torqueCurrentAmps = torqueCurrent.getValueAsDouble();
    inputs.temperatureCelsius = temperature.getValueAsDouble();
  }

  @Override
  public void setVoltage(double volts) {
    talonFX.setControl(voltageRequest.withOutput(volts).withEnableFOC(true));
  }
}
