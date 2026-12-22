package first.robot.lessons;

import first.robot.subsystems.shared.funnel.Funnel;
import first.robot.subsystems.shared.funnel.FunnelSensorIO;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.simulation.SimHooks;

/** The funnel on a pretend clap-daddy arm, roller and sensors. */
final class FunnelBench {
  boolean beam;
  Rotation2d absolute = Rotation2d.ZERO;
  final Fakes.Arm clapDaddy = new Fakes.Arm();
  final Fakes.Roller roller = new Fakes.Roller();
  final Funnel funnel =
      new Funnel(
          clapDaddy,
          roller,
          new FunnelSensorIO() {
            @Override
            public void updateInputs(FunnelSensorIOInputs inputs) {
              inputs.hasCoral = beam;
              inputs.clapDaddyAbsolutePosition = absolute;
            }
          });

  FunnelBench() {
    if (first.robot.RobotState.getMode() == null) first.robot.RobotState.setMode(first.robot.RobotState.RobotMode.TELEOP);
  }

  /** One loop, 20 ms after the last. */
  void loop() {
    SimHooks.stepTiming(0.02);
    funnel.periodic();
  }

  void loops(int n) {
    for (int i = 0; i < n; i++) loop();
  }
}
