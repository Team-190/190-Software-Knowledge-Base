package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;

import edu.wpi.team190.gompeilib.core.utility.phoenix.GainSlot;
import first.robot.subsystems.shared.elevator.ElevatorConstants.ElevatorPositions;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("reef-elevator-periodic")
@DisplayName("The elevator's loop")
class ElevatorPeriodicTest extends RedundancyLessonTest {
  @Test
  @DisplayName("Holding a height sends that height to the motors")
  void sendsHeight() {
    ElevatorBench b = new ElevatorBench();
    b.elevator.setPosition(ElevatorPositions.L3);
    b.loop();
    assertNotNull(b.motor.goalMeters, "Every loop, the elevator should tell its Extension the height to go to.");
    assertEquals(ElevatorPositions.L3.getPosition(), b.motor.goalMeters, 1e-6, "That's not the height it was asked to hold.");
  }

  @Test
  @DisplayName("Moving uses slot 0; settling into stow uses slot 1")
  void slots() {
    ElevatorBench b = new ElevatorBench();
    b.elevator.setPosition(ElevatorPositions.L2);
    b.loop();
    assertEquals(GainSlot.ZERO, b.motor.slot, "Going anywhere but stow, use the slot-0 gains.");
    b.elevator.setPosition(ElevatorPositions.STOW);
    b.loop();
    assertEquals(GainSlot.ONE, b.motor.slot, "Going to stow (goal 0), use the softer slot-1 gains.");
  }

  @Test
  @DisplayName("Driving by voltage, the loop doesn't take over")
  void voltage() {
    ElevatorBench b = new ElevatorBench();
    b.elevator.setPosition(ElevatorPositions.L2);
    b.loop();
    b.elevator.setVoltage(3);
    int before = b.motor.positionGoals;
    b.loop();
    b.loop();
    assertEquals(before, b.motor.positionGoals, "While something drives the elevator by voltage, don't send height goals (that would switch it back).");
    assertEquals(3.0, b.motor.volts, 1e-6, "The voltage should reach the motors.");
  }
}
