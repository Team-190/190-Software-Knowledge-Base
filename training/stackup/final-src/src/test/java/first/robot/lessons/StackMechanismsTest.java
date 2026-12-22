package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.subsystems.shared.elevator.ElevatorConstants.ElevatorPositions;
import first.robot.subsystems.shared.funnel.FunnelConstants.FunnelState;
import first.robot.subsystems.v1_StackUp.manipulator.V1_StackUpManipulatorConstants;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.command2.Command;
import org.wpilib.hardware.hal.RobotMode;

/** StackUp's mechanism commands: elevator, funnel, manipulator. */
class StackMechanismsTest extends StackUpLessonTest {
  @Test
  @Tag("stack-elevator-command")
  @DisplayName("The height command needs the elevator, sets the goal once, and is done")
  void elevatorCommand() {
    enable(RobotMode.TELEOPERATED);
    try (StackBench b = new StackBench()) {
      Command c = b.elevator.setPosition(ElevatorPositions.L2);
      assertTrue(c.getRequirements().contains(b.elevator), "The command should require the elevator, so two heights can't fight.");
      int loops = b.run(c, 10, () -> {});
      assertNotEquals(-1, loops, "Setting a height is a one-time thing: the command should end right away.");
      b.loop();
      assertNotNull(b.elevatorMotor.goalMeters, "The elevator got no height.");
      assertEquals(ElevatorPositions.L2.getPosition(), b.elevatorMotor.goalMeters, 1e-6, "The elevator should head for L2.");
    }
  }

  @Test
  @Tag("stack-elevator-voltage")
  @DisplayName("The voltage command drives the elevator while it runs, and stops it after")
  void elevatorVoltage() {
    enable(RobotMode.TELEOPERATED);
    try (StackBench b = new StackBench()) {
      Command c = b.elevator.setVoltage(3);
      assertTrue(c.getRequirements().contains(b.elevator), "The command should require the elevator.");
      assertEquals(-1, b.run(c, 5, () -> {}), "It keeps driving while it runs: it shouldn't end by itself.");
      assertEquals(3, b.elevatorMotor.volts == null ? 0 : b.elevatorMotor.volts, 1e-6, "While it runs, the elevator gets 3 V.");
      c.cancel();
      b.loops(2);
      assertEquals(0, b.elevatorMotor.volts == null ? 0 : b.elevatorMotor.volts, 1e-6, "When it ends, stop the elevator (0 V).");
    }
  }

  @Test
  @Tag("stack-funnel-intake")
  @DisplayName("The funnel opens, closes on coral, and pulls until the manipulator has it")
  void funnelIntake() {
    enable(RobotMode.TELEOPERATED);
    try (StackBench b = new StackBench()) {
      boolean[] locked = {false};
      b.funnelBench.funnel.setClapDaddyGoal(FunnelState.CLOSED);
      Command c = b.funnel.intakeCoral(() -> locked[0]);
      assertEquals(-1, b.run(c, 3, () -> {}), "(No coral yet: it keeps going.)");
      assertEquals(FunnelState.OPENED, b.funnelBench.funnel.getClapDaddyGoal(), "Start by opening the funnel to catch coral.");
      assertEquals(12, b.funnelBench.roller.volts, 1e-6, "Run the funnel roller (12 V) the whole time.");
      b.funnelBench.beam = true;
      b.loops(6);
      assertEquals(FunnelState.CLOSED, b.funnelBench.funnel.getClapDaddyGoal(), "The funnel sees coral: close on it.");
      assertEquals(12, b.funnelBench.roller.volts, 1e-6, "Keep pulling until the manipulator has it.");
      assertTrue(c.isScheduled(), "The manipulator doesn't have it yet: keep going.");
      locked[0] = true;
      b.loops(3);
      assertFalse(c.isScheduled(), "The manipulator has it: done.");
      assertEquals(FunnelState.OPENED, b.funnelBench.funnel.getClapDaddyGoal(), "At the end, open again.");
      assertEquals(0, b.funnelBench.roller.volts, 1e-6, "At the end, stop the roller.");
    }
  }

