package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertNotNull;

import edu.wpi.team190.gompeilib.subsystems.generic.flywheel.GenericFlywheelIOTalonFXSim;
import first.robot.subsystems.shared.hood.HoodIOTalonFXSim;
import first.robot.subsystems.v1_DoomSpiral.shooter.V1_DoomSpiralShooter;
import first.robot.testing.Peek;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("shooter-wiring")
@DisplayName("Wiring the shooter")
class ShooterWiringTest extends DoomSpiralLessonTest {
  @Test
  @DisplayName("On the real robot, the flywheel and hood drive TalonFX motors")
  void real() {
    assertEquals("GenericFlywheelIOTalonFX", realPart("shooter.flywheel.io"), "On the real robot, the flywheel is a TalonFX.");
    assertEquals("HoodIOTalonFX", realPart("shooter.hood.io"), "On the real robot, the hood is a TalonFX.");
  }

  @Test
  @DisplayName("In simulation, both are simulated")
  void sim() {
    V1_DoomSpiralShooter s = simPart("shooter");
    assertNotNull(s, "In simulation, the robot container should build the shooter.");
    assertInstanceOf(GenericFlywheelIOTalonFXSim.class, Peek.field(Peek.field(s, "flywheel"), "io"), "The simulated flywheel.");
    assertInstanceOf(HoodIOTalonFXSim.class, Peek.field(Peek.field(s, "hood"), "io"), "The simulated hood.");
  }
}
