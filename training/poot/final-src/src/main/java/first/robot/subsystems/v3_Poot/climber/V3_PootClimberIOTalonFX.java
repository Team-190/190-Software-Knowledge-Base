package first.robot.subsystems.v3_Poot.climber;

import static first.robot.util.PhoenixUtil.*;
import static org.wpilib.units.Units.*;

import com.ctre.phoenix6.StatusSignal;
import com.ctre.phoenix6.configs.TalonFXConfiguration;
import com.ctre.phoenix6.controls.VoltageOut;
import com.ctre.phoenix6.hardware.TalonFX;
import first.robot.util.PhoenixUtil;
import org.wpilib.math.util.Units;
import org.wpilib.units.measure.Angle;
import org.wpilib.units.measure.AngularVelocity;
import org.wpilib.units.measure.Current;
import org.wpilib.units.measure.Temperature;
import org.wpilib.units.measure.Voltage;

public class V3_PootClimberIOTalonFX implements V3_PootClimberIO {
  private final TalonFX deploymentTalonFX;
  private final VoltageOut deploymentVoltageRequest;

  private final StatusSignal<Angle> positionRotations;
  private final StatusSignal<AngularVelocity> velocityRotationsPerSecond;
  private final StatusSignal<Voltage> appliedVoltage;
  private final StatusSignal<Current> supplyCurrentAmps;
  private final StatusSignal<Current> torqueCurrentAmps;
  private final StatusSignal<Temperature> temperatureCelsius;

  public V3_PootClimberIOTalonFX() {
    deploymentTalonFX =
        new TalonFX(V3_PootClimberConstants.DEPLOYMENT_CAN_ID, PhoenixUtil.DEFAULT_CAN_BUS);
    TalonFXConfiguration config = new TalonFXConfiguration();
    tryUntilOk(5, () -> deploymentTalonFX.getConfigurator().apply(config, 0.25));

    positionRotations = deploymentTalonFX.getPosition();
    velocityRotationsPerSecond = deploymentTalonFX.getVelocity();
    appliedVoltage = deploymentTalonFX.getMotorVoltage();
    supplyCurrentAmps = deploymentTalonFX.getSupplyCurrent();
    torqueCurrentAmps = deploymentTalonFX.getTorqueCurrent();
    temperatureCelsius = deploymentTalonFX.getDeviceTemp();
    deploymentVoltageRequest = new VoltageOut(0);

    PhoenixUtil.registerSignals(
        false,
        positionRotations,
        velocityRotationsPerSecond,
        appliedVoltage,
        supplyCurrentAmps,
        torqueCurrentAmps,
        temperatureCelsius);
  }

  @Override
  public void updateInputs(V3_PootClimberIOInputs inputs) {
    inputs.deploymentPositionRadians =
        Units.rotationsToRadians(positionRotations.getValueAsDouble());
    inputs.deploymentVelocityRadiansPerSecond =
        velocityRotationsPerSecond.getValue().in(RadiansPerSecond);
    inputs.deploymentAppliedVolts = appliedVoltage.getValueAsDouble();
    inputs.deploymentSupplyCurrentAmps = supplyCurrentAmps.getValueAsDouble();
    inputs.deploymentTorqueCurrentAmps = torqueCurrentAmps.getValueAsDouble();
    inputs.deploymentTemperatureCelsius = temperatureCelsius.getValueAsDouble();
  }

  @Override
  public void setDeploymentVoltage(double volts) {
    deploymentTalonFX.setControl(deploymentVoltageRequest.withOutput(volts).withEnableFOC(true));
  }
}
