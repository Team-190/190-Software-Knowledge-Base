package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.v3_Horse.commands.V3_HorseDriveCommands;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.geometry.Translation2d;

@Tag("10-deadband")
@DisplayName("10 Joystick deadband")
class L10DeadbandTest extends HorseLessonTest {
  private static final double DEADBAND = HorseDrive.deadband();

  private static Translation2d stick(double x, double y) {
    return V3_HorseDriveCommands.shapeStick(x, y, DEADBAND);
  }

  @Test
  @DisplayName("A stick that is barely pushed counts as not pushed")
  void smallPushIgnored() {
    assertEquals(0, stick(DEADBAND * 0.5, 0).getNorm(), 1e-9, "A worn stick rests a little off center. That shouldn't drive the robot.");
    assertEquals(0, V3_HorseDriveCommands.shapeTurn(-DEADBAND * 0.5, DEADBAND), 1e-9, "The turn stick needs a deadband too.");
  }

  @Test
  @DisplayName("A stick pushed all the way is full speed, in the direction it's pushed")
  void fullPush() {
    Translation2d full = stick(0, 1);
    assertEquals(1, full.getNorm(), 1e-6, "All the way should be a magnitude of 1.");
    assertEquals(0, full.getX(), 1e-6, "Pushed straight left, there should be no forward part.");
    assertEquals(1, V3_HorseDriveCommands.shapeTurn(1, DEADBAND), 1e-6, "The turn stick all the way should be 1.");
    assertEquals(-1, V3_HorseDriveCommands.shapeTurn(-1, DEADBAND), 1e-6, "Turning the other way keeps its sign.");
  }

  @Test
  @DisplayName("Diagonal pushes keep their direction")
  void diagonal() {
    Translation2d d = stick(0.6, 0.6);
    assertTrue(d.getNorm() > 0.3, "A firm diagonal push should come out as a real push.");
    assertEquals(d.getX(), d.getY(), 1e-6, "A push up-and-left at 45° should come out at 45°.");
  }

  @Test
  @DisplayName("Half a push is much less than half speed, for fine control")
  void squared() {
    double half = stick(0.5, 0).getNorm();
    assertTrue(half > 0 && half < 0.4, "Half a push came out as " + half + ". Small pushes should be gentle, so the magnitude grows faster than the stick.");
  }
}
