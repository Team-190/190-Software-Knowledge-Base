package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.wpilib.units.Units.Meters;

import first.robot.subsystems.v2_Redundancy.superstructure.intake.V2_RedundancyIntakeConstants;
import first.robot.subsystems.v2_Redundancy.superstructure.intake.V2_RedundancyIntakeConstants.IntakeExtensionState;
import first.robot.subsystems.v2_Redundancy.superstructure.intake.V2_RedundancyIntakeConstants.IntakeRollerState;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

/** Redundancy's floor intake: the slide, its periodic, coral by current, and homing. */
class RedIntakeTest extends RedundancyLessonTest {
  @Test
  @Tag("red-intake-slide")
  @DisplayName("One motor turn moves the slide 0.0266 m")
  void slide() {
    var c = V2_RedundancyIntakeConstants.EXTENSION_CONSTANTS;
    double perMotorTurn = 2 * Math.PI * c.drumRadius / c.extensionGearRatio;
    assertEquals(3.0, c.extensionGearRatio, 1e-9, "The gearbox is 3:1: three motor turns for each pulley turn.");
    assertEquals(0.0266, perMotorTurn, 1e-4, "Each pulley turn moves the slide 0.0798 m, which is once around a drum: 2 pi r = 0.0798.");
  }

  @Test
  @Tag("red-intake-periodic")
  @DisplayName("The slide gets its goal and the roller its voltage")
  void periodic() {
    RedBench b = new RedBench();
    b.intake.setExtensionGoal(IntakeExtensionState.INTAKE);
    b.intake.setRollerGoal(IntakeRollerState.INTAKE);
    b.loops(2);
    assertNotNull(b.slide.goalMeters, "The slide was never sent a position goal.");
    assertEquals(IntakeExtensionState.INTAKE.getDistance(), b.slide.goalMeters, 1e-6, "Send the slide the goal's distance.");
    assertEquals(IntakeRollerState.INTAKE.getVoltage(), b.intakeRoller.volts, 1e-6, "Send the roller its goal's voltage.");
    b.intake.setExtensionGoal(IntakeExtensionState.STOW);
    b.intake.setRollerGoal(IntakeRollerState.STOP);
    b.loops(2);
    assertEquals(0, b.slide.goalMeters, 1e-6, "Change the goal, and the slide gets the new one.");
    assertEquals(0, b.intakeRoller.volts, 1e-6, "Change the roller's goal, and it gets the new voltage.");
  }

  @Test
  @Tag("red-intake-has-coral")
  @DisplayName("Coral jammed against the rollers makes the slide push hard")
  void hasCoral() {
    RedBench b = new RedBench();
    b.slide.torqueAmps = 10;
    b.loop();
    assertFalse(b.intake.hasCoral(), "10 A is just the slide moving: no coral.");
    b.slide.torqueAmps = 35;
    b.loop();
    assertTrue(b.intake.hasCoral(), "35 A: something is pushing back. That's coral.");
    b.slide.torqueAmps = -35;
    b.loop();
    assertTrue(b.intake.hasCoral(), "Pushing hard the other way counts too.");
  }

  @Test
  @Tag("red-intake-homing")
  @DisplayName("Homing drives the slide in until it stalls, then calls that zero")
  void homing() {
    RedBench b = new RedBench();
    b.slide.meters = 0.2;
    b.loop();
    double[] lowestVolts = {0};
    int loops =
        b.run(
            b.intake.homingSequence(),
            300,
            () -> {
              if (b.slide.volts != null) lowestVolts[0] = Math.min(lowestVolts[0], b.slide.volts);
              // A hard stop at -0.1 m: the motor stalls and its current shoots up.
              if (b.slide.meters <= -0.1) {
                b.slide.meters = -0.1;
                b.slide.torqueAmps = 60;
              } else {
                b.slide.torqueAmps = 5;
              }
            });
    assertTrue(lowestVolts[0] < 0, "Homing should drive the slide in (a negative voltage).");
    assertNotEquals(-1, loops, "Homing should end when the slide stalls against the hard stop.");
    assertNotNull(b.slide.seededTo, "At the hard stop, tell the slide's encoder where it is.");
    assertEquals(0, b.slide.seededTo.in(Meters), 1e-6, "The hard stop is zero.");
    assertEquals(0, b.slide.volts == null ? 0 : b.slide.volts, 1e-6, "Once homed, stop pushing.");
  }
}
