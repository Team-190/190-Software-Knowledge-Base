package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertNotNull;

import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRoller;
import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRollerIOTalonFXSim;
import first.robot.subsystems.v1_DoomSpiral.spindexer.V1_DoomSpiralSpindexer;
import first.robot.subsystems.v1_DoomSpiral.spindexer.V1_DoomSpiralSpindexerConstants;
import first.robot.subsystems.v1_DoomSpiral.spindexer.V1_DoomSpiralSpindexerIOTalonFXSim;
import first.robot.testing.Peek;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("spindexer-wiring")
@DisplayName("Wiring the spindexer")
class SpindexerWiringTest extends DoomSpiralLessonTest {
  @Test
  @DisplayName("On the real robot, the spindexer, kicker and feeder drive TalonFX motors")
  void real() {
    assertEquals("V1_DoomSpiralSpindexerIOTalonFX", realPart("spindexer.io"), "On the real robot, the spindexer motor is a TalonFX.");
    assertEquals("GenericRollerIOTalonFX", realPart("spindexer.kicker.io"), "The kicker is a TalonFX roller.");
    assertEquals("GenericRollerIOTalonFX", realPart("spindexer.feeder.io"), "The feeder is a TalonFX roller.");
  }

  @Test
  @DisplayName("In simulation, all three are simulated, each roller with its own constants")
  void sim() {
    V1_DoomSpiralSpindexer s = simPart("spindexer");
    assertNotNull(s, "In simulation, the robot container should build the spindexer.");
    assertInstanceOf(V1_DoomSpiralSpindexerIOTalonFXSim.class, Peek.field(s, "io"), "The simulated spindexer motor.");
    GenericRoller kicker = Peek.field(s, "kicker");
    GenericRoller feeder = Peek.field(s, "feeder");
    assertInstanceOf(GenericRollerIOTalonFXSim.class, Peek.field(kicker, "io"), "The simulated kicker.");
    assertInstanceOf(GenericRollerIOTalonFXSim.class, Peek.field(feeder, "io"), "The simulated feeder.");
    assertEquals(V1_DoomSpiralSpindexerConstants.KICKER_ROLLER_CONSTANTS, Peek.field(Peek.field(kicker, "io"), "constants"), "Build the kicker's IO with the kicker's constants.");
    assertEquals(V1_DoomSpiralSpindexerConstants.FEEDER_ROLLER_CONSTANTS, Peek.field(Peek.field(feeder, "io"), "constants"), "Build the feeder's IO with the feeder's constants.");
  }
}
