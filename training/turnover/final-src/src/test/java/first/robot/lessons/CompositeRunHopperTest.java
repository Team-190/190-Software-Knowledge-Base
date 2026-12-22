package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.wpilib.units.Units.Volts;

import first.robot.commands.v2_Turnover.V2_TurnoverCompositeCommands;
import first.robot.subsystems.v2_Turnover.clopper.V2_TurnoverClopperConstants;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("composite-run-hopper")
@DisplayName("Commands: run the hopper when ready")
class CompositeRunHopperTest extends TurnoverCompositeTest {
  private static final double FLOOR = V2_TurnoverClopperConstants.ROLLER_FLOOR_FEED_VOLTAGE.in(Volts);
  private static final double TUNNEL = V2_TurnoverClopperConstants.BALL_TUNNEL_FEED_VOLTAGE.in(Volts);

  @Test
  @DisplayName("Allowed and ready: it feeds")
  void feeds() {
    shooterReady();
    schedule(V2_TurnoverCompositeCommands.runHopperWhenReady(bench.shooter, clopper.clopper));
    loopsOf(3);
    assertEquals(FLOOR, clopper.floor.v(), 1e-9, "The shooter is ready: run the roller floor at its feed voltage.");
    assertEquals(TUNNEL, clopper.top.v(), 1e-9, "And the tunnel at its feed voltage.");
  }

  @Test
  @DisplayName("Allowed but not ready: it stops feeding and pushes the side rollers back")
  void waits() {
    shooterReady();
    shooterNotReady();
    loopsOf(50); // long enough for the flywheel to count as not ready
    schedule(V2_TurnoverCompositeCommands.runHopperWhenReady(bench.shooter, clopper.clopper));
    loopsOf(3);
    assertEquals(0, clopper.floor.v(), 1e-9, "Not ready: don't feed (floor stopped).");
    assertEquals(0, clopper.top.v(), 1e-9, "Not ready: tunnel stopped.");
    assertEquals(-5, clopper.side.v(), 1e-9, "Not ready: push the fuel back with the side rollers (-5 V).");
  }

  @Test
  @DisplayName("When it becomes ready, it starts feeding")
  void becomesReady() {
    shooterReady();
    shooterNotReady();
    loopsOf(50);
    schedule(V2_TurnoverCompositeCommands.runHopperWhenReady(bench.shooter, clopper.clopper));
    loopsOf(3);
    shooterReady();
    loopsOf(3);
    assertEquals(FLOOR, clopper.floor.v(), 1e-9, "Now ready: feed. The choice is checked every loop, not just at the start.");
  }

  @Test
  @DisplayName("Not allowed (RobotState prohibits the shot): it stops")
  void prohibited() {
    shooterReady();
    ShooterBench.robotState("prohibitShot", true);
    schedule(V2_TurnoverCompositeCommands.runHopperWhenReady(bench.shooter, clopper.clopper));
    loopsOf(3);
    assertEquals(0, clopper.floor.v(), 1e-9, "Shooting isn't allowed: floor stopped.");
    assertEquals(0, clopper.top.v(), 1e-9, "Tunnel stopped.");
    assertNotEquals(-5, clopper.side.v(), 1e-9, "Not allowed: just stop (no pushing back).");
  }
}
