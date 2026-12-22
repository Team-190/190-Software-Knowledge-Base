package first.robot.lessons;

import first.robot.subsystems.v1_DoomSpiral.V1_DoomSpiralRobotState;
import first.robot.subsystems.v1_DoomSpiral.shooter.V1_DoomSpiralShooterConstants.HoodGoal;
import first.robot.testing.Peek;
import org.junit.jupiter.api.AfterEach;
import org.wpilib.command2.Command;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.simulation.SimHooks;

/** Runs a DoomSpiral composite command by hand, on fake shooter, spindexer, intake and climber. */
abstract class DoomCompositeTest extends DoomSpiralRobotStateTest {
  final DoomShooterBench shooter = new DoomShooterBench();
  final SpindexerBench spindexer = new SpindexerBench();
  final IntakeBench intake = new IntakeBench();
  final ClimberBench climber = new ClimberBench();
  Command running;

  void start(Command c) {
    running = c;
    c.initialize();
    steps(2);
  }

  /** One loop: the command, then each subsystem's periodic. */
  void loop() {
    if (running != null && !running.isFinished()) running.execute();
    SimHooks.stepTiming(LOOP);
    shooter.shooter.periodic();
    spindexer.spindexer.periodic();
    intake.loop();
    climber.loop();
  }

  void steps(int n) {
    for (int i = 0; i < n; i++) loop();
  }

  void ready(boolean ready) {
    shooter.hood.atGoal = ready;
    shooter.flywheel.atGoal = ready;
  }

  boolean overridden() {
    return Peek.field(intake.intake, "overrideRoller");
  }

  HoodGoal hoodGoal() {
    return Peek.field(shooter.shooter, "hoodGoal");
  }

  /** What RobotState says the score and feed speeds are. */
  static void speeds(double score, double feed) {
    Peek.setStatic(V1_DoomSpiralRobotState.class, "scoreVelocity", score);
    Peek.setStatic(V1_DoomSpiralRobotState.class, "feedVelocity", feed);
  }

  /** The robot faces {@code heading}; RobotState says the hub is at {@code hub}. */
  void facing(double heading, double hub) {
    bench.at(DoomRobotStateBench.pose(3, 4, heading));
    Peek.setStatic(V1_DoomSpiralRobotState.class, "robotToHubAngle", Rotation2d.fromDegrees(hub));
  }

  @AfterEach
  void endCommand() {
    if (running != null) running.end(true);
  }
}
