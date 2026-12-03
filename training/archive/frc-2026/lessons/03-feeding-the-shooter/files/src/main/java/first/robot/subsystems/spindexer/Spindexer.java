package first.robot.subsystems.spindexer;

import org.littletonrobotics.junction.Logger;
import org.wpilib.command2.Command;
import org.wpilib.command2.Commands;
import org.wpilib.command2.SubsystemBase;

public class Spindexer extends SubsystemBase {
  // #region state
  public enum SpindexerState {
    STOP,
    /** Floor and feeder at full: fuel goes to the shooter. */
    FEED,
    /** Floor only, feeder off: keep fuel loose without shooting it. */
    SPINDEXER_ONLY
  }
  // #endregion

  /** From 2k26 V1_DoomSpiralSpindexerConstants. */
  public static final double FEED_VOLTS = 12.0;
  public static final double AGITATION_VOLTS = 4.0;

  private final SpindexerIO io;
  private final SpindexerIOInputsAutoLogged inputs = new SpindexerIOInputsAutoLogged();
  private SpindexerState state = SpindexerState.STOP;
  private double spindexerOnlyVolts = 0.0;
  private int lastFuelCount = -1;
  private Runnable onLaunch = () -> {};

  public Spindexer(SpindexerIO io) {
    this.io = io;
  }

  // #region periodic
  @Override
  public void periodic() {
    io.updateInputs(inputs);
    Logger.processInputs("Spindexer", inputs);

    switch (state) {
      case STOP -> io.setVoltages(0.0, 0.0);
      case FEED -> io.setVoltages(FEED_VOLTS, FEED_VOLTS);
      case SPINDEXER_ONLY -> io.setVoltages(spindexerOnlyVolts, 0.0);
    }

    // Each drop in the fuel count is one fuel leaving the robot.
    if (lastFuelCount >= 0) {
      for (int i = inputs.fuelCount; i < lastFuelCount; i++) onLaunch.run();
    }
    lastFuelCount = inputs.fuelCount;
    Logger.recordOutput("Spindexer/State", state.name());
  }
  // #endregion

  /** Called once for every fuel that leaves the robot. */
  public void setOnLaunch(Runnable onLaunch) {
    this.onLaunch = onLaunch;
  }

  public int getFuelCount() {
    return inputs.fuelCount;
  }

  // #region commands
  public Command feed() {
    return startEnd(() -> state = SpindexerState.FEED, () -> state = SpindexerState.STOP).withName("Spindexer feed");
  }

  /**
   * Rock the floor back and forth while waiting to shoot, so fuel doesn't jam (the real
   * agitateSpindexer). It never finishes on its own: something has to interrupt it.
   */
  public Command agitate() {
    return Commands.sequence(
            runOnce(() -> setSpindexerOnly(AGITATION_VOLTS)),
            Commands.waitSeconds(0.25),
            runOnce(() -> setSpindexerOnly(-AGITATION_VOLTS)),
            Commands.waitSeconds(0.25))
        .repeatedly()
        .finallyDo(() -> state = SpindexerState.STOP)
        .withName("Spindexer agitate");
  }
  // #endregion

  private void setSpindexerOnly(double volts) {
    state = SpindexerState.SPINDEXER_ONLY;
    spindexerOnlyVolts = volts;
  }
}
