package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.ctre.phoenix6.hardware.CANrange;
import first.robot.util.PhoenixUtil;
import first.robot.subsystems.v3_Poot.superstructure.intake.V3_PootIntakeConstants;
import first.robot.subsystems.v3_Poot.superstructure.intake.V3_PootIntakeSensorIO.V3_PootIntakeSensorIOInputs;
import first.robot.subsystems.v3_Poot.superstructure.intake.V3_PootIntakeSensorIOCANrange;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

/** The real sensor code, on simulated CANranges (Phoenix simulates the devices by CAN ID). */
@Tag("poot-intake-sensors")
@DisplayName("Intake sensors")
class IntakeSensorsTest extends PootLessonTest {
  private static final CANrange LEFT = new CANrange(V3_PootIntakeConstants.LEFT_SENSOR_CAN_ID, PhoenixUtil.DEFAULT_CAN_BUS);
  private static final CANrange RIGHT = new CANrange(V3_PootIntakeConstants.RIGHT_SENSOR_CAN_ID, PhoenixUtil.DEFAULT_CAN_BUS);
  private static V3_PootIntakeSensorIOCANrange io;

  private static V3_PootIntakeSensorIOInputs read(double leftMeters, double rightMeters) throws InterruptedException {
    if (io == null) io = new V3_PootIntakeSensorIOCANrange();
    V3_PootIntakeSensorIOInputs inputs = new V3_PootIntakeSensorIOInputs();
    for (int i = 0; i < 15; i++) {
      LEFT.getSimState().setDistance(leftMeters);
      RIGHT.getSimState().setDistance(rightMeters);
      Thread.sleep(20); // the simulated devices run on their own clock
      io.updateInputs(inputs);
    }
    return inputs;
  }

  @Test
  @DisplayName("Coral in front of the left sensor shows up as left, not right")
  void left() throws InterruptedException {
    V3_PootIntakeSensorIOInputs in = read(0.02, 2.0);
    assertTrue(in.leftCANRange, "The left CANrange sees something close. Refresh its signal and copy whether it detects something.");
    assertFalse(in.rightCANRange, "The right CANrange sees nothing close.");
  }

  @Test
  @DisplayName("And the other way round")
  void right() throws InterruptedException {
    V3_PootIntakeSensorIOInputs in = read(2.0, 0.02);
    assertFalse(in.leftCANRange, "The left CANrange sees nothing close.");
    assertTrue(in.rightCANRange, "The right CANrange sees something close.");
  }
}
