package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.wpilib.units.Units.Volts;

import edu.wpi.team190.gompeilib.core.utility.Setpoint;
import first.robot.subsystems.v1_DoomSpiral.spindexer.V1_DoomSpiralSpindexerState;
import first.robot.testing.Peek;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.wpilib.units.VoltageUnit;

@Tag("spindexer-periodic")
@DisplayName("Spindexer: periodic")
class SpindexerPeriodicTest extends DoomSpiralLessonTest {
  @ParameterizedTest(name = "{0}")
  @EnumSource(V1_DoomSpiralSpindexerState.class)
  @DisplayName("Each loop, the motor gets 0 V when stopped, and the voltage goal otherwise")
  void voltage(V1_DoomSpiralSpindexerState state) {
    SpindexerBench bench = new SpindexerBench();
    Setpoint<VoltageUnit> goal = Peek.field(bench.spindexer, "voltageGoal");
    goal.setSetpoint(Volts.of(7));
    Peek.set(bench.spindexer, "state", state);
    bench.loop();
    double want = state == V1_DoomSpiralSpindexerState.STOP ? 0 : 7;
    assertEquals(want, bench.motor.volts, 1e-9, "In " + state + " with a 7 V goal, the spindexer motor should get " + want + " V.");
  }
}
