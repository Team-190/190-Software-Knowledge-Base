package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import first.robot.subsystems.shared.fourbarlinkage.FourBarLinkage;
import first.robot.subsystems.shared.fourbarlinkage.FourBarLinkageConstants.LinkageState;
import first.robot.subsystems.shared.intake.IntakeConstants;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.geometry.Translation3d;

@Tag("shared-fourbar-joints")
@DisplayName("Four-bar: the joints")
class FourBarJointsTest extends DoomSpiralLessonTest {
  private final FourBarFake io = new FourBarFake();
  private final FourBarLinkage linkage = FourBarFake.linkage(io);

  private static Translation3d joint(List<LinkageState> links, int i) {
    return links.get(i).pose().getTranslation();
  }

  @Test
  @DisplayName("Every link is as long as it really is, wherever the intake is")
  void lengths() {
    var l = IntakeConstants.LINKAGE_CONSTANTS.linkLengths;
    for (double[] m : FourBarAngles.MEASURED) {
      var links = FourBarAngles.at(linkage, io, m[0]);
      Translation3d a = joint(links, 0), b = joint(links, 1), c = joint(links, 2), d = joint(links, 3);
      String at = " (motor at " + m[0] + "°)";
      assertEquals(l.AB(), b.getDistance(a), 1e-3, "The crank's end is the wrong distance from its pivot" + at + ".");
      assertEquals(l.BC(), c.getDistance(b), 1e-3, "The coupler's two joints are the wrong distance apart" + at + ".");
      assertEquals(l.DA(), d.getDistance(a), 1e-3, "The ground link's joints are the wrong distance apart" + at + ".");
      assertEquals(l.CD(), d.getDistance(c), 1e-3, "The follower doesn't reach from the coupler to the ground joint" + at + ". Does the loop close?");
    }
  }

  @Test
  @DisplayName("The follower points where the real one does")
  void follower() {
    for (double[] m : FourBarAngles.MEASURED) {
      double follower = FourBarAngles.at(linkage, io, m[0]).get(2).rotation().getDegrees();
      FourBarAngles.sameAngle(m[2], follower, 0.5, "With the motor at " + m[0] + "°, the follower points the wrong way.");
    }
  }
}
