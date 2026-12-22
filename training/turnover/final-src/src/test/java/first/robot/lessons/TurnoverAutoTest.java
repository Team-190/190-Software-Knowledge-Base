package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertTrue;

import com.pathplanner.lib.path.PathPlannerPath;
import edu.wpi.team190.gompeilib.subsystems.drivebases.swervedrive.SwerveDrive;
import first.robot.subsystems.shared.intake.Intake;
import first.robot.subsystems.shared.intake.IntakeConstants.IntakeState;
import first.robot.subsystems.v2_Turnover.V2_TurnoverRobotState;
import first.robot.subsystems.v2_Turnover.clopper.V2_TurnoverClopper;
import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShooter;
import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShooterConstants.ShooterGoal;
import first.robot.testing.Peek;
import first.robot.testing.SimRobot;
import first.robot.util.AllianceFlipUtil;
import java.lang.reflect.Method;
import java.lang.reflect.Modifier;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Supplier;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.wpilib.command2.Command;
import org.wpilib.command2.CommandScheduler;
import org.wpilib.driverstation.internal.DriverStationBackend;
import org.wpilib.hardware.hal.AllianceStationID;
import org.wpilib.hardware.hal.RobotMode;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.simulation.DriverStationSim;

/** Runs one of Turnover's autos on the whole simulated robot, in autonomous on blue, and records each loop. */
abstract class TurnoverAutoTest extends TurnoverLessonTest {
  /** Where the robot is before the auto starts: nowhere near any path. */
  static final Pose2d BEFORE = new Pose2d(1, 1, Rotation2d.fromDegrees(45));

  /** What happened in one loop. */
  record Loop(double t, Pose2d pose, ShooterGoal goal, IntakeState intake, boolean rollerOverride, double rollerVolts) {}

  @BeforeEach
  void autonomous() {
    DriverStationSim.setAllianceStationId(AllianceStationID.BLUE_1);
    DriverStationBackend.observeUserProgramStarting(); // WPILib reports the mode only once the program counts as started
    enable(RobotMode.AUTONOMOUS);
    V2_TurnoverRobotState.resetPose(BEFORE);
    loops(2);
  }

  @AfterEach
  void stop() {
    CommandScheduler.getInstance().cancelAll();
    disable();
    loops(1);
    DriverStationBackend.clearUserProgramStarted();
  }

  static Object container() {
    return Peek.field(SimRobot.get(), "robotContainer");
  }

  /** The auto from {@code autoClass}.getAutoRoutine(...), built with the simulated robot's parts. */
  static Command routine(Class<?> autoClass) throws Exception {
    Object c = container();
    for (Method m : autoClass.getMethods()) {
      if (!m.getName().equals("getAutoRoutine") || !Modifier.isStatic(m.getModifiers())) continue;
      Object[] args = new Object[m.getParameterCount()];
      Class<?>[] types = m.getParameterTypes();
      for (int i = 0; i < args.length; i++) {
        if (types[i] == SwerveDrive.class) args[i] = Peek.field(c, "drive");
        else if (types[i] == Intake.class) args[i] = Peek.field(c, "intake");
        else if (types[i] == V2_TurnoverClopper.class) args[i] = Peek.field(c, "clopper");
        else if (types[i] == V2_TurnoverShooter.class) args[i] = Peek.field(c, "shooter");
        else if (types[i] == Supplier.class) {
          Method s = c.getClass().getDeclaredMethod("getAdjustmentModeSupplier");
          s.setAccessible(true);
          args[i] = s.invoke(c);
        } else throw new IllegalStateException("Don't know how to pass a " + types[i]);
      }
      return (Command) m.invoke(null, args);
    }
    throw new IllegalStateException(autoClass + " has no getAutoRoutine");
  }

  /** Runs the auto for about {@code seconds}, recording every loop. */
  static List<Loop> run(Class<?> autoClass, double seconds) throws Exception {
    Command auto = routine(autoClass);
    CommandScheduler.getInstance().schedule(auto);
    Intake intake = Peek.field(container(), "intake");
    V2_TurnoverShooter shooter = Peek.field(container(), "shooter");
    List<Loop> out = new ArrayList<>();
    int n = (int) Math.round(seconds / LOOP);
    for (int i = 0; i < n; i++) {
      loops(1);
      out.add(
          new Loop(
              (i + 1) * LOOP,
              V2_TurnoverRobotState.getGlobalPose(),
              shooter.getShooterGoal(),
              TurnoverIntakeLook.state(intake),
              TurnoverIntakeLook.rollerOverridden(intake),
              TurnoverIntakeLook.overrideVolts(intake)));
    }
    return out;
  }

  /** Where the named path files start (and their mirror images), flipped for the alliance. */
  static List<Pose2d> pathStarts(String... pathFiles) throws Exception {
    List<Pose2d> starts = new ArrayList<>();
    for (String name : pathFiles) {
      PathPlannerPath p = PathPlannerPath.fromPathFile(name);
      for (PathPlannerPath q : List.of(p, p.mirrorPath()))
        q.getStartingHolonomicPose().ifPresent(pose -> starts.add(AllianceFlipUtil.apply(pose)));
    }
    return starts;
  }

  /** The auto starts by putting the robot at the start of one of its paths. */
  static void startsAtPathStart(List<Loop> loops, String... pathFiles) throws Exception {
    Pose2d first = loops.get(2).pose();
    boolean atAStart = pathStarts(pathFiles).stream().anyMatch(s -> s.getTranslation().getDistance(first.getTranslation()) < 0.3);
    assertTrue(atAStart, "First, reset the robot's pose to where its path starts (flipped for red). It was at " + first + ".");
  }

  /** The robot drives somewhere: at some point it's more than {@code meters} from where it started. */
  static void drives(List<Loop> loops, double meters) {
    Pose2d start = loops.get(2).pose();
    double farthest = loops.stream().mapToDouble(l -> l.pose().getTranslation().getDistance(start.getTranslation())).max().orElse(0);
    assertTrue(farthest > meters, "The robot should follow its path (it only got " + String.format("%.2f", farthest) + " m from the start).");
  }

  /** When the shooter goal changed, e.g. "0.02 STOW, 4.10 SCORE" (for messages). */
  static String timeline(List<Loop> loops) {
    StringBuilder b = new StringBuilder();
    ShooterGoal last = null;
    for (Loop l : loops) {
      if (l.goal() != last) b.append(String.format("%.2f %s @(%.1f,%.1f), ", l.t(), l.goal(), l.pose().getX(), l.pose().getY()));
      last = l.goal();
    }
    return b.toString();
  }

  /** The first time (s) {@code goal} shows up after {@code after} seconds, or -1. */
  static double firstGoal(List<Loop> loops, double after, ShooterGoal... goals) {
    for (Loop l : loops) if (l.t() >= after) for (ShooterGoal g : goals) if (l.goal() == g) return l.t();
    return -1;
  }

  /** The intake deploys with its rollers running at {@code volts} within the first second. */
  static void deploysWithRollers(List<Loop> loops, double volts) {
    boolean seen = loops.stream().filter(l -> l.t() <= 1).anyMatch(l -> l.intake() == IntakeState.INTAKE && l.rollerOverride() && Math.abs(l.rollerVolts() - volts) < 1e-6);
    assertTrue(seen, "At the start, deploy the intake with its rollers at " + volts + " V.");
  }

  static void deploys(List<Loop> loops) {
    assertTrue(loops.stream().filter(l -> l.t() <= 1).anyMatch(l -> l.intake() == IntakeState.INTAKE), "At the start, deploy the intake.");
  }
}
