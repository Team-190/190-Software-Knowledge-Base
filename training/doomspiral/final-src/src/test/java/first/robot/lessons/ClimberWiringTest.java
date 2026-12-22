package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.wpilib.units.Units.Radians;

import edu.wpi.team190.gompeilib.subsystems.arm.ArmIOTalonFXSim;
import first.robot.subsystems.shared.climber.Climber;
import first.robot.testing.Peek;
import java.util.function.Supplier;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.units.measure.Angle;

@Tag("climber-wiring")
@DisplayName("Wiring the climber")
class ClimberWiringTest extends DoomSpiralLessonTest {
  @Test
  @DisplayName("On the real robot, the arm drives a TalonFX")
  void real() {
    assertEquals("ArmIOTalonFX", realPart("climber.arm.io"), "On the real robot, the climber arm is a TalonFX.");
  }

  @Test
  @DisplayName("In simulation, the arm is simulated and the roll is 0")
  void sim() {
    Climber c = simPart("climber");
    assertNotNull(c, "In simulation, the robot container should build the climber.");
    assertInstanceOf(ArmIOTalonFXSim.class, Peek.field(Peek.field(c, "arm"), "io"), "The simulated arm.");
    Supplier<Angle> roll = Peek.field(c, "rollSupplier");
    assertEquals(0, roll.get().in(Radians), 1e-9, "In simulation the robot never tips: the roll is always 0.");
  }
}
