package first.robot.subsystems.shared.funnel;

import com.ctre.phoenix6.BaseStatusSignal;
import com.ctre.phoenix6.StatusSignal;
import com.ctre.phoenix6.configs.CANcoderConfiguration;
import com.ctre.phoenix6.hardware.CANcoder;
import com.ctre.phoenix6.signals.SensorDirectionValue;
import first.robot.subsystems.shared.drive.DriveConstants;
import first.robot.util.PhoenixUtil;
import org.wpilib.hardware.discrete.DigitalInput;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.units.measure.Angle;

public class FunnelSensorIOReal implements FunnelSensorIO {
  private final DigitalInput coralSensor;
  private final StatusSignal<Angle> cancoderPosition;

  public FunnelSensorIOReal() {
    coralSensor = new DigitalInput(FunnelConstants.CORAL_SENSOR_ID);
    CANcoder cancoder =
        new CANcoder(FunnelConstants.CLAP_DADDY_CANCODER_ID, DriveConstants.DRIVE_CONFIG.canBus());
    CANcoderConfiguration config = new CANcoderConfiguration();
    config.MagnetSensor.MagnetOffset = FunnelConstants.CANCODER_ABSOLUTE_OFFSET.getRotations();
    config.MagnetSensor.SensorDirection = SensorDirectionValue.Clockwise_Positive;
    config.MagnetSensor.AbsoluteSensorDiscontinuityPoint = 1;
    PhoenixUtil.tryUntilOk(5, () -> cancoder.getConfigurator().apply(config, 0.25));
    cancoderPosition = cancoder.getPosition();
  }

  @Override
  public void updateInputs(FunnelSensorIOInputs inputs) {
    // #student reef-funnel-sensors Read the beam break and the CANcoder (geared 1.5 or 3 turns per clap-daddy turn) into the inputs.
    BaseStatusSignal.refreshAll(cancoderPosition);
    inputs.hasCoral = coralSensor.get();
    // The CANcoder turns 1.5 times per turn of the clap daddy.
    inputs.clapDaddyAbsolutePosition =
        Rotation2d.fromRotations(
            cancoderPosition.getValueAsDouble() / FunnelConstants.CLAP_DADDY_CANCODER_GEAR_RATIO);
    // #else
    // #endstudent
  }
}
