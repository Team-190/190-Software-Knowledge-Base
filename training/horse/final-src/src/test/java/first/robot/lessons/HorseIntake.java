package first.robot.lessons;

import first.robot.v3_Horse.subsystems.intake.V3_HorseIntake;

/** An intake on fake motors, with a trigger the test can move. */
final class HorseIntake {
  final Fakes.Roller left = new Fakes.Roller();
  final Fakes.Roller right = new Fakes.Roller();
  final Fakes.Roller kicker = new Fakes.Roller();
  final Fakes.Extension leftExtension = new Fakes.Extension();
  final Fakes.Extension rightExtension = new Fakes.Extension();
  /** How far the driver pulls the trigger, 0 to 1. */
  double trigger;
  final V3_HorseIntake intake;

  HorseIntake() {
    intake =
        HorseLessonTest.offScheduler(
            new V3_HorseIntake(left, right, kicker, leftExtension, rightExtension, () -> trigger));
  }
}
