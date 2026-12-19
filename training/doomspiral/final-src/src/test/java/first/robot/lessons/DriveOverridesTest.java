package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import first.robot.subsystems.v1_DoomSpiral.V1_DoomSpiralConstants;
import first.robot.commands.shared.DriveCommands;
import java.util.List;
import java.util.function.BooleanSupplier;
import java.util.function.DoubleSupplier;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.command2.Command;
import org.wpilib.hardware.hal.AllianceStationID;
import org.wpilib.hardware.hal.RobotMode;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.kinematics.ChassisVelocities;
import org.wpilib.simulation.DriverStationSim;
import org.wpilib.util.Pair;

@Tag("shared-drive-overrides")
@DisplayName("Overrides and slow mode")
class DriveOverridesTest extends DoomSpiralLessonTest {
  private static RecordingDrive drive;

  @BeforeEach
  void setUp() {
    if (drive == null) drive = new RecordingDrive();
    DriverStationSim.setAllianceStationId(AllianceStationID.BLUE_1);
    enable(RobotMode.TELEOPERATED);
  }

  private static Pair<BooleanSupplier, DoubleSupplier> take(boolean active, double value) {
    return Pair.of(() -> active, () -> value);
  }

  private static Command command(
      double x,
      double turn,
      List<Pair<BooleanSupplier, DoubleSupplier>> xOverrides,
      List<Pair<BooleanSupplier, DoubleSupplier>> turnOverrides,
      boolean slow) {
    return DriveCommands.joystickDrive(
        drive,
        V1_DoomSpiralConstants.DRIVE_CONSTANTS,
        () -> x,
        () -> 0,
        () -> turn,
        () -> Rotation2d.ZERO,
        xOverrides,
        List.of(),
        turnOverrides,
        () -> slow,
        () -> 0.5);
  }

  @Test
  @DisplayName("An active override replaces the driver's speed")
  void overrideWins() {
    ChassisVelocities v = drive.drive(command(1, 0, List.of(take(true, 1.5)), List.of(), false));
    assertEquals(1.5, v.vx, 0.01, "While an override is active, its speed is used instead of the stick.");
  }

  @Test
  @DisplayName("An override that isn't active changes nothing")
  void inactiveOverride() {
    ChassisVelocities v = drive.drive(command(1, 0, List.of(take(false, 1.5)), List.of(), false));
    assertEquals(drive.getMaxLinearSpeedMetersPerSec(), v.vx, 0.01, "An override only counts while its condition is true.");
  }

  @Test
  @DisplayName("When several overrides are active, the first one in the list wins")
  void firstWins() {
    ChassisVelocities v =
        drive.drive(command(0, 0, List.of(), List.of(take(false, 9), take(true, 2), take(true, 3)), false));
    assertEquals(2, v.omega, 0.01, "The list is in order of priority.");
  }

  @Test
  @DisplayName("Slow mode scales the driver's speeds down")
  void slowMode() {
    ChassisVelocities v = drive.drive(command(1, 1, List.of(), List.of(), true));
    assertEquals(0.5 * drive.getMaxLinearSpeedMetersPerSec(), v.vx, 0.01, "Slow mode multiplies by the slow factor.");
    assertEquals(0.5 * drive.getMaxAngularSpeedRadPerSec(), v.omega, 0.01, "Turning slows down too.");
  }

  @Test
  @DisplayName("Slow mode doesn't change an override's speed")
  void slowLeavesOverride() {
    ChassisVelocities v = drive.drive(command(1, 0, List.of(take(true, 1.5)), List.of(), true));
    assertEquals(1.5, v.vx, 0.01, "An override asks for an exact speed. Slow mode is only for the driver's sticks.");
  }
}
