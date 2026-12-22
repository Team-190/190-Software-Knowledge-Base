package first.robot.lessons;

import first.robot.subsystems.v3_Poot.superstructure.manipulator.V3_PootManipulator;
import first.robot.subsystems.v3_Poot.superstructure.manipulator.V3_PootManipulatorSensorIO;
import org.wpilib.command2.CommandScheduler;

/** Poot's manipulator on a pretend arm, roller and sensor. */
final class ManipulatorBench {
  boolean seesSomething;
  final Fakes.Arm arm = new Fakes.Arm();
  final Fakes.Roller roller = new Fakes.Roller();
  final V3_PootManipulator manipulator =
      new V3_PootManipulator(
          arm,
          roller,
          new V3_PootManipulatorSensorIO() {
            @Override
            public void updateInputs(V3_PootManipulatorSensorIOInputs inputs) {
              inputs.canRangeGot = seesSomething;
            }
          });

  ManipulatorBench() {
    CommandScheduler.getInstance().unregisterSubsystem(manipulator);
  }

  void loop() {
    manipulator.periodic();
  }
}
