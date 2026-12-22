package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import first.robot.commands.v1_DoomSpiral.V1_DoomSpiralCompositeCommands;
import first.robot.subsystems.v1_DoomSpiral.shooter.V1_DoomSpiralShooterConstants.HoodGoal;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("composite-stop")
@DisplayName("Commands: stop the shooter")
class CompositeStopTest extends DoomCompositeTest {
  @Test
  @DisplayName("Hood to STOW, spindexer to 0 V, flywheel stopped")
  void stop() {
    shooter.once(shooter.shooter.setGoal(HoodGoal.SCORE, 300));
    spindexer.once(spindexer.spindexer.setVoltage(12, 12, 12));
    start(V1_DoomSpiralCompositeCommands.stopShooterCommand(shooter.shooter, spindexer.spindexer));
    steps(3);
    assertEquals(HoodGoal.STOW, hoodGoal(), "The hood goal goes to STOW.");
    assertEquals(0, shooter.hoodDeg(), 1e-6, "So the hood goes to 0°.");
    assertEquals(0, spindexer.motor.volts, 1e-9, "The spindexer gets 0 V.");
    assertNull(shooter.flywheel.velocityGoal, "The flywheel stops (no speed goal any more).");
  }
}
