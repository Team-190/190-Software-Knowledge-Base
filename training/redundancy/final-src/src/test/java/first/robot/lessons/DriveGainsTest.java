package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;

import edu.wpi.team190.gompeilib.core.utility.control.Gains;
import first.robot.subsystems.shared.drive.DriveConstants;
import first.robot.subsystems.shared.drive.TunerConstantsV2_Redundancy;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("reef-drive-gains")
@DisplayName("Drive gains")
class DriveGainsTest extends RedundancyLessonTest {
  @Test
  @DisplayName("The drive motors use the gains Tuner X found")
  void driveGains() {
    Gains g = DriveConstants.DRIVE_GAINS;
    var tuned = TunerConstantsV2_Redundancy.driveGains;
    assertEquals(tuned.kP, g.getKP(), 1e-9, "Drive kP doesn't match Tuner X's driveGains.");
    assertEquals(tuned.kD, g.getKD(), 1e-9, "Drive kD doesn't match Tuner X's driveGains.");
    assertEquals(tuned.kS, g.getKS(), 1e-9, "Drive kS doesn't match Tuner X's driveGains.");
    assertEquals(tuned.kV, g.getKV(), 1e-9, "Drive kV doesn't match Tuner X's driveGains.");
  }

  @Test
  @DisplayName("The steering motors use Tuner X's steer gains")
  void turnGains() {
    Gains g = DriveConstants.TURN_GAINS;
    var tuned = TunerConstantsV2_Redundancy.steerGains;
    assertEquals(tuned.kP, g.getKP(), 1e-9, "Steering kP doesn't match Tuner X's steerGains.");
    assertEquals(tuned.kD, g.getKD(), 1e-9, "Steering kD doesn't match Tuner X's steerGains.");
  }
}
