package first.robot.lessons;

import first.robot.commands.v1_DoomSpiral.autonomous.V1_DoomSpiralAutoDepotAndBackHub;
import first.robot.subsystems.shared.intake.IntakeConstants;
import first.robot.util.BetterAutoChooser.AutoRoutineConfiguration;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("autos-depot")
@DisplayName("Autos: Depot And Back Hub")
class AutosDepotTest extends DoomAutoTest {
  @Test
  @DisplayName("Start at path 1, intake out with rollers on, drive, then score")
  void depot() throws Exception {
    AutoRoutineConfiguration c = config(V1_DoomSpiralAutoDepotAndBackHub.class);
    List<Loop> loops = run(c, 15);
    startsAt(loops, c.startingPose().get());
    deploysWithRollers(loops, IntakeConstants.INTAKE_VOLTAGE);
    drives(loops, 1.0);
    scores(loops);
  }
}
