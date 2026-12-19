package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.pathplanner.lib.auto.NamedCommands;
import first.robot.testing.Peek;
import first.robot.testing.SimRobot;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("53-auto-chooser")
@DisplayName("53 Auto: the chooser")
class L53AutoChooserTest extends HorseLessonTest {
  private static Object chooser() {
    return Peek.field(Peek.field(SimRobot.get(), "robotContainer"), "autoChooser");
  }

  @Test
  @DisplayName("Every Horse auto is on the chooser")
  void allAutos() {
    Map<String, ?> options = Peek.field(chooser(), "options");
    for (String name : new String[] {"Back up and shoot", "Left Cheesy", "Right Cheesy", "Left Outliers", "Right Outliers"}) {
      assertTrue(options.containsKey(name), "The chooser has no \"" + name + "\". Drivers pick autos by these names.");
    }
  }

  @Test
  @DisplayName("Doing nothing is the default")
  void defaultIsNothing() {
    assertEquals("Do Nothing", Peek.field(chooser(), "defaultChoice"), "If nobody picks, the robot should sit still.");
  }

  @Test
  @DisplayName("PathPlanner's named commands for the intake are registered")
  void namedCommands() {
    assertTrue(NamedCommands.hasCommand("INTAKE"), "Paths can call INTAKE, so register it.");
    assertTrue(NamedCommands.hasCommand("STOP_INTAKE"), "And STOP_INTAKE.");
  }
}
