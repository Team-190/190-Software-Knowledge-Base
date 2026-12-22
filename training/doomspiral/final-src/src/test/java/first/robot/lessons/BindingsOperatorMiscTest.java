package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.subsystems.v1_DoomSpiral.V1_DoomSpiralRobotState;
import first.robot.util.AllianceFlipUtil;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.kinematics.SwerveModulePosition;
import first.robot.subsystems.shared.hood.HoodState;
import first.robot.testing.Peek;
import first.robot.subsystems.v1_DoomSpiral.shooter.V1_DoomSpiralShooter;

@Tag("bindings-operator-misc")
@DisplayName("Operator: hood zero, X-lock, reset heading")
class BindingsOperatorMiscTest extends DoomSpiralControlsTest {
  @Test
  @DisplayName("B10 resets the heading, keeping the robot where it is")
  void resetHeading() {
    V1_DoomSpiralRobotState.resetPose(new Pose2d(4, 5, Rotation2d.fromDegrees(70)));
    loops(3);
    tap("b10");
    Pose2d p = V1_DoomSpiralRobotState.getGlobalPose();
    assertEquals(AllianceFlipUtil.apply(Rotation2d.ZERO).getDegrees(), p.getRotation().getDegrees(), 2, "B10: the robot now faces forward for its alliance.");
    assertEquals(4, p.getX(), 0.1, "B10 keeps the robot where it is now (x).");
    assertEquals(5, p.getY(), 0.1, "B10 keeps the robot where it is now (y).");
  }

  @Test
  @DisplayName("Holding G8 X-locks the wheels")
  void xLock() {
    key("g8", true);
    loops(10);
    SwerveModulePosition[] wheels = drive().getModulePositions();
    key("g8", false);
    double first = wheels[0].angle.getDegrees();
    boolean differ = false;
    for (SwerveModulePosition w : wheels) differ |= Math.abs(w.angle.minus(wheels[0].angle).getDegrees()) > 30;
    assertTrue(differ, "G8 held: the wheels turn to an X (they shouldn't all point the same way; module 0 points " + first + "°).");
  }

  @Test
  @DisplayName("Holding H10 re-zeroes the hood")
  void hoodZero() {
    V1_DoomSpiralShooter shooter = part("shooter");
    Object hood = DoomLook.hood(shooter);
    Peek.set(hood, "currentState", HoodState.CLOSED_LOOP_POSITION_CONTROL);
    key("h10", true);
    HoodState during = Peek.field(hood, "currentState");
    key("h10", false);
    assertEquals(HoodState.IDLE, during, "H10 held: run the hood's zeroing (it starts by setting the hood IDLE and pushing it down).");
  }
}
