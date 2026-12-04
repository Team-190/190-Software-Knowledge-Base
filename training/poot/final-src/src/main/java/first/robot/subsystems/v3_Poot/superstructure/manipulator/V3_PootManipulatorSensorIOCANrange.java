package first.robot.subsystems.v3_Poot.superstructure.manipulator;

import com.ctre.phoenix6.BaseStatusSignal;
import com.ctre.phoenix6.StatusSignal;
import com.ctre.phoenix6.hardware.CANrange;
import first.robot.util.PhoenixUtil;

public class V3_PootManipulatorSensorIOCANrange implements V3_PootManipulatorSensorIO {
  private final StatusSignal<Boolean> detected;

  public V3_PootManipulatorSensorIOCANrange() {
    CANrange canRange =
        new CANrange(V3_PootManipulatorConstants.CAN_RANGE_ID, PhoenixUtil.DEFAULT_CAN_BUS);
    detected = canRange.getIsDetected();
    BaseStatusSignal.setUpdateFrequencyForAll(50.0, detected);
    canRange.optimizeBusUtilization();
  }

  @Override
  public void updateInputs(V3_PootManipulatorSensorIOInputs inputs) {
    BaseStatusSignal.refreshAll(detected);
    inputs.canRangeGot = detected.getValue();
  }
}
