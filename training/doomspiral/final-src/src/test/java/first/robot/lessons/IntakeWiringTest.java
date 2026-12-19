package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertSame;

import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRollerIOSim;
import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRollerIOTalonFX;
import first.robot.subsystems.v1_DoomSpiral.V1_DoomSpiralRobotContainer;
import first.robot.subsystems.shared.fourbarlinkage.FourBarLinkageIOSim;
import first.robot.subsystems.shared.fourbarlinkage.FourBarLinkageIOTalonFX;
import first.robot.subsystems.shared.intake.Intake;
import first.robot.testing.Peek;
import java.util.function.BooleanSupplier;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("intake-wiring")
@DisplayName("Wiring the intake")
class IntakeWiringTest extends DoomSpiralLessonTest {
  private static final BooleanSupplier FAST_BUTTON = () -> false;
  private static Intake real;
  private static Intake sim;

  /** Built once each, and taken off the scheduler: only the test looks at them. */
  @BeforeAll
  static void build() {
    real = offScheduler(V1_DoomSpiralRobotContainer.realIntake(FAST_BUTTON));
    sim = offScheduler(V1_DoomSpiralRobotContainer.simIntake(FAST_BUTTON));
  }

  private static Object rollerIO(Intake intake) {
    return Peek.field(Peek.field(intake, "roller"), "io");
  }

  private static Object linkageIO(Intake intake) {
    return Peek.field(Peek.field(intake, "linkage"), "io");
  }

  @Test
  @DisplayName("On the real robot, the roller and the linkage drive TalonFX motors")
  void realMotors() {
    assertNotNull(real, "realIntake() should build the real robot's intake.");
    assertInstanceOf(GenericRollerIOTalonFX.class, rollerIO(real), "The real roller is a TalonFX.");
    assertInstanceOf(FourBarLinkageIOTalonFX.class, linkageIO(real), "The real linkage is a TalonFX.");
  }

  @Test
  @DisplayName("In simulation, the roller and the linkage are simulated")
  void simMotors() {
    assertNotNull(sim, "simIntake() should build the simulated intake.");
    assertInstanceOf(GenericRollerIOSim.class, rollerIO(sim), "The simulated roller.");
    assertInstanceOf(FourBarLinkageIOSim.class, linkageIO(sim), "The simulated linkage.");
  }

  @Test
  @DisplayName("Both use the fast-intake button they're given")
  void fastButton() {
    assertNotNull(real, "realIntake() should build the real robot's intake.");
    assertNotNull(sim, "simIntake() should build the simulated intake.");
    assertSame(FAST_BUTTON, Peek.field(real, "fastIntakeRollers"), "Pass the fast-intake button on to the real intake.");
    assertSame(FAST_BUTTON, Peek.field(sim, "fastIntakeRollers"), "Pass the fast-intake button on to the simulated intake.");
  }
}
