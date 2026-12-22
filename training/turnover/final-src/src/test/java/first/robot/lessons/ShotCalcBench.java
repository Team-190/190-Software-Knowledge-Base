package first.robot.lessons;

import static org.wpilib.units.Units.Meters;
import static org.wpilib.units.Units.RotationsPerSecond;
import static org.wpilib.units.Units.Seconds;

import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShotCalculator;
import first.robot.subsystems.v2_Turnover.shooter.V2_TurnoverShotCalculator.ShotParameters;
import java.util.function.Function;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.geometry.Transform2d;
import org.wpilib.math.geometry.Translation2d;
import org.wpilib.math.kinematics.ChassisVelocities;
import org.wpilib.units.measure.Distance;
import org.wpilib.units.measure.Time;

/** Turnover's shot calculator, with simple made-up tables. */
final class ShotCalcBench {
  Transform2d robotToShooter = new Transform2d();
  double phaseDelay = 0;
  /** Time of flight, in seconds, for a distance in meters. */
  Function<Double, Double> timeOfFlight = d -> 0.0;

  ShotCalcBench() {
    V2_TurnoverShotCalculator.clear();
  }

  ShotParameters shot(Pose2d robot, Translation2d target, ChassisVelocities velocity) {
    Function<Distance, Time> tof = d -> Seconds.of(timeOfFlight.apply(d.in(Meters)));
    return V2_TurnoverShotCalculator.getShotParameters(
        robot,
        target,
        robotToShooter,
        velocity,
        Seconds.of(phaseDelay),
        tof,
        d -> Rotation2d.fromDegrees(20),
        d -> RotationsPerSecond.of(30));
  }
}
