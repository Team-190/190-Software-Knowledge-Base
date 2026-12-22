package first.robot.lessons;

import first.robot.commands.v1_DoomSpiral.autonomous.V1_DoomSpiralAutoLeftTrenchAntiBucksCrosses;
import first.robot.commands.v1_DoomSpiral.autonomous.V1_DoomSpiralAutoLeftTrenchSimpleCrosses;
import first.robot.commands.v1_DoomSpiral.autonomous.V1_DoomSpiralAutoRightTrenchAntiBucksCrosses;
import first.robot.commands.v1_DoomSpiral.autonomous.V1_DoomSpiralAutoRightTrenchSimpleCrosses;
import first.robot.subsystems.shared.intake.IntakeConstants;
import first.robot.util.BetterAutoChooser.AutoRoutineConfiguration;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

@Tag("autos-crosses")
@DisplayName("Autos: the crosses")
class AutosCrossesTest extends DoomAutoTest {
  @ParameterizedTest(name = "{0}")
  @ValueSource(strings = {"Left Simple", "Right Simple", "Left Anti Bucks", "Right Anti Bucks"})
  @DisplayName("Start in place, intake out with rollers on, cross the field, then score while aiming")
  void crosses(String name) throws Exception {
    Class<?> auto =
        switch (name) {
          case "Left Simple" -> V1_DoomSpiralAutoLeftTrenchSimpleCrosses.class;
          case "Right Simple" -> V1_DoomSpiralAutoRightTrenchSimpleCrosses.class;
          case "Left Anti Bucks" -> V1_DoomSpiralAutoLeftTrenchAntiBucksCrosses.class;
          default -> V1_DoomSpiralAutoRightTrenchAntiBucksCrosses.class;
        };
    AutoRoutineConfiguration c = config(auto);
    List<Loop> loops = run(c, 18);
    startsAt(loops, c.startingPose().get());
    deploysWithRollers(loops, IntakeConstants.INTAKE_VOLTAGE);
    drives(loops, 2.0);
    scores(loops);
  }
}
