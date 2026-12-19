package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import com.ctre.phoenix6.configs.Slot0Configs;
import edu.wpi.team190.gompeilib.core.utility.control.Gains;
import first.robot.subsystems.v1_DoomSpiral.V1_DoomSpiralConstants;
import first.robot.subsystems.v1_DoomSpiral.V1_DoomSpiralTunerConstants;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("drive-gains")
@DisplayName("Drive gains")
class DriveGainsTest extends DoomSpiralLessonTest {
  private static void sameAs(Slot0Configs tuned, Gains gains, String motors) {
    String where = " for the " + motors + " motors doesn't match the tuner's value.";
    assertEquals(tuned.kP, gains.getKP(), 1e-9, "kP" + where);
    assertEquals(tuned.kD, gains.getKD(), 1e-9, "kD" + where);
    assertEquals(tuned.kS, gains.getKS(), 1e-9, "kS" + where);
    assertEquals(tuned.kV, gains.getKV(), 1e-9, "kV" + where);
  }

  @Test
  @DisplayName("The drive motors use the gains the swerve tuner found")
  void driveGains() {
    sameAs(V1_DoomSpiralTunerConstants.driveGains, V1_DoomSpiralConstants.DRIVE_GAINS, "drive");
  }

  @Test
  @DisplayName("The steering motors use the gains the swerve tuner found")
  void turnGains() {
    sameAs(V1_DoomSpiralTunerConstants.steerGains, V1_DoomSpiralConstants.TURN_GAINS, "steering");
  }
}
