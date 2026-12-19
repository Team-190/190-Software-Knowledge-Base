package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import first.robot.commands.shared.SharedCompositeCommands;
import first.robot.testing.Peek;
import first.robot.testing.SimRobot;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.command2.Command;
import org.wpilib.hardware.hal.AllianceStationID;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Translation2d;
import org.wpilib.simulation.DriverStationSim;

@Tag("shared-reset-heading")
@DisplayName("Reset the heading")
class SharedResetHeadingTest extends DoomSpiralLessonTest {
  private final Translation2d where = new Translation2d(3, 4);

  @AfterEach
  void blue() {
    DriverStationSim.setAllianceStationId(AllianceStationID.BLUE_1);
    DriverStationSim.notifyNewData();
  }

  /** Runs the reset command once and returns the pose it reset to (or null). */
  private Pose2d reset(AllianceStationID station) {
    DriverStationSim.setAllianceStationId(station);
    DriverStationSim.notifyNewData();
    AtomicReference<Pose2d> got = new AtomicReference<>();
    Command c =
        SharedCompositeCommands.resetHeading(
            Peek.field(Peek.field(SimRobot.get(), "robotContainer"), "drive"), got::set, () -> where);
    runToEnd(c);
    return got.get();
  }

  @Test
  @DisplayName("On blue, the robot now faces 0°, and stays where it is")
  void blueReset() {
    Pose2d p = reset(AllianceStationID.BLUE_1);
    assertNotNull(p, "The command should hand a new pose to the reset consumer.");
    assertEquals(0, p.getRotation().getDegrees(), 0.5, "On blue, \"forward\" is 0°.");
    assertEquals(where, p.getTranslation(), "Only the heading changes. Keep the robot's position.");
  }

  @Test
  @DisplayName("On red, the robot now faces 180°")
  void redReset() {
    Pose2d p = reset(AllianceStationID.RED_1);
    assertNotNull(p, "The command should hand a new pose to the reset consumer.");
    assertEquals(180, Math.abs(p.getRotation().getDegrees()), 0.5, "Red's \"forward\" is the other way down the field.");
  }

  @Test
  @DisplayName("It works while the robot is disabled")
  void whileDisabled() {
    Command c = SharedCompositeCommands.resetHeading(null, p -> {}, () -> where);
    assertTrue(c.runsWhenDisabled(), "Drivers reset the heading before the match, while disabled.");
  }
}
