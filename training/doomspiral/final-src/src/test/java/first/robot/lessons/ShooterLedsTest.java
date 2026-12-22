package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import first.robot.subsystems.v1_DoomSpiral.V1_DoomSpiralRobotState;
import first.robot.subsystems.v1_DoomSpiral.shooter.V1_DoomSpiralShooterConstants.HoodGoal;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

@Tag("shooter-leds")
@DisplayName("Shooter: LEDs")
class ShooterLedsTest extends DoomSpiralLessonTest {
  @AfterEach
  void ledsOff() {
    V1_DoomSpiralRobotState.getLedStates().setShooterPrepping(false);
    V1_DoomSpiralRobotState.getLedStates().setShooterShooting(false);
  }

  @ParameterizedTest(name = "{0}, at goal {1}")
  @CsvSource({
    "SCORE, false, true, false",
    "SCORE, true, true, true",
    "FEED, false, true, false",
    "FEED, true, true, true",
    "STOW, true, false, false",
    "STOW, false, false, false"
  })
  @DisplayName("Prepping while scoring or feeding; shooting once at goal; both off otherwise")
  void leds(HoodGoal goal, boolean atGoal, boolean prepping, boolean shooting) {
    DoomShooterBench b = new DoomShooterBench();
    V1_DoomSpiralRobotState.getLedStates().setShooterPrepping(!prepping);
    V1_DoomSpiralRobotState.getLedStates().setShooterShooting(!shooting);
    b.once(b.shooter.setHoodGoal(goal));
    b.hood.atGoal = atGoal;
    b.flywheel.atGoal = atGoal;
    b.loop();
    assertEquals(prepping, V1_DoomSpiralRobotState.getLedStates().isShooterPrepping(), goal + ": the \"prepping\" LED should be " + (prepping ? "on" : "off") + ".");
    assertEquals(shooting, V1_DoomSpiralRobotState.getLedStates().isShooterShooting(), goal + (atGoal ? ", at goal" : ", not at goal yet") + ": the \"shooting\" LED should be " + (shooting ? "on" : "off") + ".");
  }
}
