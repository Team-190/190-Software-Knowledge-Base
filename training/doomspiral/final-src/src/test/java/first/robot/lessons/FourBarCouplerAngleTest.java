package first.robot.lessons;

import first.robot.subsystems.shared.fourbarlinkage.FourBarLinkage;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("shared-fourbar-coupler-angle")
@DisplayName("Four-bar: the coupler angle")
class FourBarCouplerAngleTest extends DoomSpiralLessonTest {
  private final FourBarFake io = new FourBarFake();
  private final FourBarLinkage linkage = FourBarFake.linkage(io);

  private void couplerAt(int row, String where) {
    double[] m = FourBarAngles.MEASURED[row];
    double coupler = FourBarAngles.at(linkage, io, m[0]).get(1).rotation().getDegrees();
    FourBarAngles.sameAngle(m[1], coupler, 0.5, "With the intake " + where + ", the coupler points the wrong way.");
  }

  @Test
  @DisplayName("Stowed, the coupler points where the real one does")
  void stowed() {
    couplerAt(0, "stowed");
  }

  @Test
  @DisplayName("Halfway out, the coupler points where the real one does")
  void halfway() {
    couplerAt(1, "halfway out");
  }

  @Test
  @DisplayName("All the way out, the coupler points where the real one does")
  void out() {
    couplerAt(2, "all the way out");
  }
}
