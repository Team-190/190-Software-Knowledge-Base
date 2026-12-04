package first.robot.subsystems.shared.elevator;

import static org.wpilib.units.Units.*;

import com.ctre.phoenix6.signals.InvertedValue;
import edu.wpi.team190.gompeilib.core.utility.control.Gains;
import edu.wpi.team190.gompeilib.core.utility.control.constraints.LinearConstraints;
import edu.wpi.team190.gompeilib.subsystems.extension.ExtensionConstants;
import edu.wpi.team190.gompeilib.subsystems.extension.ExtensionConstants.ExtensionParameters;
import first.robot.Constants;
import first.robot.Constants.Mode;
import first.robot.FieldConstants.Reef.ReefState;
import first.robot.util.PhoenixUtil;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.wpilib.math.system.DCMotor;
import org.wpilib.math.util.Units;

/**
 * StackUp's elevator, described for GompeiLib's {@code Extension}: four Kraken X60s on a 2.256 in
 * drum through a 4:1 gearbox, 0 to 56.8 in (1.43 m + 0.5 in) of travel. Slot 0 holds the gains for moving between heights,
 * slot 1 the softer gains for settling into stow (goal 0).
 */
public class ElevatorConstants {
  private static final boolean SIM = Constants.getMode() == Mode.SIM;

  public static final Gains GAINS =
      SIM
          ? Gains.builder().withPrefix("Elevator/Gains").withKP(20.0).build()
          : Gains.builder()
              .withPrefix("Elevator/Gains")
              .withKP(67.0)
              .withKD(0.1)
              .withKS(0.225)
              .withKG(0.075)
              .build();

  public static final Gains STOW_GAINS =
      SIM
          ? Gains.builder().withPrefix("Elevator/Stow Gains").withKP(20.0).build()
          : Gains.builder()
              .withPrefix("Elevator/Stow Gains")
              .withKP(67.0)
              .withKD(0.1)
              .withKS(0.225)
              .withKG(0.075)
              .build();

  public static final LinearConstraints CONSTRAINTS =
      LinearConstraints.builder()
          .withPrefix("Elevator")
          .withMaxAcceleration(MetersPerSecondPerSecond.of(SIM ? 101.078594 : 190.0))
          .withMaxVelocity(MetersPerSecond.of(SIM ? 11.329982 : 41.0))
          .withGoalTolerance(Meters.of(0.02))
          .build();

  public static final ExtensionConstants ELEVATOR_CONSTANTS =
      ExtensionConstants.builder()
          .withLeaderCANID(20)
          .withLeaderInvertedValue(InvertedValue.CounterClockwise_Positive)
          .withOpposedFollowerCANID(21)
          .withAlignedFollowerCANID(22)
          .withOpposedFollowerCANID(23)
          .withCanBus(PhoenixUtil.DEFAULT_CAN_BUS)
          // #student reef-elevator-gearing Gear ratio from motor to drum, and the drum radius in meters (see the class comment).
          .withExtensionGearRatio(4.0)
          .withDrumRadius(Units.inchesToMeters(2.256 / 2.0))
          // #else
          // .withExtensionGearRatio(1.0)
          // .withDrumRadius(0.0254)
          // #endstudent
          .withExtensionSupplyCurrentLimit(40.0)
          .withExtensionStatorCurrentLimit(80.0)
          .withExtensionParameters(
              ExtensionParameters.builder()
                  .withEXTENSION_MOTOR_CONFIG(DCMotor.getKrakenX60Foc(4))
                  .withCARRIAGE_MASS_KG(6.803886)
                  .withMIN_LENGTH(Meters.of(0.0))
                  .withMAX_LENGTH(Meters.of(1.43 + Units.inchesToMeters(0.5)))
                  .withNUM_MOTORS(4)
                  .build())
          .withSlot0Gains(GAINS)
          .withSlot1Gains(STOW_GAINS)
          .withConstraints(CONSTRAINTS)
          .withVerticalGravity(true)
          .withVoltageOffsetStep(Volts.of(0.25))
          .withHeightOffsetStep(Inches.of(0.5))
          .build();

