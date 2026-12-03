package first.robot.subsystems.v3_Poot.superstructure.intake;

import com.ctre.phoenix6.BaseStatusSignal;
import com.ctre.phoenix6.StatusSignal;
import com.ctre.phoenix6.hardware.CANrange;
import first.robot.util.PhoenixUtil;

/** The real CANrange sensors: each reports whether something is within its detection range. */
public class V3_PootIntakeSensorIOCANrange implements V3_PootIntakeSensorIO {
  private final StatusSignal<Boolean> leftDetected;
  private final StatusSignal<Boolean> rightDetected;

  public V3_PootIntakeSensorIOCANrange() {
    CANrange left =
        new CANrange(V3_PootIntakeConstants.LEFT_SENSOR_CAN_ID, PhoenixUtil.DEFAULT_CAN_BUS);
    CANrange right =
        new CANrange(V3_PootIntakeConstants.RIGHT_SENSOR_CAN_ID, PhoenixUtil.DEFAULT_CAN_BUS);
    leftDetected = left.getIsDetected();
    rightDetected = right.getIsDetected();
    BaseStatusSignal.setUpdateFrequencyForAll(50.0, leftDetected, rightDetected);
    left.optimizeBusUtilization();
    right.optimizeBusUtilization();
  }

  @Override
  public void updateInputs(V3_PootIntakeSensorIOInputs inputs) {
    // #student poot-intake-sensors Refresh both CANrange signals, then copy "is something there?" into the inputs.
    BaseStatusSignal.refreshAll(leftDetected, rightDetected);
    inputs.leftCANRange = leftDetected.getValue();
    inputs.rightCANRange = rightDetected.getValue();
    // #else
    // #endstudent
  }
}
