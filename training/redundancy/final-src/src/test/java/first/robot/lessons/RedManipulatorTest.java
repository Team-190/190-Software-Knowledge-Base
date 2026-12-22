package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.RobotState;
import first.robot.subsystems.v2_Redundancy.superstructure.manipulator.V2_RedundancyManipulatorConstants;
import first.robot.subsystems.v2_Redundancy.superstructure.manipulator.V2_RedundancyManipulatorConstants.ManipulatorArmState;
import first.robot.subsystems.v2_Redundancy.superstructure.manipulator.V2_RedundancyManipulatorConstants.ManipulatorRollerState;
import first.robot.subsystems.v2_Redundancy.superstructure.manipulator.V2_RedundancyManipulatorRollerIO.V2_RedundancyManipulatorRollerIOInputs;
import first.robot.subsystems.v2_Redundancy.superstructure.manipulator.V2_RedundancyManipulatorRollerIOSim;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.geometry.Rotation2d;

/** Redundancy's manipulator: its roller sim, algae by feel, holding, at-goal and homing. */
class RedManipulatorTest extends RedundancyLessonTest {
  @AfterEach
  void forget() {
    RobotState.setHasAlgae(false);
    RobotState.setIntakingAlgae(false);
  }

  @Test
  @Tag("red-manipulator-roller-sim")
  @DisplayName("The simulated roller speeds up with voltage, and reports it")
  void rollerSim() {
    V2_RedundancyManipulatorRollerIOSim sim = new V2_RedundancyManipulatorRollerIOSim();
    V2_RedundancyManipulatorRollerIOInputs in = new V2_RedundancyManipulatorRollerIOInputs();
    sim.setVoltage(6);
    sim.updateInputs(in);
    double first = in.velocityRadiansPerSecond;
    for (int i = 0; i < 10; i++) sim.updateInputs(in);
    assertTrue(in.velocityRadiansPerSecond > first && in.velocityRadiansPerSecond > 0, "With 6 V, the roller should speed up (velocityRadiansPerSecond rising).");
    assertTrue(in.accelerationRadiansPerSecondSquared > 0, "While it speeds up, report its acceleration.");
    assertEquals(6, in.appliedVolts, 1e-6, "Report the voltage you applied.");
    sim.setVoltage(20);
    sim.updateInputs(in);
    assertEquals(12, in.appliedVolts, 1e-6, "A motor can't get more than 12 V: clamp it.");
  }

  @Test
  @Tag("red-manipulator-has-algae")
  @DisplayName("While intaking algae, a slow, steady roller means a ball")
  void hasAlgae() {
    RedBench b = new RedBench();
    RobotState.setIntakingAlgae(true);
    b.roller.velocity = 40;
    b.roller.acceleration = 0;
    b.loop();
    assertTrue(b.manipulator.hasAlgae(), "Intaking algae, the roller is slow (40 rad/s) and steady: there's a ball.");
    b.roller.velocity = 300;
    b.loop();
    assertFalse(b.manipulator.hasAlgae(), "A roller spinning fast (300 rad/s) is empty.");
    b.roller.velocity = 40;
    b.roller.acceleration = 3000;
    b.loop();
    assertFalse(b.manipulator.hasAlgae(), "Slow but speeding up hard: it's just starting, not holding a ball.");
    RobotState.setIntakingAlgae(false);
    b.roller.acceleration = 0;
    b.loop();
    assertFalse(b.manipulator.hasAlgae(), "Not intaking algae, a slow roller means nothing: it's just stopped.");
  }

  private static double expectedHold(double amps) {
    double x = Math.abs(amps);
    double y = x <= 20 ? -0.0003 * x * x * x + 0.0124286 * x * x - 0.241071 * x + 4.00643 : 0.0005 * x * x - 0.1015 * x + 3.7425;
    return Math.clamp(1.25 * y, 0.10, ManipulatorRollerState.ALGAE_INTAKE.getVoltage() / 1.5);
  }

  @Test
  @Tag("red-manipulator-hold")
  @DisplayName("Holding algae, the roller squeezes by the team's curve")
  void hold() {
    RedBench b = new RedBench();
    RobotState.setHasAlgae(true);
    for (double amps : new double[] {0, 10, 20, 30, -10, 80}) {
      b.roller.torqueAmps = amps;
      b.loop(); // reads the current
      b.loop(); // and squeezes by it
      assertEquals(expectedHold(amps), b.roller.volts, 0.01, "At " + amps + " A of roller current, the hold voltage should be " + expectedHold(amps) + " V. Check the curve's pieces, the 1.25, and the clamp.");
    }
  }

  @Test
  @Tag("red-manipulator-at-goal")
  @DisplayName("At goal only within tolerance")
  void atGoal() {
    RedBench b = new RedBench();
    b.manipulator.setAlgaeArmGoal(ManipulatorArmState.PROCESSOR);
    b.arm.position = ManipulatorArmState.PROCESSOR.getAngle();
    b.loop();
    assertTrue(b.manipulator.algaeArmAtGoal(), "The arm is right at its goal.");
    b.arm.position = ManipulatorArmState.PROCESSOR.getAngle().plus(Rotation2d.fromDegrees(30));
    b.arm.positionGoal = null;
    b.loop();
    assertFalse(b.manipulator.algaeArmAtGoal(), "The arm is 30 degrees past its goal: not there yet.");
  }

  @Test
  @Tag("red-manipulator-homing")
  @DisplayName("Homing claims the top, drives down until it stalls, then calls that the bottom")
  void homing() {
    RedBench b = new RedBench();
    var params = V2_RedundancyManipulatorConstants.ARM_CONSTANTS.armParameters;
    b.arm.position = Rotation2d.fromDegrees(10);
    b.loop();
    Rotation2d[] claimed = {null};
    double[] lowest = {0};
    int[] loopsDown = {0};
    int loops =
        b.run(
            b.manipulator.homingSequence(),
            300,
            () -> {
              if (claimed[0] == null && b.arm.seededTo != null) claimed[0] = b.arm.seededTo;
              if (b.arm.volts != null && b.arm.volts < 0) {
                lowest[0] = Math.min(lowest[0], b.arm.volts);
                loopsDown[0]++;
              }
              // The arm hits bottom after 10 loops of driving down.
              b.arm.torqueAmps = loopsDown[0] >= 10 ? 60 : 5;
            });
    assertNotNull(claimed[0], "Start by telling the arm's encoder it's at the top.");
    assertEquals(params.maxAngle().getDegrees(), claimed[0].getDegrees(), 0.01, "Claim the top of travel, so the soft limit lets the arm drive all the way down.");
    assertTrue(lowest[0] < 0, "Drive the arm down (a negative voltage).");
    assertNotEquals(-1, loops, "Homing should end when the arm stalls at the bottom.");
    assertEquals(params.minAngle().getDegrees(), b.arm.seededTo.getDegrees(), 0.01, "At the bottom, tell the encoder it's at the lowest angle.");
    assertTrue(b.arm.volts == null || Math.abs(b.arm.volts) < 1e-6, "Once homed, stop driving down.");
  }
}
