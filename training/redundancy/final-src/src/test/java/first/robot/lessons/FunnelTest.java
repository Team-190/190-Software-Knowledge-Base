package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.ctre.phoenix6.hardware.CANcoder;
import first.robot.subsystems.shared.drive.DriveConstants;
import first.robot.subsystems.shared.funnel.FunnelConstants;
import first.robot.subsystems.shared.funnel.FunnelSensorIO.FunnelSensorIOInputs;
import first.robot.subsystems.shared.funnel.FunnelSensorIOReal;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.simulation.DIOSim;

/** The funnel's sensors, seeding the clap daddy's encoder, and the beam-break debounce. */
class FunnelTest extends RedundancyLessonTest {
  private static FunnelSensorIOReal io;
  private static final CANcoder CANCODER = new CANcoder(FunnelConstants.CLAP_DADDY_CANCODER_ID, DriveConstants.DRIVE_CONFIG.canBus());
  private static final DIOSim BEAM = new DIOSim(FunnelConstants.CORAL_SENSOR_ID);

  private static FunnelSensorIOInputs read(boolean beam, double cancoderRotations) throws InterruptedException {
    if (io == null) io = new FunnelSensorIOReal();
    FunnelSensorIOInputs in = new FunnelSensorIOInputs();
    for (int i = 0; i < 15; i++) {
      BEAM.setValue(beam);
      CANCODER.getSimState().setRawPosition(cancoderRotations);
      Thread.sleep(20); // the simulated CANcoder runs on its own clock
      io.updateInputs(in);
    }
    return in;
  }

  @Test
  @Tag("reef-funnel-sensors")
  @DisplayName("The beam break shows up as coral")
  void beam() throws InterruptedException {
    assertTrue(read(true, 0).hasCoral, "The beam break says something's there: hasCoral.");
    assertFalse(read(false, 0).hasCoral, "The beam break says nothing's there.");
  }

  @Test
  @Tag("reef-funnel-sensors")
  @DisplayName("The CANcoder's turns, divided by its gearing, are the clap daddy's angle")
  void geared() throws InterruptedException {
    double a = read(false, 0).clapDaddyAbsolutePosition.getRotations();
    double b = read(false, 0.15).clapDaddyAbsolutePosition.getRotations();
    double expected = 0.15 / FunnelConstants.CLAP_DADDY_CANCODER_GEAR_RATIO;
    assertEquals(expected, Math.abs(b - a), 0.005, "The CANcoder turned 0.15 rotations, so the clap daddy turned " + expected + ". Divide by the gearing (CLAP_DADDY_CANCODER_GEAR_RATIO).");
  }

  @Test
  @Tag("reef-funnel-seed")
  @DisplayName("At startup, the clap daddy's motor learns its real angle, once")
  void seeds() {
    FunnelBench b = new FunnelBench();
    b.absolute = Rotation2d.fromDegrees(75);
    b.loop();
    assertNotNull(b.clapDaddy.seededTo, "On the first loop, copy the CANcoder's angle into the motor's encoder.");
    assertEquals(75, b.clapDaddy.seededTo.getDegrees(), 0.01, "The motor should be told it's at the CANcoder's angle.");
    b.clapDaddy.seededTo = null;
    b.absolute = Rotation2d.fromDegrees(10);
    b.loops(5);
    assertEquals(null, b.clapDaddy.seededTo, "Only once: after that, the motor's own encoder keeps track.");
  }

  @Test
  @Tag("reef-funnel-debounce")
  @DisplayName("Coral counts once the beam break has seen it for 50 ms")
  void debounce() {
    FunnelBench b = new FunnelBench();
    b.loops(3);
    b.beam = true;
    b.loop();
    assertFalse(b.funnel.hasCoral(), "The beam just broke: too soon to count it.");
    b.loop();
    assertFalse(b.funnel.hasCoral(), "40 ms isn't enough yet.");
    b.loops(2);
    assertTrue(b.funnel.hasCoral(), "After 80 ms of a broken beam, there's coral.");
  }

  @Test
  @Tag("reef-funnel-debounce")
  @DisplayName("A flicker starts the 50 ms over")
  void flicker() {
    FunnelBench b = new FunnelBench();
    b.beam = true;
    b.loops(2);
    b.beam = false;
    b.loop();
    b.beam = true;
    b.loop();
    assertFalse(b.funnel.hasCoral(), "The beam flickered: start counting again.");
    b.beam = false;
    b.loops(5);
    assertFalse(b.funnel.hasCoral(), "Nothing there: no coral.");
  }
}
