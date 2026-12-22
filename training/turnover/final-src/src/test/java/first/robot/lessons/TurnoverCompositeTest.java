package first.robot.lessons;

import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShooterConstants.ShooterGoal;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.wpilib.command2.Command;
import org.wpilib.hardware.hal.RobotMode;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.simulation.SimHooks;

/** A test of Turnover's composite commands: the clopper, shooter and intake on fake motors, enabled in teleop. */
abstract class TurnoverCompositeTest extends TurnoverShooterTest {
  protected ClopperBench clopper;
  protected IntakeBench intake;

  @BeforeEach
  void benches() {
    clopper = new ClopperBench();
    intake = new IntakeBench();
    ShooterBench.robotState("prohibitShot", false);
    enable(RobotMode.TELEOPERATED);
  }

  @AfterEach
  void stopAll() {
    if (running != null) running.end(true);
    running = null;
    ShooterBench.robotState("prohibitShot", false);
    ShooterBench.robotState("inAllianceZone", true);
  }

  private Command running;

  /**
   * One robot loop: time moves, the three mechanisms run, then the command under test. (Not the
   * scheduler: that would also run the rest of the simulated robot, which updates RobotState.)
   */
  protected void loop() {
    SimHooks.stepTiming(LOOP);
    clopper.clopper.periodic();
    bench.shooter.periodic();
    intake.intake.periodic();
    if (running != null && !running.isFinished()) running.execute();
  }

  protected void loopsOf(int n) {
    for (int i = 0; i < n; i++) loop();
  }

  /** Starts {@code c}; each loop() then runs it, until it finishes. */
  protected void schedule(Command c) {
    running = c;
    c.initialize();
  }

  protected boolean stillRunning() {
    return running != null && !running.isFinished();
  }

  /** The shooter ready to score: in the zone, aiming, flywheel at speed, hood and turret there. */
  protected void shooterReady() {
    bench.goal(ShooterGoal.SCORE);
    bench.flywheelIO.velocityRadPerSec = 300;
    bench.hoodIO.position = Rotation2d.fromDegrees(25);
    bench.hoodIO.atGoal = true;
    bench.turretIO.atGoal = true;
  }

  /** The shooter not ready: the flywheel far from its speed, for longer than its debounce. */
  protected void shooterNotReady() {
    bench.flywheelIO.velocityRadPerSec = 50;
    bench.hoodIO.atGoal = false;
    bench.turretIO.atGoal = false;
  }
}
