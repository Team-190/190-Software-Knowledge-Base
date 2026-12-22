package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import first.robot.commands.v1_DoomSpiral.V1_DoomSpiralCompositeCommands;
import first.robot.subsystems.v1_DoomSpiral.shooter.V1_DoomSpiralShooterConstants.HoodGoal;
import first.robot.subsystems.v1_DoomSpiral.spindexer.V1_DoomSpiralSpindexerConstants;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("composite-feed")
@DisplayName("Commands: feed")
class CompositeFeedTest extends DoomCompositeTest {
  @Test
  @DisplayName("Spin up for FEED at RobotState's speed; only once ready, run the spindexer")
  void feed() {
    speeds(300, 250);
    ready(false);
    start(V1_DoomSpiralCompositeCommands.feedCommand(shooter.shooter, spindexer.spindexer));
    steps(5);
    assertEquals(HoodGoal.FEED, hoodGoal(), "Set the hood goal to FEED.");
    assertEquals(250, shooter.flywheelGoal(), 1e-6, "Spin the flywheel to RobotState's feed speed.");
    assertEquals(0, spindexer.motor.volts, 1e-9, "Not ready yet: don't run the spindexer.");
    ready(true);
    steps(5);
    assertEquals(V1_DoomSpiralSpindexerConstants.SPINDEXER_VOLTAGE, spindexer.motor.volts, 1e-9, "Once the shooter is ready, run the spindexer at its voltage.");
  }
}
