package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.wpilib.units.Units.Degrees;
import static org.wpilib.units.Units.RadiansPerSecond;

import edu.wpi.team190.gompeilib.core.utility.Setpoint;
import edu.wpi.team190.gompeilib.subsystems.generic.flywheel.GenericFlywheel;
import first.robot.commands.shared.DriveCommands;
import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShooter;
import first.robot.testing.Peek;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.units.AngleUnit;

@Tag("bindings-operator-shooter-tuning")
@DisplayName("Operator: shooter tuning")
class BindingsOperatorShooterTuningTest extends TurnoverControlsTest {
  @Test
  @DisplayName("B9 lowers the slow-mode factor")
  void slowFactor() {
    double before = DriveCommands.getSlowFactor();
    tap("b9");
    assertTrue(DriveCommands.getSlowFactor() < before, "B9 makes slow mode slower.");
    Peek.setStatic(DriveCommands.class, "slowFactor", before);
  }

  @Test
  @DisplayName("H4/H5 raise/lower how close the flywheel must be to its speed")
  void threshold() {
    V2_TurnoverShooter shooter = part("shooter");
    double before = Peek.field(shooter, "flywheelVelocityThresholdRadPerSec");
    tap("h4");
    assertTrue(Peek.<Double>field(shooter, "flywheelVelocityThresholdRadPerSec") > before, "H4 raises the threshold.");
    tap("h5");
    assertEquals(before, Peek.<Double>field(shooter, "flywheelVelocityThresholdRadPerSec"), 1e-9, "H5 lowers it again.");
  }

  @Test
  @DisplayName("F4/F5 nudge the flywheel speed; F6/F7 nudge the hood angle")
  void nudges() {
    V2_TurnoverShooter shooter = part("shooter");
    GenericFlywheel flywheel = Peek.field(shooter, "flywheel");
    double speed = flywheel.getVelocityGoal().getOffset().in(RadiansPerSecond);
    tap("f4");
    assertTrue(flywheel.getVelocityGoal().getOffset().in(RadiansPerSecond) > speed, "F4 nudges the flywheel faster.");
    tap("f5");
    assertEquals(speed, flywheel.getVelocityGoal().getOffset().in(RadiansPerSecond), 1e-9, "F5 nudges it back.");
    Setpoint<AngleUnit> hood = Peek.field(shooter, "hoodSetpoint");
    double angle = hood.getOffset().in(Degrees);
    tap("f6");
    double up = hood.getOffset().in(Degrees);
    assertTrue(up > angle, "F6 nudges the hood up.");
    tap("f7");
    assertTrue(hood.getOffset().in(Degrees) < up, "F7 nudges it down.");
  }
}
