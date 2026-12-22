package first.robot.lessons;

import first.robot.FieldConstants.Reef;
import first.robot.FieldConstants.Reef.ReefPose;
import first.robot.FieldConstants.Reef.ReefState;
import first.robot.RobotState;
import java.util.ArrayList;
import java.util.List;
import org.wpilib.command2.Command;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Rotation2d;
import org.wpilib.math.geometry.Translation2d;
import org.wpilib.math.kinematics.ChassisVelocities;

/** Lines up on a reef post: the robot moves the way the command asks, and RobotState follows. */
final class AlignBench {
  static final int TAG = 20;
  final RecordingDrive drive;
  Pose2d pose;
  final List<Double> distances = new ArrayList<>();

  AlignBench(RecordingDrive drive) {
    this.drive = drive;
    StateBench.alliance("blue");
    RobotState.setReefPost(ReefPose.LEFT);
    RobotState.setReefHeight(ReefState.L3);
  }

  /** The post's setpoint, with the robot already facing the way it scores there. */
  Pose2d post() {
    Pose2d spot = ClosestTagTest.inFrontOf(TAG);
    Rotation2d base = Reef.reefMap.get(TAG).getPostSetpoint(ReefPose.LEFT).getRotation();
    StateBench.place(new Pose2d(spot.getTranslation(), base));
    Rotation2d facing = RobotState.getReefAlignData().coralSetpoint().getRotation();
    StateBench.place(new Pose2d(spot.getTranslation(), facing));
    return RobotState.getReefAlignData().coralSetpoint();
  }

  /** Puts the robot exactly on the algae setpoint in front of the tag; returns it. */
  Pose2d atAlgae() {
    Pose2d spot = ClosestTagTest.inFrontOf(TAG);
    StateBench.place(spot);
    Pose2d algae = RobotState.getReefAlignData().algaeSetpoint();
    StateBench.place(algae);
    pose = RobotState.getReefAlignData().algaeSetpoint();
    StateBench.place(pose);
    return pose;
  }

  /** Starts {@code off} from the post (field meters), facing the post's heading. */
  AlignBench from(Translation2d off) {
    Pose2d p = post();
    pose = new Pose2d(p.getTranslation().plus(off), p.getRotation());
    StateBench.place(pose);
    return this;
  }

  double distance() {
    return pose.getTranslation().getDistance(RobotState.getReefAlignData().coralSetpoint().getTranslation());
  }

  /** Runs {@code command} for {@code loops} loops, moving the robot as asked. Returns whether it ended. */
  boolean run(Command command, int loops) {
    distances.clear();
    distances.add(distance());
    drive.last = new ChassisVelocities();
    command.initialize();
    for (int i = 0; i < loops; i++) {
      command.execute();
      ChassisVelocities v = drive.last;
      Translation2d field = new Translation2d(v.vx, v.vy).rotateBy(pose.getRotation());
      pose = new Pose2d(pose.getTranslation().plus(field.times(0.02)), pose.getRotation().plus(Rotation2d.fromRadians(v.omega * 0.02)));
      StateBench.place(pose);
      distances.add(distance());
      if (command.isFinished()) {
        command.end(false);
        return true;
      }
    }
    command.end(true);
    return false;
  }
}
