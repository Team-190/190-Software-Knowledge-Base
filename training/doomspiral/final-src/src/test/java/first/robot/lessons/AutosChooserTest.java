package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.testing.Peek;
import first.robot.testing.SimRobot;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

@Tag("autos-chooser")
@DisplayName("Autos: the chooser")
class AutosChooserTest extends DoomSpiralLessonTest {
  @ParameterizedTest(name = "{0}")
  @ValueSource(
      strings = {
        "Left Trench Simple", "Left Trench Anti Bucks", "Right Trench Simple", "Right Trench Anti Bucks",
        "Depot And Back Hub", "Climb", "Left Trench Simple Crosses", "Right Trench Simple Crosses",
        "Left Trench Anti Bucks Crosses", "Right Trench Anti Bucks Crosses"
      })
  @DisplayName("Every auto is on the chooser, with the name drivers know it by")
  void listed(String name) {
    Object chooser = Peek.field(Peek.field(SimRobot.get(), "robotContainer"), "autoChooser");
    Map<String, ?> routines = Peek.field(chooser, "autoRoutines");
    assertTrue(routines.containsKey(name), "Add \"" + name + "\" to the auto chooser (spelled exactly so).");
  }
}
