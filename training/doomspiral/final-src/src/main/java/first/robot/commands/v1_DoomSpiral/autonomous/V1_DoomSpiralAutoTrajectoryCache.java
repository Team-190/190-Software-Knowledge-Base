package first.robot.commands.v1_DoomSpiral.autonomous;

import org.wpilib.command2.button.RobotModeTriggers;
import org.wpilib.command2.button.Trigger;
import org.wpilib.math.filter.Debouncer;

/**
 * What DoomSpiral's autos share. (In 2k26 this also cached every Choreo trajectory; the autos now
 * load their PathPlanner paths with {@code AutoPaths}.)
 */
public class V1_DoomSpiralAutoTrajectoryCache {

  public static final Trigger GO_BACK_TRIGGER =
      RobotModeTriggers.autonomous().debounce(16, Debouncer.DebounceType.RISING);
}
