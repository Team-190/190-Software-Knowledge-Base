// Copyright (c) Choreo contributors (adapted from ChoreoLib's AutoChooser)

package first.robot.util;

import static org.wpilib.util.Alert.Level.HIGH;

import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.function.Supplier;
import org.wpilib.command2.Command;
import org.wpilib.command2.Commands;
import org.wpilib.driverstation.Alliance;
import org.wpilib.driverstation.MatchState;
import org.wpilib.driverstation.RobotState;
import org.wpilib.framework.RobotBase;
import org.wpilib.tunable.ComplexTunable;
import org.wpilib.tunable.TunableConfig;
import org.wpilib.tunable.TunableOption;
import org.wpilib.tunable.TunableTable;
import org.wpilib.util.Alert;

/**
 * The autonomous chooser on the dashboard: a {@code Selectable} of named auto commands.
 *
 * <p>An auto is only built when it is selected, while the robot is disabled and the alliance is
 * known, so starting auto never waits on loading paths. Add autos with {@link #addCmd} and publish
 * it with {@code Tunables.publish(String, ComplexTunable)}.
 */
public class AutoChooser implements ComplexTunable {
  static final String NONE_NAME = "Nothing";
  private static final Alert selectedNonexistentAuto =
      new Alert(
          "AutoChooser.selectedNonexistentAuto", "Selected an auto that isn't an option", HIGH);

  private final HashMap<String, Supplier<Command>> autoRoutines =
      new HashMap<>(Map.of(NONE_NAME, Commands::none));

  private String selected = NONE_NAME;
  private String[] options = new String[] {NONE_NAME};

  private Optional<Alliance> allianceAtGeneration = Optional.empty();
  private String nameAtGeneration = NONE_NAME;
  private Command generatedCommand = Commands.none();

  /** Constructs a new {@link AutoChooser}. */
  public AutoChooser() {}

  /**
   * Select a new option in the chooser.
   *
   * <p>This method is called automatically when published as a tunable.
   *
   * @param selectStr The name of the option to select.
   * @return The name of the selected option.
   */
  public String select(String selectStr) {
    return select(selectStr, false);
  }

  private String select(String selectStr, boolean force) {
    selected = selectStr;
    if (selected.equals(nameAtGeneration)
        && allianceAtGeneration.equals(MatchState.getAlliance())) {
      // early return if the selected auto matches the active auto
      return nameAtGeneration;
    }
    boolean dsValid = RobotState.isDisabled() && MatchState.getAlliance().isPresent();
    if (dsValid || force) {
      if (!autoRoutines.containsKey(selected) && !selected.equals(NONE_NAME)) {
        selected = NONE_NAME;
        selectedNonexistentAuto.set(true);
      } else {
        selectedNonexistentAuto.set(false);
      }
      allianceAtGeneration = MatchState.getAlliance();
      nameAtGeneration = selected;
      generatedCommand = autoRoutines.get(nameAtGeneration).get().withName(nameAtGeneration);
    } else {
      allianceAtGeneration = Optional.empty();
      nameAtGeneration = NONE_NAME;
      generatedCommand = Commands.none();
    }
    return nameAtGeneration;
  }

  /**
   * Adds a Command to the auto chooser.
   *
   * <p>This is done to load autonomous commands when and only when they are selected, in order to
   * save memory and file loading time for unused autonomous commands.
   *
   * <p>The generators are only run when the DriverStation is disabled and the alliance is known.
   *
   * <h3>Example:</h3>
   *
   * <pre><code>
   * AutoChooser chooser;
   * Autos autos = new Autos(swerve, shooter, intake, feeder);
   * public Robot() {
   *   chooser = new AutoChooser();
   *   Tunables.publish("Auto Chooser", chooser);
   *   // fourPieceLeft is a method that returns a command.
   *   chooser.addCmd("4 Piece left", autos::fourPieceLeft);
   *   chooser.addCmd("Just Shoot", shooter::shoot);
   * }
   * </code></pre>
   *
   * @param name The name of the autonomous command.
   * @param generator The function that generates an autonomous command.
   * @see AutoChooser#addRoutine
   */
  public void addCmd(String name, Supplier<Command> generator) {
    autoRoutines.put(name, generator);
    options = autoRoutines.keySet().toArray(new String[0]);
  }

  /**
   * Gets a Command that schedules the selected auto routine. This Command shares the lifetime of
   * the scheduled Command. This Command can directly be bound to a trigger, like so:
   *
   * <pre><code>
   *     AutoChooser chooser = ...;
   *
   *     public Robot() {
   *         RobotModeTriggers.autonomous().whileTrue(chooser.selectedCommandScheduler());
   *     }
   * </code></pre>
   *
   * @return A command that runs the selected auto
   */
  public Command selectedCommandScheduler() {
    return Commands.defer(() -> selectedCommand().asProxy(), Set.of());
  }

  /**
   * Returns the currently selected command.
   *
   * <p>If you plan on using this {@link Command} in a {@code Trigger} it is recommended to use
   * {@link #selectedCommandScheduler()} instead.
   *
   * @return The currently selected command.
   */
  public Command selectedCommand() {
    if (RobotBase.isSimulation() && nameAtGeneration == NONE_NAME) {
      select(selected, true);
    }
    return generatedCommand;
  }

  @Override
  public void publishTunable(TunableTable table) {
    table.publishValue(
        "default", () -> NONE_NAME, null, String.class, TunableConfig.of(TunableOption.IMMUTABLE));
    table.publishValue(
        "options", () -> options, null, String[].class, TunableConfig.of(TunableOption.IMMUTABLE));
    table.publishValue(
        "selected",
        () -> selected,
        this::select,
        String.class,
        TunableConfig.of(TunableOption.ROBUST));
    table.publishValue(
        "active",
        () -> select(selected),
        null,
        String.class,
        TunableConfig.of(TunableOption.IMMUTABLE));
  }

  @Override
  public String getTunableType() {
    return "Selectable";
  }
}
