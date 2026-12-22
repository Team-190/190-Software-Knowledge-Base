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
class AutosChooserTest extends TurnoverLessonTest {
  @ParameterizedTest(name = "{0}")
  @ValueSource(
      strings = {
        "Left OP", "Right OP", "Right OP Bucks", "Left OP Bucks", "Left Half", "Right Half", "Depot",
        "Feed Full Right", "Feed Full Left", "Feed Middle Right", "Feed Middle Left", "Follow Depot", "Follow Depot BC"
      })
  @DisplayName("Every match auto is on the chooser, with the name drivers know it by")
  void listed(String name) {
    Object chooser = Peek.field(Peek.field(SimRobot.get(), "robotContainer"), "autoChooser");
    Map<String, ?> options = Peek.field(chooser, "options");
    assertTrue(options.containsKey(name), "Add \"" + name + "\" to the auto chooser (spelled exactly so).");
  }
}
