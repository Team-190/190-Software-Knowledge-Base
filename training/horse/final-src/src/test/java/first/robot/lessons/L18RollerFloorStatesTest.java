package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.wpilib.units.Units.Volts;

import first.robot.testing.Peek;
import first.robot.v3_Horse.V3_HorseRobotState;
import first.robot.v3_Horse.subsystems.rollerfloor.V3_HorseRollerFloor;
import first.robot.v3_Horse.subsystems.rollerfloor.V3_HorseRollerFloorConstants;
import first.robot.v3_Horse.subsystems.rollerfloor.V3_HorseRollerFloorConstants.RollerFloorState;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("18-rollerfloor-states")
@DisplayName("18 Roller floor: states")
class L18RollerFloorStatesTest extends HorseLessonTest {
  private Fakes.Roller motor;
  private V3_HorseRollerFloor floor;

  @BeforeEach
  void setUp() {
    motor = new Fakes.Roller();
    floor = offScheduler(new V3_HorseRollerFloor(motor));
  }

  /** Puts the floor in {@code state} (without lesson 19's command) and runs one loop. */
  private double voltsIn(RollerFloorState state) {
    Peek.set(floor, "rollerFloorGoal", state);
    floor.periodic();
    assertNotNull(motor.volts, "The roller floor never sent the motor a voltage.");
    return motor.volts.in(Volts);
  }

  @Test
  @DisplayName("RUN spins the floor at the run voltage and says the hopper is running")
  void run() {
    assertEquals(V3_HorseRollerFloorConstants.ROLLER_FLOOR_RUN_VOLTAGE.in(Volts), voltsIn(RollerFloorState.RUN), 0.01, "RUN uses the run voltage.");
    assertTrue(V3_HorseRobotState.isHopperRunning(), "The shooter needs to know fuel is feeding. Tell RobotState.");
  }

  @Test
  @DisplayName("OVERRIDE uses the operator's override voltage, and the hopper doesn't count as running")
  void override() {
    floor.setOverrideRollerFloorVoltage(Volts.of(-5));
    assertEquals(-5, voltsIn(RollerFloorState.OVERRIDE), 0.01, "OVERRIDE uses whatever override voltage was set.");
    assertFalse(V3_HorseRobotState.isHopperRunning(), "An override isn't a shot.");
  }

  @Test
  @DisplayName("STOP stops feeding fuel")
  void stop() {
    voltsIn(RollerFloorState.RUN);
    double stopped = voltsIn(RollerFloorState.STOP);
    assertTrue(stopped <= 0, "STOP should stop pushing fuel toward the shooter. The motor got " + stopped + " V.");
    assertFalse(V3_HorseRobotState.isHopperRunning(), "A stopped floor isn't feeding.");
  }
}
