package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.wpilib.units.Units.Degrees;
import static org.wpilib.units.Units.Volts;

import edu.wpi.team190.gompeilib.core.utility.Setpoint;
import first.robot.subsystems.shared.hood.Hood;
import first.robot.subsystems.shared.hood.HoodState;
import first.robot.testing.Peek;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.units.measure.Angle;
import org.wpilib.units.measure.Voltage;

@Tag("shared-hood-goals")
@DisplayName("Hood: goals")
class HoodGoalsTest extends DoomSpiralLessonTest {
  private final Hood hood = HoodFake.hood(new HoodFake());

  @Test
  @DisplayName("A voltage goal switches the hood to voltage control and keeps the voltage")
  void voltage() {
    hood.setVoltageGoal(Volts.of(2));
    assertEquals(HoodState.OPEN_LOOP_VOLTAGE_CONTROL, Peek.field(hood, "currentState"), "Asking for a voltage means voltage control.");
    Setpoint<?> goal = Peek.field(hood, "voltageGoal");
    assertEquals(2, ((Voltage) goal.getNewSetpoint()).in(Volts), 1e-6, "The voltage goal should be the voltage asked for.");
  }

  @Test
  @DisplayName("A position goal switches the hood to position control and keeps the position")
  void position() {
    hood.setPositionGoal(Rotation2d.fromDegrees(20));
    assertEquals(HoodState.CLOSED_LOOP_POSITION_CONTROL, Peek.field(hood, "currentState"), "Asking for an angle means position control.");
    Setpoint<?> goal = Peek.field(hood, "positionGoal");
    assertEquals(20, ((Angle) goal.getNewSetpoint()).in(Degrees), 1e-6, "The position goal should be the angle asked for.");
  }
}
