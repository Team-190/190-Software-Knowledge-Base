package frc190.practice;

/**
 * A simulated motor spinning a small flywheel. It isn't any real mechanism on a robot: its numbers
 * are made up, so gains found here are only for here.
 */
public class PracticeMotor {
  /** Volts it takes to overcome friction. */
  private final double friction;
  /** Volts per rad/s: how fast it spins for a given voltage. */
  private final double volts;
  /** Volts per rad/s²: how hard it is to speed up. */
  private final double inertia;

  private double applied;
  private double velocity;
  private double position;

  public PracticeMotor() {
    this(0.4, 0.05, 0.02);
  }

  public PracticeMotor(double friction, double voltsPerSpeed, double voltsPerAcceleration) {
    this.friction = friction;
    this.volts = voltsPerSpeed;
    this.inertia = voltsPerAcceleration;
    Practice.add(this);
  }

  /** Applies a voltage until told otherwise. A battery gives at most 12 V either way. */
  public void setVoltage(double voltage) {
    applied = Math.max(-12, Math.min(12, voltage));
  }

  public double getVoltage() {
    return applied;
  }

  /** Speed in radians per second. */
  public double getVelocity() {
    return velocity;
  }

  /** Angle turned through, in radians. */
  public double getPosition() {
    return position;
  }

  void step(double seconds) {
    int steps = 10;
    double dt = seconds / steps;
    for (int i = 0; i < steps; i++) {
      double push = applied - volts * velocity;
      double drag;
      if (Math.abs(velocity) < 1e-6) {
        // Standing still: friction holds it until the push is stronger.
        drag = Math.max(-friction, Math.min(friction, push));
      } else {
        drag = Math.copySign(friction, velocity);
      }
      double next = velocity + (push - drag) / inertia * dt;
      // Friction stops a motor; it never spins it backward.
      velocity = velocity * next < 0 && Math.abs(applied) <= friction ? 0 : next;
      position += velocity * dt;
    }
  }
}
