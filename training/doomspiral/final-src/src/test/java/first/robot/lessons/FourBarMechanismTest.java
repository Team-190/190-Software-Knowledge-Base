package first.robot.lessons;

import first.robot.subsystems.shared.fourbarlinkage.FourBarLinkage;
import first.robot.testing.Peek;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.littletonrobotics.junction.mechanism.LoggedMechanismLigament2d;

@Tag("shared-fourbar-mechanism")
@DisplayName("Four-bar: the drawing")
class FourBarMechanismTest extends DoomSpiralLessonTest {
  private final FourBarFake io = new FourBarFake();
  private final FourBarLinkage linkage = FourBarFake.linkage(io);

  private double drawn(String... ligaments) {
    double total = 0;
    for (String name : ligaments) total += Peek.<LoggedMechanismLigament2d>field(linkage, name).getAngle();
    return total;
  }

  @Test
  @DisplayName("The drawn links point the same way as the real ones")
  void sameWay() {
    for (double[] m : FourBarAngles.MEASURED) {
      var links = FourBarAngles.at(linkage, io, m[0]);
      String at = " (motor at " + m[0] + "°)";
      FourBarAngles.sameAngle(links.get(0).rotation().getDegrees(), drawn("crank"), 0.5, "The drawn crank points the wrong way" + at + ".");
      FourBarAngles.sameAngle(links.get(1).rotation().getDegrees(), drawn("crank", "coupler"), 0.5, "The drawn coupler points the wrong way" + at + ". Each piece of the drawing is turned from the one before it.");
      FourBarAngles.sameAngle(links.get(2).rotation().getDegrees(), drawn("crank", "coupler", "follower"), 0.5, "The drawn follower points the wrong way" + at + ".");
    }
  }
}
