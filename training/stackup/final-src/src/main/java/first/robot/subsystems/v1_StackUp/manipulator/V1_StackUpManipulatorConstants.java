package first.robot.subsystems.v1_StackUp.manipulator;

import edu.wpi.team190.gompeilib.core.utility.tunable.GompeiTunables;
import org.wpilib.tunable.Tunable;

public class V1_StackUpManipulatorConstants {
  public static final int MANIPULATOR_CAN_ID;
  public static final double SUPPLY_CURRENT_LIMIT;
  public static final double MANIPULATOR_CURRENT_THRESHOLD;
  public static final double MANIPULATOR_TOGGLE_ARM_ROTATION_RADIANS;
  public static final Voltages VOLTAGES;

  static {
    MANIPULATOR_CAN_ID = 30;
    SUPPLY_CURRENT_LIMIT = 40.0;
    MANIPULATOR_CURRENT_THRESHOLD = 39.0;
    MANIPULATOR_TOGGLE_ARM_ROTATION_RADIANS = 10;
    VOLTAGES =
        new Voltages(
            GompeiTunables.value("Manipulator/Intake Volts", 6.0),
            GompeiTunables.value("Manipulator/L4 Volts", 4.0),
            GompeiTunables.value("Manipulator/Score Volts", 10.0),
            GompeiTunables.value("Manipulator/Remove Algae Volts", 12.0),
            GompeiTunables.value("Manipulator/HalfScore Volts", 1.0),
            GompeiTunables.value("Manipulator/L1 Volts", 3.5));
  }

  public static final record Voltages(
      Tunable<Double> INTAKE_VOLTS,
      Tunable<Double> L4_VOLTS,
      Tunable<Double> SCORE_VOLTS,
      Tunable<Double> REMOVE_ALGAE,
      Tunable<Double> HALF_VOLTS,
      Tunable<Double> L1_VOLTS) {}
}
