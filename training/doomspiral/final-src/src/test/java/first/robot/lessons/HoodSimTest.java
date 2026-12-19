package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.wpilib.units.Units.Volts;

import com.ctre.phoenix6.unmanaged.Unmanaged;
import edu.wpi.team190.gompeilib.core.utility.phoenix.PhoenixUtil;
import first.robot.subsystems.shared.hood.HoodIO.HoodIOInputs;
import first.robot.subsystems.shared.hood.HoodIOTalonFXSim;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.hardware.hal.RobotMode;
import org.wpilib.simulation.SimHooks;

@Tag("shared-hood-sim")
@DisplayName("Hood: in the simulator")
class HoodSimTest extends DoomSpiralLessonTest {
  /** Runs the simulated hood at {@code volts} for {@code loops} loops; returns its angle in degrees. */
  private static double drive(HoodIOTalonFXSim io, HoodIOInputs inputs, double volts, int loops)
      throws InterruptedException {
    for (int i = 0; i < loops; i++) {
      Unmanaged.feedEnable(100); // the simulated motor controller only drives while enabled
      io.setVoltage(Volts.of(volts));
      SimHooks.stepTiming(LOOP);
      Thread.sleep(20); // and it runs on its own clock
      PhoenixUtil.refreshAll();
      io.updateInputs(inputs);
    }
    return inputs.position.getDegrees();
  }

  @Test
  @DisplayName("Given a voltage, the simulated hood moves")
  void moves() throws InterruptedException {
    enable(RobotMode.TELEOPERATED);
    HoodIOTalonFXSim io = new HoodIOTalonFXSim(HoodFake.CONSTANTS);
    HoodIOInputs inputs = new HoodIOInputs();
    double start = drive(io, inputs, 0, 2);
    double up = drive(io, inputs, 6, 40);
    double down = drive(io, inputs, -6, 40);
    io.setVoltage(Volts.of(0));
    double moved = Math.max(Math.abs(up - start), Math.abs(down - up));
    assertTrue(moved > 1, "Pushed up, then down, the simulated hood moved at most " + moved + "°. Does each loop step the physics and tell the motor where it is?");
  }
}
