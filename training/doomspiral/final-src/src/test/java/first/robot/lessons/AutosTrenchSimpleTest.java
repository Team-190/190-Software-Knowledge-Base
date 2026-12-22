package first.robot.lessons;

import first.robot.commands.v1_DoomSpiral.autonomous.V1_DoomSpiralAutoLeftTrenchSimple;
import first.robot.commands.v1_DoomSpiral.autonomous.V1_DoomSpiralAutoRightTrenchSimple;
import first.robot.subsystems.shared.intake.IntakeConstants;
import first.robot.util.BetterAutoChooser.AutoRoutineConfiguration;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

@Tag("autos-trench-simple")
@DisplayName("Autos: Trench Simple")
class AutosTrenchSimpleTest extends DoomAutoTest {
  @ParameterizedTest(name = "{0}")
  @ValueSource(strings = {"Left", "Right"})
  @DisplayName("Start in place, intake out with rollers on, drive the trench, then score while aiming")
  void trench(String side) throws Exception {
    AutoRoutineConfiguration c = config(side.equals("Left") ? V1_DoomSpiralAutoLeftTrenchSimple.class : V1_DoomSpiralAutoRightTrenchSimple.class);
    List<Loop> loops = run(c, 14);
    startsAt(loops, c.startingPose().get());
    deploysWithRollers(loops, IntakeConstants.INTAKE_VOLTAGE);
    drives(loops, 1.0);
    scores(loops);
  }
}
