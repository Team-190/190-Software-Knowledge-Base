package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.wpilib.units.Units.Volts;

import edu.wpi.team190.gompeilib.subsystems.generic.roller.GenericRoller;
import first.robot.subsystems.v2_Turnover.clopper.V2_TurnoverClopper;
import first.robot.subsystems.v2_Turnover.clopper.V2_TurnoverClopperConstants;
import first.robot.testing.Peek;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;

@Tag("bindings-operator-clopper-override")
@DisplayName("Operator: clopper overrides")
class BindingsOperatorClopperOverrideTest extends TurnoverControlsTest {
  private static final double SLOW = V2_TurnoverClopperConstants.ROLLER_FLOOR_FEED_VOLTAGE_SLOW.in(Volts);
  private static final double TUNNEL = V2_TurnoverClopperConstants.BALL_TUNNEL_FEED_VOLTAGE.in(Volts);
  private static final double SIDE = V2_TurnoverClopperConstants.BALLS_TO_THE_WALL_FORWARD_VOLTAGE.in(Volts);

  @ParameterizedTest(name = "{0}: {1} at {3} V")
  @CsvSource({
    "b4, rollerFloor, overrideRollerFloor, SLOW",
    "b5, rollerFloor, overrideRollerFloor, -SLOW",
    "c4, ballTunnelTop, overrideTopBallTunnel, TUNNEL",
    "c5, ballTunnelTop, overrideTopBallTunnel, -TUNNEL",
    "d4, ballsToWall, overrideBallsToWall, SIDE",
    "d5, ballsToWall, overrideBallsToWall, -SIDE"
  })
  @DisplayName("While a key is held, it overrides one set of rollers; letting go ends it")
  void override(String key, String roller, String flag, String volts) {
    V2_TurnoverClopper clopper = part("clopper");
    double want =
        (volts.startsWith("-") ? -1 : 1)
            * switch (volts.replace("-", "")) {
              case "SLOW" -> SLOW;
              case "TUNNEL" -> TUNNEL;
              default -> SIDE;
            };
    key(key, true);
    assertTrue(Peek.<Boolean>field(clopper, flag), key.toUpperCase() + " held: override " + roller + ".");
    GenericRoller r = Peek.field(clopper, roller);
    assertEquals(want, r.getVoltageGoal().getNewSetpoint().in(Volts), 1e-9, key.toUpperCase() + " runs " + roller + " at " + want + " V.");
    key(key, false);
    assertFalse(Peek.<Boolean>field(clopper, flag), "Letting go of " + key.toUpperCase() + " ends the override.");
  }
}
