package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.wpilib.units.Units.Volts;

import first.robot.commands.v2_Turnover.V2_TurnoverCompositeCommands;
import first.robot.subsystems.v2_Turnover.clopper.V2_TurnoverClopperConstants;
import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShooterConstants.ShooterGoal;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

@Tag("composite-score-or-feed")
@DisplayName("Commands: score or feed")
class CompositeScoreOrFeedTest extends TurnoverCompositeTest {
  private boolean invert;

  @ParameterizedTest(name = "in zone: {0}, swapped: {1} → {2}")
  @CsvSource({"true, false, SCORE", "false, false, FEED", "true, true, FEED", "false, true, SCORE"})
  @DisplayName("It scores in your zone and feeds outside it, swapped while the swap button is held")
  void goal(boolean inZone, boolean swapped, ShooterGoal expected) {
    ShooterBench.robotState("inAllianceZone", inZone);
    invert = swapped;
    schedule(V2_TurnoverCompositeCommands.scoreOrFeedCommand(bench.shooter, clopper.clopper, () -> invert));
    loopsOf(3);
    assertEquals(expected, bench.shooter.getShooterGoal(), "Pick SCORE or FEED from where the robot is, then swap if asked.");
  }

  @Test
  @DisplayName("It follows the robot as it crosses into its zone")
  void follows() {
    ShooterBench.robotState("inAllianceZone", false);
    schedule(V2_TurnoverCompositeCommands.scoreOrFeedCommand(bench.shooter, clopper.clopper, () -> false));
    loopsOf(2);
    ShooterBench.robotState("inAllianceZone", true);
    loopsOf(2);
    assertEquals(ShooterGoal.SCORE, bench.shooter.getShooterGoal(), "Choose again every loop: the robot just drove into its zone.");
  }

  @Test
  @DisplayName("It runs the hopper when the shooter is ready")
  void hopper() {
    schedule(V2_TurnoverCompositeCommands.scoreOrFeedCommand(bench.shooter, clopper.clopper, () -> false));
    shooterReady();
    loopsOf(4);
    assertEquals(V2_TurnoverClopperConstants.ROLLER_FLOOR_FEED_VOLTAGE.in(Volts), clopper.floor.v(), 1e-9, "Ready to score: feed the shooter.");
  }
}
