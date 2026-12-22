package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertTrue;

import edu.wpi.team190.gompeilib.subsystems.drivebases.swervedrive.SwerveDrive;
import first.robot.subsystems.shared.climber.Climber;
import first.robot.subsystems.shared.intake.Intake;
import first.robot.subsystems.shared.intake.IntakeConstants.IntakeState;
import first.robot.subsystems.v1_DoomSpiral.V1_DoomSpiralRobotState;
import first.robot.subsystems.v1_DoomSpiral.shooter.V1_DoomSpiralShooter;
import first.robot.subsystems.v1_DoomSpiral.shooter.V1_DoomSpiralShooterConstants.HoodGoal;
import first.robot.subsystems.v1_DoomSpiral.spindexer.V1_DoomSpiralSpindexer;
import first.robot.testing.Peek;
import first.robot.testing.SimRobot;
import first.robot.util.BetterAutoChooser.AutoRoutineConfiguration;
import java.lang.reflect.Method;
import java.lang.reflect.Modifier;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Supplier;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.littletonrobotics.junction.networktables.LoggedNetworkBoolean;
import org.wpilib.command2.Command;
import org.wpilib.command2.CommandScheduler;
import org.wpilib.driverstation.internal.DriverStationBackend;
import org.wpilib.hardware.hal.AllianceStationID;
import org.wpilib.hardware.hal.RobotMode;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.simulation.DriverStationSim;

/** Runs one of DoomSpiral's autos on the whole simulated robot, in autonomous on blue, and records each loop. */
abstract class DoomAutoTest extends DoomSpiralLessonTest {
  /** Where the robot is before the auto starts: nowhere near any path. */
  static final Pose2d BEFORE = new Pose2d(8, 1, Rotation2d.fromDegrees(45));

  record Loop(double t, Pose2d pose, HoodGoal goal, IntakeState intake, boolean rollerOverride, double rollerVolts, double climberGoalDeg) {}

  @BeforeEach
  void autonomous() {
    DriverStationSim.setAllianceStationId(AllianceStationID.BLUE_1);
    DriverStationBackend.observeUserProgramStarting(); // WPILib reports the mode only once the program counts as started
    enable(RobotMode.AUTONOMOUS);
    V1_DoomSpiralRobotState.resetPose(BEFORE);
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
  static AutoRoutineConfiguration config(Class<?> autoClass) throws Exception {
    Object c = container();
    for (Method m : autoClass.getMethods()) {
      if (!m.getName().equals("getAutoRoutine") || !Modifier.isStatic(m.getModifiers())) continue;
      Object[] args = new Object[m.getParameterCount()];
      Class<?>[] types = m.getParameterTypes();
      for (int i = 0; i < args.length; i++) {
        if (types[i] == SwerveDrive.class) args[i] = Peek.field(c, "drive");
        else if (types[i] == Intake.class) args[i] = Peek.field(c, "intake");
        else if (types[i] == V1_DoomSpiralShooter.class) args[i] = Peek.field(c, "shooter");
        else if (types[i] == V1_DoomSpiralSpindexer.class) args[i] = Peek.field(c, "spindexer");
        else if (types[i] == Climber.class) args[i] = Peek.field(c, "climber");
        else if (types[i] == LoggedNetworkBoolean.class) args[i] = Peek.field(c, "returnToMidChooser");
        else if (types[i] == Supplier.class) {
          Method s = c.getClass().getDeclaredMethod("getAdjustmentModeSupplier");
          s.setAccessible(true);
          args[i] = s.invoke(c);
        } else throw new IllegalStateException("Don't know how to pass a " + types[i]);
      }
      return (AutoRoutineConfiguration) m.invoke(null, args);
    }
    throw new IllegalStateException(autoClass + " has no getAutoRoutine");
  }

  /** Builds the auto, runs its setup, then runs it for about {@code seconds}, recording every loop. */
  static List<Loop> run(AutoRoutineConfiguration config, double seconds) {
    CommandScheduler.getInstance().schedule(config.prerunCmd().get());
    loops(1);
    CommandScheduler.getInstance().schedule(config.autoCommand().get());
    Intake intake = Peek.field(container(), "intake");
    V1_DoomSpiralShooter shooter = Peek.field(container(), "shooter");
    Climber climber = Peek.field(container(), "climber");
    List<Loop> out = new ArrayList<>();
    int n = (int) Math.round(seconds / LOOP);
    for (int i = 0; i < n; i++) {
      loops(1);
      out.add(
          new Loop(
              (i + 1) * LOOP,
              V1_DoomSpiralRobotState.getGlobalPose(),
              DoomLook.hoodGoal(shooter),
              DoomLook.state(intake),
              DoomLook.rollerOverridden(intake),
              DoomLook.overrideVolts(intake),
              DoomLook.climberGoal(climber).getDegrees()));
    }
    return out;
  }

  static void startsAt(List<Loop> loops, Pose2d start) {
    Pose2d first = loops.get(2).pose();
    assertTrue(first.getTranslation().getDistance(start.getTranslation()) < 0.3,
        "First, reset the robot's pose to the auto's start, " + start + ". It was at " + first + ".");
  }

  static void drives(List<Loop> loops, double meters) {
    Pose2d start = loops.get(2).pose();
    double farthest = loops.stream().mapToDouble(l -> l.pose().getTranslation().getDistance(start.getTranslation())).max().orElse(0);
    assertTrue(farthest > meters, "The robot should follow its path (it only got " + String.format("%.2f", farthest) + " m from the start).");
  }

  static void deploysWithRollers(List<Loop> loops, double volts) {
    boolean seen = loops.stream().filter(l -> l.t() <= 1).anyMatch(l -> l.intake() == IntakeState.INTAKE && l.rollerOverride() && Math.abs(l.rollerVolts() - volts) < 1e-6);
    assertTrue(seen, "At the start, deploy the intake with its rollers at " + volts + " V.");
  }

  static void scores(List<Loop> loops) {
    assertTrue(loops.stream().anyMatch(l -> l.t() > 1 && l.goal() == HoodGoal.SCORE), "At some point, score (the hood goal should be SCORE). Goals: " + timeline(loops));
  }

  static String timeline(List<Loop> loops) {
    StringBuilder b = new StringBuilder();
    HoodGoal last = null;
    for (Loop l : loops) {
      if (l.goal() != last) b.append(String.format("%.2f %s @(%.1f,%.1f), ", l.t(), l.goal(), l.pose().getX(), l.pose().getY()));
      last = l.goal();
    }
    return b.toString();
  }
}