  /** Which elevator height each reef/operator selection uses. */
  public static final Map<ReefState, ElevatorPositions> REEF_STATE_ELEVATOR_POSITION_MAP =
      Map.ofEntries(
            Map.entry(ReefState.STOW, ElevatorPositions.STOW),
            Map.entry(ReefState.POST_PROCESSOR, ElevatorPositions.POST_PROCESSOR),
            Map.entry(ReefState.HIGH_STOW, ElevatorPositions.HIGH_STOW),
            Map.entry(ReefState.CORAL_INTAKE, ElevatorPositions.CORAL_INTAKE),
            Map.entry(ReefState.ALGAE_FLOOR_INTAKE, ElevatorPositions.ALGAE_INTAKE),
            Map.entry(ReefState.ALGAE_MID, ElevatorPositions.ALGAE_MID),
            Map.entry(ReefState.HANDOFF, ElevatorPositions.HANDOFF),
            Map.entry(ReefState.ALGAE_INTAKE_TOP, ElevatorPositions.ALGAE_INTAKE_TOP),
            Map.entry(ReefState.ALGAE_INTAKE_BOTTOM, ElevatorPositions.ALGAE_INTAKE_BOT),
            Map.entry(ReefState.L1, ElevatorPositions.L1),
            Map.entry(ReefState.L2, ElevatorPositions.L2),
            Map.entry(ReefState.L3, ElevatorPositions.L3),
            Map.entry(ReefState.L4, ElevatorPositions.L4),
            Map.entry(ReefState.L4_PLUS, ElevatorPositions.L4_PLUS),
            Map.entry(ReefState.ALGAE_SCORE, ElevatorPositions.ALGAE_SCORE));

  public static record PositionConstants(double V1, double V2, double V3) {}

  @RequiredArgsConstructor
  public static enum ElevatorPositions {
    STOW(new PositionConstants(0.0, 0.0, 0.0)),
    POST_PROCESSOR(new PositionConstants(0.5, 0.5, 0.5)),
    CORAL_INTAKE(new PositionConstants(0.0, 0.0, Units.inchesToMeters(34.85))),
    ALGAE_INTAKE(
        new PositionConstants(
            0.2161583093038944 + Units.inchesToMeters(1),
            0.2161583093038944 + Units.inchesToMeters(1),
            0.1819)),
    ALGAE_MID(
        new PositionConstants(
            0.7073684509805078, 0.7073684509805078, 1.2)), // USED AS PRE-HANDOFF FOR V3
    ALGAE_INTAKE_TOP(
        new PositionConstants(
            1.17 - Units.inchesToMeters(8),
            1.17 - Units.inchesToMeters(8),
            Units.inchesToMeters(40))),
    ALGAE_INTAKE_BOT(
        new PositionConstants(
            0.79 - Units.inchesToMeters(8),
            0.79 - Units.inchesToMeters(8),
            Units.inchesToMeters(24))),
    ASS_TOP(new PositionConstants(1.2, 0.0, 0.0)),
    ASS_BOT(new PositionConstants(0.82, 0.0, 0.0)),
    L1(
        new PositionConstants(
            0.11295250319916351, 0.11295250319916351, Units.inchesToMeters(34.75))),
    L2(new PositionConstants(0.37296301250898894, 0.37296301250898894, Units.inchesToMeters(12.5))),
    L3(
        new PositionConstants(
            0.7606347556550676 + Units.inchesToMeters(1.0),
            0.7606347556550676 + Units.inchesToMeters(1.0),
            Units.inchesToMeters(12.5 + 15.87))),
    L4(
        new PositionConstants(
            1.3864590139769697 + Units.inchesToMeters(0.5),
            1.3864590139769697 + Units.inchesToMeters(0.5),
            Units.inchesToMeters(50))),
    L4_PLUS(
        new PositionConstants(
            0.0,
            1.3864590139769697 + Units.inchesToMeters(2.0),
            0.0)), // DOES NOT EXIST FOR V3 AND V1
    ALGAE_SCORE(
        new PositionConstants(
            1.3864590139769697 + Units.inchesToMeters(0.5),
            1.3864590139769697 + Units.inchesToMeters(0.5),
            Units.inchesToMeters(53))),

    HIGH_STOW(new PositionConstants(0, 0, 0.5)),
    HANDOFF(new PositionConstants(0, 0, Units.inchesToMeters(33.25))),
    ;

    private final PositionConstants position;

    public double getPosition() {
      return position.V1();
    }

    public static ElevatorPositions getPosition(ReefState state) {
      for (ElevatorPositions pos : values()) {
        if (REEF_STATE_ELEVATOR_POSITION_MAP.get(state) == pos) {
          return pos;
        }
      }
      return null;
    }
  }
}
