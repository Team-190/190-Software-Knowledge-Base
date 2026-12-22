package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.wpilib.units.Units.Volts;

import edu.wpi.team190.gompeilib.core.utility.Setpoint;
import first.robot.testing.Peek;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

@Tag("clopper-periodic")
@DisplayName("Clopper: periodic")
class ClopperPeriodicTest extends TurnoverLessonTest {
  private final ClopperBench bench = new ClopperBench();

  /** What an override leaves behind: the roller following some other setpoint. */
  private void leaveOverride(String roller) {
    bench.roller(roller).setVoltageGoal(new Setpoint<>(Volts.of(5), Volts.of(0.5), Volts.of(-12), Volts.of(12)));
  }

  @ParameterizedTest(name = "{0}")
  @CsvSource({
    "rollerFloor, rollerFloorSetpoint, overrideRollerFloor, floor",
    "ballTunnelTop, ballTunnelTopSetpoint, overrideTopBallTunnel, top",
    "ballTunnelBottom, ballTunnelBottomSetpoint, overrideBottomBallTunnel, bottom"
  })
  @DisplayName("When nothing overrides a roller, it goes back to its normal setpoint")
  void normal(String roller, String setpoint, String flag, String motor) {
    bench.setNormal(setpoint, 3);
    leaveOverride(roller);
    Peek.set(bench.clopper, flag, false);
    bench.loop();
    assertEquals(3, motor(motor).v(), 1e-6, roller + " isn't overridden, so every loop it should follow its normal setpoint (3 V here).");
  }

  @ParameterizedTest(name = "{0}")
  @CsvSource({
    "rollerFloor, rollerFloorSetpoint, overrideRollerFloor, floor",
    "ballTunnelTop, ballTunnelTopSetpoint, overrideTopBallTunnel, top",
    "ballTunnelBottom, ballTunnelBottomSetpoint, overrideBottomBallTunnel, bottom"
  })
  @DisplayName("While a roller is overridden, periodic() leaves it alone")
  void overridden(String roller, String setpoint, String flag, String motor) {
    bench.setNormal(setpoint, 3);
    leaveOverride(roller);
    Peek.set(bench.clopper, flag, true);
    bench.loop();
    assertEquals(5, motor(motor).v(), 1e-6, roller + " is overridden (5 V here): don't put it back on its normal setpoint.");
  }

  private ClopperBench.Roller motor(String name) {
    return switch (name) {
      case "floor" -> bench.floor;
      case "top" -> bench.top;
      default -> bench.bottom;
    };
  }
}
