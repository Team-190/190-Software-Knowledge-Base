package first.robot.lessons;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;

import first.robot.v3_Horse.commands.V3_HorseCompositeCommands;
import first.robot.v3_Horse.subsystems.rollerfloor.V3_HorseRollerFloorConstants.RollerFloorState;
import first.robot.v3_Horse.subsystems.shooter.V3_HorseShooterConstants.ShooterGoal;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.wpilib.command2.Command;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;

@Tag("39-score-or-feed")
@DisplayName("39 Score or feed, then fire")
class L39ScoreOrFeedTest extends HorseLessonTest {
  private HorseMechanisms m;
  private Command command;

  @BeforeEach
  void setUp() {
    HorsePose.at(new Pose2d(3, 4, Rotation2d.ZERO));
    HorseShooter.aim(15, 170, 25, 120);
    m = new HorseMechanisms();
    command = V3_HorseCompositeCommands.scoreOrFeedCommand(m.floor, m.shooter.shooter, m.intake.intake);
  }

  @AfterEach
  void zone() {
    HorseShooter.inAllianceZone(false);
  }

  @Test
  @DisplayName("In the alliance zone, it spins up to score")
  void score() {
    HorseShooter.inAllianceZone(true);
    m.start(command);
    m.run(command, 2);
    assertEquals(ShooterGoal.SCORE, m.shooter.goal(), "Near your own hub, shoot into it.");
  }

  @Test
  @DisplayName("Outside the alliance zone, it spins up to feed")
  void feed() {
    HorseShooter.inAllianceZone(false);
    m.start(command);
    m.run(command, 2);
    assertEquals(ShooterGoal.FEED, m.shooter.goal(), "Too far to score, so feed fuel to the alliance zone.");
  }

  @Test
  @DisplayName("Once the shooter is ready and the robot is aimed, the floor feeds fuel in")
  void fires() {
    HorseShooter.inAllianceZone(true);
    HorseMechanisms.aimOff(0);
    m.start(command);
    m.run(command, 10);
    assertEquals(RollerFloorState.RUN, m.floor.getRollerFloorGoal(), "Ready and aimed: run the floor to shoot.");
  }

  @Test
  @DisplayName("It holds fire while the robot is still turning to aim")
  void waitsForAim() {
    HorseShooter.inAllianceZone(true);
    HorseMechanisms.aimOff(30);
    m.start(command);
    m.run(command, 10);
    assertNotEquals(RollerFloorState.RUN, m.floor.getRollerFloorGoal(), "Shooting before the robot is aimed wastes fuel.");
  }

  @Test
  @DisplayName("It holds fire while the shooter is still spinning up")
  void waitsForShooter() {
    HorseShooter.inAllianceZone(true);
    HorseMechanisms.aimOff(0);
    m.shooterArrives = false;
    m.start(command);
    m.run(command, 10);
    assertNotEquals(RollerFloorState.RUN, m.floor.getRollerFloorGoal(), "Shooting before the flywheel is up to speed misses.");
  }
}
