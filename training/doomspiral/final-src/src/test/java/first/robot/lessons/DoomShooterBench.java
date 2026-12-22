package first.robot.lessons;

import static org.wpilib.units.Units.RadiansPerSecond;

import edu.wpi.team190.gompeilib.subsystems.generic.flywheel.GenericFlywheel;
import edu.wpi.team190.gompeilib.subsystems.generic.flywheel.GenericFlywheelIO;
import first.robot.subsystems.v1_DoomSpiral.V1_DoomSpiralRobotState;
import first.robot.subsystems.v1_DoomSpiral.shooter.V1_DoomSpiralShooter;
import first.robot.testing.Peek;
import org.wpilib.command2.Command;
import org.wpilib.command2.CommandScheduler;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.simulation.SimHooks;
import org.wpilib.units.measure.AngularVelocity;
import org.wpilib.units.measure.Voltage;

/** DoomSpiral's shooter on a fake hood and flywheel, off the scheduler, so a test runs its loops by hand. */
final class DoomShooterBench {
  /** The flywheel motor: its last velocity goal (null if it was told something else). */
  static final class Flywheel implements GenericFlywheelIO {
    AngularVelocity velocityGoal;
    boolean atGoal;

    @Override
    public void setVelocityGoal(AngularVelocity velocityGoal) {
      this.velocityGoal = velocityGoal;
    }

    @Override
    public void setVoltageGoal(Voltage voltageGoal) {
      velocityGoal = null;
    }

    @Override
    public void setNeutralControl() {
      velocityGoal = null;
    }

    @Override
    public boolean atVelocityGoal(AngularVelocity velocityReference) {
      return atGoal;
    }

    double radPerSec() {
      return velocityGoal == null ? Double.NaN : velocityGoal.in(RadiansPerSecond);
    }
  }

  final HoodFake hood = new HoodFake();
  final Flywheel flywheel = new Flywheel();
  final V1_DoomSpiralShooter shooter = new V1_DoomSpiralShooter(flywheel, hood);

  DoomShooterBench() {
    CommandScheduler.getInstance().unregisterSubsystem(shooter);
    angles(20, 30);
  }

  /** What RobotState says the score and feed hood angles are. */
  static void angles(double scoreDeg, double feedDeg) {
    Peek.setStatic(V1_DoomSpiralRobotState.class, "scoreAngle", Rotation2d.fromDegrees(scoreDeg));
    Peek.setStatic(V1_DoomSpiralRobotState.class, "feedAngle", Rotation2d.fromDegrees(feedDeg));
  }

  void loop() {
    SimHooks.stepTiming(0.02);
    shooter.periodic();
  }

  /** Runs a command that should finish at once, then a loop so the motors get the result. */
  void once(Command command) {
    command.initialize();
    for (int i = 0; i < 3 && !command.isFinished(); i++) command.execute();
    command.end(false);
    loop();
  }

  /** Starts a command and runs it {@code loops} loops (it keeps running). */
  void run(Command command, int loops) {
    command.initialize();
    for (int i = 0; i < loops; i++) {
      command.execute();
      loop();
    }
  }

  /** The flywheel speed the shooter aims for, in rad/s (before the operator's offset). */
  double flywheelGoal() {
    GenericFlywheel f = Peek.field(shooter, "flywheel");
    return f.getVelocityGoal().getSetpoint().in(RadiansPerSecond);
  }

  /** The hood angle the motor was last sent, in degrees (NaN if none). */
  double hoodDeg() {
    return hood.positionGoal == null ? Double.NaN : hood.positionGoal.getDegrees();
  }
}
