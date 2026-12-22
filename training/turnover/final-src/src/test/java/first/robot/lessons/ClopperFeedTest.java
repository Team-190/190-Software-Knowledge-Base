package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.wpilib.units.Units.Volts;

import first.robot.subsystems.v2_Turnover.clopper.V2_TurnoverClopperConstants;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.command2.Command;

@Tag("clopper-feed")
@DisplayName("Clopper: feeding")
class ClopperFeedTest extends TurnoverLessonTest {
  private final ClopperBench bench = new ClopperBench();
  private static final double FLOOR = V2_TurnoverClopperConstants.ROLLER_FLOOR_FEED_VOLTAGE.in(Volts);
  private static final double TUNNEL = V2_TurnoverClopperConstants.BALL_TUNNEL_FEED_VOLTAGE.in(Volts);

  private void run(Command c) {
    runToEnd(c, 3);
    bench.loop();
  }

  @Test
  @DisplayName("feedShooterRollerFloor() runs the floor at its feed voltage; stopRollerFloor() stops it")
  void floor() {
    run(bench.clopper.feedShooterRollerFloor());
    assertEquals(FLOOR, bench.floor.v(), 1e-6, "Feeding: the roller floor at ROLLER_FLOOR_FEED_VOLTAGE.");
    run(bench.clopper.stopRollerFloor());
    assertEquals(0, bench.floor.v(), 1e-6, "Stopping: the roller floor at 0 V.");
  }

  @Test
  @DisplayName("feedShooterBallTunnel() runs the tunnel at its feed voltage; stopBallTunnel() stops it")
  void tunnel() {
    run(bench.clopper.feedShooterBallTunnel());
    assertEquals(TUNNEL, bench.top.v(), 1e-6, "Feeding: the top tunnel roller at BALL_TUNNEL_FEED_VOLTAGE.");
    assertEquals(TUNNEL, bench.bottom.v(), 1e-6, "Feeding: the bottom tunnel roller at BALL_TUNNEL_FEED_VOLTAGE.");
    run(bench.clopper.stopBallTunnel());
    assertEquals(0, bench.top.v(), 1e-6, "Stopping: the top tunnel roller at 0 V.");
    assertEquals(0, bench.bottom.v(), 1e-6, "Stopping: the bottom tunnel roller at 0 V.");
  }

  @Test
  @DisplayName("intake() feeds with the floor and the tunnel together")
  void both() {
    run(bench.clopper.intake());
    assertEquals(FLOOR, bench.floor.v(), 1e-6, "intake() runs the roller floor at its feed voltage.");
    assertEquals(TUNNEL, bench.top.v(), 1e-6, "intake() runs the tunnel at its feed voltage too.");
    assertEquals(TUNNEL, bench.bottom.v(), 1e-6, "Both tunnel rollers.");
  }
}