  @Test
  @Tag("stack-manipulator-has-coral")
  @DisplayName("Coral in the roller makes it draw extra current")
  void hasCoral() {
    enable(RobotMode.TELEOPERATED);
    try (StackBench b = new StackBench()) {
      b.roller.torqueAmps = 10;
      b.loop();
      assertFalse(b.manipulator.hasCoral(), "10 A is an empty roller.");
      b.roller.torqueAmps = 50;
      b.loop();
      assertTrue(b.manipulator.hasCoral(), "50 A: there's coral in the roller.");
      b.roller.torqueAmps = -50;
      b.loop();
      assertTrue(b.manipulator.hasCoral(), "Pulling hard the other way counts too.");
    }
  }

  @Test
  @Tag("stack-manipulator-intake")
  @DisplayName("Intake runs the roller until there's coral, ignoring the start-up spike")
  void intake() {
    enable(RobotMode.TELEOPERATED);
    try (StackBench b = new StackBench()) {
      double intakeVolts = V1_StackUpManipulatorConstants.VOLTAGES.INTAKE_VOLTS().get();
      int[] n = {0};
      int loops =
          b.run(
              b.manipulator.intakeCoral(),
              100,
              () -> {
                n[0]++;
                // A spike as the motor starts (the first 5 loops), then nothing until coral arrives at loop 30.
                b.roller.torqueAmps = n[0] <= 5 || n[0] >= 30 ? 60 : 5;
              });
      assertTrue(loops == -1 || loops >= 30, "The current spike when the motor starts isn't coral: keep intaking (it ended after " + loops + " loops).");
      assertNotEquals(-1, loops, "Coral is in (the current jumped): the intake should end.");
      assertEquals(0, b.roller.volts, 1e-6, "When it ends, stop the roller.");
    }
    try (StackBench b = new StackBench()) {
      double intakeVolts = V1_StackUpManipulatorConstants.VOLTAGES.INTAKE_VOLTS().get();
      assertEquals(-1, b.run(b.manipulator.intakeCoral(), 30, () -> b.roller.torqueAmps = 5), "No coral: keep intaking.");
      assertEquals(intakeVolts, b.roller.volts, 1e-6, "While intaking, run the roller at the intake voltage.");
    }
  }

  @Test
  @Tag("stack-manipulator-rotations")
  @DisplayName("Has the roller turned backward this far?")
  void rotations() {
    enable(RobotMode.TELEOPERATED);
    try (StackBench b = new StackBench()) {
      b.roller.radians = -1;
      b.loop();
      assertFalse(b.manipulator.getManipulatorRotationsIn(3), "It's turned back only 1 rad, not 3.");
      b.roller.radians = -5;
      b.loop();
      assertTrue(b.manipulator.getManipulatorRotationsIn(3), "It's turned back 5 rad: that's at least 3.");
      b.roller.radians = 5;
      b.loop();
      assertFalse(b.manipulator.getManipulatorRotationsIn(3), "Turning forward doesn't count.");
    }
  }

  @Test
  @Tag("stack-manipulator-algae-arm")
  @DisplayName("Toggling the algae arm runs the roller backward a fixed amount, from wherever it is")
  void algaeArm() {
    enable(RobotMode.TELEOPERATED);
    try (StackBench b = new StackBench()) {
      b.roller.radians = 7;
      b.loop();
      double[] lowest = {0};
      int loops = b.run(b.manipulator.toggleAlgaeArm(), 200, () -> lowest[0] = Math.min(lowest[0], b.roller.volts));
      double turned = 7 - b.roller.radians;
      double want = V1_StackUpManipulatorConstants.MANIPULATOR_TOGGLE_ARM_ROTATION_RADIANS;
      assertTrue(lowest[0] < 0, "Run the roller backward (a negative voltage).");
      assertNotEquals(-1, loops, "Stop once it's turned back " + want + " rad.");
      assertTrue(turned >= want && turned < want + 2, "It should turn back " + want + " rad from where it started (it turned " + turned + ").");
      assertEquals(0, b.roller.volts, 1e-6, "Then stop the roller.");
    }
  }
}
