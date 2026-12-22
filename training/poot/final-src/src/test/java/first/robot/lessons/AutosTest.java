package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertTrue;

import com.pathplanner.lib.path.PathPlannerPath;
import first.robot.Robot;
import first.robot.RobotState;
import first.robot.testing.Peek;
import first.robot.testing.SimRobot;
import first.robot.util.AutoChooser;
import java.util.Map;
import java.util.function.Supplier;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.command2.Command;
import org.wpilib.command2.CommandScheduler;
import org.wpilib.driverstation.internal.DriverStationBackend;
import org.wpilib.hardware.hal.RobotMode;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.simulation.DriverStationSim;
import org.wpilib.simulation.SimHooks;

@Tag("poot-autos")
@DisplayName("The 4-piece right auto")
class AutosTest extends PootLessonTest {
  private static final String NAME = "4 Piece Right Early Madtown";
  private Robot robot;
  private AutoChooser chooser;
  private String usual;

  @BeforeEach
  void pick() {
    robot = SimRobot.get();
    chooser = Peek.field(Peek.field(robot, "robotContainer"), "autoChooser");
    usual = Peek.field(chooser, "selected");
    StateBench.alliance("blue");
    DriverStationBackend.observeUserProgramStarting();
  }

  @AfterEach
  void putBack() {
    CommandScheduler.getInstance().cancelAll();
    disable();
    if (usual != null) chooser.select(usual);
    DriverStationBackend.clearUserProgramStarted();
  }

  private void robotLoops(int n) {
    for (int i = 0; i < n; i++) {
      SimHooks.stepTiming(LOOP);
      DriverStationSim.notifyNewData();
      robot.robotPeriodic();
    }
  }

  @Test
  @DisplayName("It's on the chooser")
  void onChooser() {
    Map<String, Supplier<Command>> routines = Peek.field(chooser, "autoRoutines");
    assertTrue(routines.containsKey(NAME), "Add \"" + NAME + "\" to the auto chooser (the name exactly).");
  }

  @Test
  @DisplayName("Picked and enabled, Poot starts at the first path and drives it")
  void drives() throws Exception {
    Map<String, Supplier<Command>> routines = Peek.field(chooser, "autoRoutines");
    assertTrue(routines.containsKey(NAME), "Add \"" + NAME + "\" to the auto chooser first.");
    chooser.select(NAME);
    Pose2d start = PathPlannerPath.fromPathFile("E_RIGHT_PATH_1").getStartingHolonomicPose().orElseThrow();
    enable(RobotMode.AUTONOMOUS);
    robot.autonomousInit();
    robotLoops(3);
    Pose2d first = RobotState.getRobotPoseReef();
    assertTrue(first.getTranslation().getDistance(start.getTranslation()) < 0.3, "At the start of auto the robot should be put at the first path's start, " + start + " (it's at " + first + ").");
    robotLoops(75);
    Pose2d later = RobotState.getRobotPoseReef();
    assertTrue(later.getTranslation().getDistance(start.getTranslation()) > 0.5, "After 1.5 s of auto the robot should be driving the first path (it's at " + later + ").");
  }
}
