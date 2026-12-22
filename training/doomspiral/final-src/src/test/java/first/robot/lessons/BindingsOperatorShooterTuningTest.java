package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.wpilib.units.Units.Degrees;
import static org.wpilib.units.Units.RadiansPerSecond;

import first.robot.subsystems.v1_DoomSpiral.shooter.V1_DoomSpiralShooter;
import java.util.function.DoubleSupplier;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.wpilib.command2.CommandScheduler;
import org.wpilib.math.geometry.Rotation2d;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("bindings-operator-shooter-tuning")
@DisplayName("Operator: shooter tuning")
class BindingsOperatorShooterTuningTest extends DoomSpiralControlsTest {
  private void nudge(Runnable up, Runnable down, DoubleSupplier value, String what) {
    double before = value.getAsDouble();
    up.run();
    assertTrue(value.getAsDouble() > before, what + " up.");
    double raised = value.getAsDouble();
    down.run();
    assertTrue(value.getAsDouble() < raised, what + " back down. (before " + before + ", up " + raised + ", down " + value.getAsDouble() + ")");
  }

  @AfterEach
  void stow() {
    V1_DoomSpiralShooter shooter = part("shooter");
    CommandScheduler.getInstance().schedule(shooter.setHoodGoal(first.robot.subsystems.v1_DoomSpiral.shooter.V1_DoomSpiralShooterConstants.HoodGoal.STOW));
    loops(3);
  }

  @Test
  @DisplayName("F4/F5 (or Y/X) nudge the flywheel speed; F6/F7 (or B/A) nudge the hood angle")
  void nudges() {
    V1_DoomSpiralShooter shooter = part("shooter");
    // Aim the hood at a shooting angle first (at STOW, 0°, it sits below its 2° limit and the offset can't go down).
    CommandScheduler.getInstance().schedule(shooter.setOverrideHoodGoal(Rotation2d.fromDegrees(10)));
    loops(3);
    DoubleSupplier speed = () -> DoomLook.flywheel(shooter).getVelocityGoal().getOffset().in(RadiansPerSecond);
    DoubleSupplier hood = () -> DoomLook.hood(shooter).getPositionGoal().getOffset().in(Degrees);
    nudge(() -> tap("f4"), () -> tap("f5"), speed, "F4/F5 nudge the flywheel speed");
    nudge(() -> tap("f6"), () -> tap("f7"), hood, "F6/F7 nudge the hood angle");
    nudge(() -> { hold(operator, () -> operator.setYButton(true)); hold(operator, () -> operator.setYButton(false)); },
        () -> { hold(operator, () -> operator.setXButton(true)); hold(operator, () -> operator.setXButton(false)); },
        speed, "The operator's Y/X nudge the flywheel speed");
    nudge(() -> { hold(operator, () -> operator.setBButton(true)); hold(operator, () -> operator.setBButton(false)); },
        () -> { hold(operator, () -> operator.setAButton(true)); hold(operator, () -> operator.setAButton(false)); },
        hood, "The operator's B/A nudge the hood angle");
  }
}
