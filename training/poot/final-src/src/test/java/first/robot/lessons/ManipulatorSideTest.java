package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import first.robot.FieldConstants.Reef;
import first.robot.FieldConstants.Reef.ReefPose;
import first.robot.FieldConstants.Reef.ReefState;
import first.robot.RobotState;
import first.robot.RobotState.ScoreSide;
import first.robot.subsystems.v3_Poot.superstructure.manipulator.V3_PootManipulatorConstants.ManipulatorArmState;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;

@Tag("poot-manipulator-side")
@DisplayName("Which way the arm points")
class ManipulatorSideTest extends PootLessonTest {
  @BeforeEach
  void l3() {
    StateBench.alliance("blue");
    RobotState.setReefPost(ReefPose.LEFT);
    RobotState.setReefHeight(ReefState.L3);
  }

  @AfterEach
  void putBack() {
    RobotState.setReefHeight(ReefState.STOW);
  }

  /** Near reef tag 18, turned so that {@code side} scores (see the score-side lesson). */
  private static void scoreWith(ScoreSide side) {
    Pose2d spot = ClosestTagTest.inFrontOf(18);
    Rotation2d base = Reef.reefMap.get(18).getPostSetpoint(ReefPose.LEFT).getRotation();
    StateBench.place(new Pose2d(spot.getTranslation(), base.plus(Rotation2d.fromDegrees(side == ScoreSide.RIGHT ? -70 : 100))));
    assertEquals(side, RobotState.getScoreSide(), "(The score-side lesson should pick " + side + " here.)");
  }

  private static double goalDeg(ManipulatorArmState state) {
    ManipulatorBench b = new ManipulatorBench();
    b.manipulator.setArmGoal(state);
    b.loop();
    return b.manipulator.getArmGoal().getDegrees();
  }

  @Test
  @DisplayName("Coral states mirror to the side that scores")
  void coralMirrors() {
    scoreWith(ScoreSide.RIGHT);
    assertEquals(90, goalDeg(ManipulatorArmState.SCORE), 0.01, "Scoring right: the state's own angle.");
    scoreWith(ScoreSide.LEFT);
    assertEquals(-90, goalDeg(ManipulatorArmState.SCORE), 0.01, "Scoring left: the arm points the other way. Ask the state for its angle on RobotState's score side.");
  }

  @Test
  @DisplayName("Algae states point the same way on either side")
  void algaeSame() {
    scoreWith(ScoreSide.LEFT);
    assertEquals(90, goalDeg(ManipulatorArmState.REEF_INTAKE), 0.01, "Algae states don't mirror: REEF_INTAKE is 90° whichever side would score coral.");
    assertEquals(113.378906, goalDeg(ManipulatorArmState.ALGAE_INTAKE_FLOOR), 0.01, "ALGAE_INTAKE_FLOOR doesn't mirror either.");
  }

  @Test
  @DisplayName("Setting an arm goal turns the arm's position control back on")
  void closedLoop() {
    scoreWith(ScoreSide.RIGHT);
    ManipulatorBench b = new ManipulatorBench();
    var byVoltage = b.manipulator.runArm(3);
    byVoltage.initialize();
    byVoltage.execute();
    b.loop();
    b.manipulator.setArmGoal(ManipulatorArmState.SCORE);
    b.loop();
    assertEquals(90, b.arm.positionGoal == null ? Double.NaN : b.arm.positionGoal.getDegrees(), 0.01, "After driving the arm by voltage, a new arm goal should send it to that angle again.");
  }
}
