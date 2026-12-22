package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.wpilib.units.Units.Volts;

import edu.wpi.team190.gompeilib.core.utility.Setpoint;
import first.robot.subsystems.v2_Turnover.clopper.V2_TurnoverClopperConstants;
import first.robot.testing.Peek;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("clopper-side-rollers")
@DisplayName("Clopper: side rollers")
class ClopperSideRollersTest extends TurnoverLessonTest {
  private final ClopperBench bench = new ClopperBench();
  private static final double FORWARD = V2_TurnoverClopperConstants.BALLS_TO_THE_WALL_FORWARD_VOLTAGE.in(Volts);
  private static final double REVERSE = V2_TurnoverClopperConstants.BALLS_TO_THE_WALL_REVERSE_VOLTAGE.in(Volts);

  @Test
  @DisplayName("They run forward while both tunnel rollers run")
  void forward() {
    bench.tunnel(6);
    bench.loop();
    assertEquals(FORWARD, bench.side.v(), 1e-6, "Both tunnel rollers are running, so the side rollers should push forward.");
  }

  @Test
  @DisplayName("They stop when either tunnel roller stops")
  void stop() {
    bench.setNormal("ballTunnelTopSetpoint", 6);
    bench.setNormal("ballTunnelBottomSetpoint", 0);
    bench.loop();
    assertEquals(0, bench.side.v(), 1e-6, "The bottom tunnel roller is stopped, so the side rollers should stop too.");
    bench.setNormal("ballTunnelTopSetpoint", 0);
    bench.setNormal("ballTunnelBottomSetpoint", -6);
    bench.loop();
    assertEquals(0, bench.side.v(), 1e-6, "The top tunnel roller is stopped, so the side rollers should stop too.");
  }

  @Test
  @DisplayName("A tunnel running backward still counts as running")
  void backward() {
    bench.tunnel(-6);
    bench.loop();
    assertEquals(FORWARD, bench.side.v(), 1e-6, "The tunnel is running (backward), so the side rollers should push forward.");
  }

  @Test
  @DisplayName("After a jam, they reverse, even with the tunnel stopped")
  void reverse() {
    Peek.set(bench.clopper, "shouldReverse", true);
    bench.tunnel(6);
    bench.loop();
    assertEquals(REVERSE, bench.side.v(), 1e-6, "A jam was detected: the side rollers should reverse.");
    bench.tunnel(0);
    bench.loop();
    assertEquals(REVERSE, bench.side.v(), 1e-6, "Reversing comes first, whatever the tunnel does.");
  }

  @Test
  @DisplayName("While they're overridden, they're left alone")
  void overridden() {
    Peek.set(bench.clopper, "overrideBallsToWall", true);
    bench.roller("ballsToWall").setVoltageGoal(new Setpoint<>(Volts.of(-3), Volts.of(0.5), Volts.of(-12), Volts.of(12)));
    bench.tunnel(6);
    bench.loop();
    assertEquals(-3, bench.side.v(), 1e-6, "The operator is overriding the side rollers (at -3 V here): don't change them.");
  }
}
