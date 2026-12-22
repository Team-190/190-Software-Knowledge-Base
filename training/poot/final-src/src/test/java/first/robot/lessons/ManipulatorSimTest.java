package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import edu.wpi.team190.gompeilib.core.utility.control.Gains;
import edu.wpi.team190.gompeilib.core.utility.phoenix.GainSlot;
import edu.wpi.team190.gompeilib.subsystems.arm.ArmIO.ArmIOInputs;
import first.robot.subsystems.v3_Poot.superstructure.manipulator.V3_PootManipulatorArmIOSim;
import first.robot.subsystems.v3_Poot.superstructure.manipulator.V3_PootManipulatorConstants;
import first.robot.testing.Peek;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.controller.ArmFeedforward;
import org.wpilib.math.geometry.Rotation2d;

/** The simulated manipulator arm: its feedforward, then its control loop. */
class ManipulatorSimTest extends PootLessonTest {
  private static V3_PootManipulatorArmIOSim sim() {
    return new V3_PootManipulatorArmIOSim(V3_PootManipulatorConstants.ARM_CONSTANTS);
  }

  @Test
  @Tag("poot-manipulator-sim-ff")
  @DisplayName("Each gain slot's feedforward uses that slot's kS, kG, kV and kA")
  void feedforward() {
    V3_PootManipulatorArmIOSim io = sim();
    Gains[] gains = {V3_PootManipulatorConstants.EMPTY_GAINS, V3_PootManipulatorConstants.CORAL_GAINS, V3_PootManipulatorConstants.ALGAE_GAINS};
    GainSlot[] slots = {GainSlot.ZERO, GainSlot.ONE, GainSlot.TWO};
    for (int i = 0; i < 3; i++) {
      io.setGainSlot(slots[i]);
      ArmFeedforward ff = Peek.field(io, "feedforward");
      String where = " for slot " + i + " should be that slot's gain. WPILib's ArmFeedforward takes (kS, kG, kV, kA), in that order.";
      assertEquals(gains[i].getKS(), ff.getKs(), 1e-9, "kS" + where);
      assertEquals(gains[i].getKG(), ff.getKg(), 1e-9, "kG" + where);
      assertEquals(gains[i].getKV(), ff.getKv(), 1e-9, "kV" + where);
      assertEquals(gains[i].getKA(), ff.getKa(), 1e-9, "kA" + where);
    }
  }

  /** Sends the arm (resting at 0°) to {@code fromDeg}, then to {@code toDeg}; returns where it ends up. */
  private static double drive(V3_PootManipulatorArmIOSim io, double fromDeg, double toDeg, int loops, double[] passedThroughZero) {
    ArmIOInputs in = new ArmIOInputs();
    if (fromDeg != 0) {
      io.setPositionGoal(Rotation2d.fromDegrees(fromDeg));
      for (int i = 0; i < 150; i++) io.updateInputs(in);
    }
    io.setPositionGoal(Rotation2d.fromDegrees(toDeg));
    for (int i = 0; i < loops; i++) {
      io.updateInputs(in);
      passedThroughZero[0] = Math.min(passedThroughZero[0], Math.abs(in.position.getDegrees()));
    }
    return in.position.getDegrees();
  }

  @Test
  @Tag("poot-manipulator-sim-control")
  @DisplayName("Given a goal, the simulated arm goes there and holds it")
  void reachesGoal() {
    double[] low = {999};
    double at = drive(sim(), 0, 60, 150, low);
    assertEquals(60, at, 5, "After 3 s the arm should be at its 60° goal, and holding. Each loop: PID toward the goal, plus the feedforward.");
  }

  @Test
  @Tag("poot-manipulator-sim-control")
  @DisplayName("From 170° to -170°, it goes the short way round")
  void shortWay() {
    double[] low = {999};
    double at = drive(sim(), 170, -170, 150, low);
    assertEquals(-170, at, 5, "The arm should get to 170°, then to -170°.");
    assertTrue(low[0] > 90, "It passed " + low[0] + "° on the way: the short way from 170° to -170° goes through 180°, not 0°.");
  }
}
