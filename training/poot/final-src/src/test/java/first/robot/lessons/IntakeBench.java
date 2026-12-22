package first.robot.lessons;

import first.robot.subsystems.v3_Poot.superstructure.intake.V3_PootIntake;
import first.robot.subsystems.v3_Poot.superstructure.intake.V3_PootIntakeSensorIO;
import org.wpilib.command2.CommandScheduler;

/** Poot's intake on pretend motors and sensors. */
final class IntakeBench {
  boolean left;
  boolean right;
  final Fakes.Arm pivot = new Fakes.Arm();
  final Fakes.Roller inner = new Fakes.Roller();
  final Fakes.Roller outer = new Fakes.Roller();
  final V3_PootIntake intake =
      new V3_PootIntake(
          pivot,
          inner,
          outer,
          new V3_PootIntakeSensorIO() {
            @Override
            public void updateInputs(V3_PootIntakeSensorIOInputs inputs) {
              inputs.leftCANRange = left;
              inputs.rightCANRange = right;
            }
          });

  IntakeBench() {
    CommandScheduler.getInstance().unregisterSubsystem(intake);
  }

  void loop() {
    intake.periodic();
  }
}
