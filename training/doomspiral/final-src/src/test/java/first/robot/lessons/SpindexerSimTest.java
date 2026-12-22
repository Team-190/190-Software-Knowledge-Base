package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertTrue;

import com.ctre.phoenix6.unmanaged.Unmanaged;
import edu.wpi.team190.gompeilib.core.utility.phoenix.PhoenixUtil;
import first.robot.subsystems.v1_DoomSpiral.spindexer.V1_DoomSpiralSpindexerIO.V1_DoomSpiralSpindexerIOInputs;
import first.robot.subsystems.v1_DoomSpiral.spindexer.V1_DoomSpiralSpindexerIOTalonFXSim;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.hardware.hal.RobotMode;
import org.wpilib.simulation.SimHooks;

@Tag("spindexer-sim")
@DisplayName("Spindexer: in the simulator")
class SpindexerSimTest extends DoomSpiralLessonTest {
  @Test
  @DisplayName("Given a voltage, the simulated spindexer turns, and reports how fast")
  void turns() throws InterruptedException {
    enable(RobotMode.TELEOPERATED);
    // Its own simulated IO: the sim robot only gets a spindexer in the wiring lesson.
    V1_DoomSpiralSpindexerIOTalonFXSim io = new V1_DoomSpiralSpindexerIOTalonFXSim();
    V1_DoomSpiralSpindexerIOInputs inputs = new V1_DoomSpiralSpindexerIOInputs();
    double start = Double.NaN;
    double fastest = 0;
    double moved = 0;
    // Up to ~4 s: the simulated controller runs on its own thread, so a busy machine can lag;
    // stop as soon as it has clearly turned.
    for (int i = 0; i < 200 && !(fastest > 0.1 && moved > 0.05); i++) {
      Unmanaged.feedEnable(100); // the simulated motor controller only drives while enabled
      io.setVoltage(6);
      SimHooks.stepTiming(LOOP);
      Thread.sleep(20); // and it runs on its own clock
      PhoenixUtil.refreshAll();
      io.updateInputs(inputs);
      if (i == 0) start = inputs.position.getRadians();
      fastest = Math.max(fastest, Math.abs(inputs.velocity.baseUnitMagnitude()));
      moved = Math.abs(inputs.position.getRadians() - start);
    }
    io.setVoltage(0);
    assertTrue(fastest > 0.1, "At 6 V the spindexer reported a top speed of " + fastest + " rad/s. Does each loop step the physics and tell the motor how fast it's turning?");
    assertTrue(moved > 0.05, "At 6 V it turned only " + moved + " rad. Does each loop tell the motor where it is?");
  }
}
