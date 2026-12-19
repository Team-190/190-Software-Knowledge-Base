package first.robot.util;

import java.util.HashMap;
import java.util.Optional;
import java.util.function.Consumer;
import java.util.function.Supplier;
import lombok.Setter;
import org.wpilib.command2.Command;
import org.wpilib.command2.CommandScheduler;
import org.wpilib.command2.Commands;
import org.wpilib.driverstation.Alliance;
import org.wpilib.driverstation.MatchState;
import org.wpilib.driverstation.RobotState;
import org.wpilib.framework.RobotBase;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.tunable.ComplexTunable;
import org.wpilib.tunable.TunableConfig;
import org.wpilib.tunable.TunableOption;
import org.wpilib.tunable.TunableTable;
import org.wpilib.tunable.Tunables;
import org.wpilib.util.Alert;

/**
 * The autonomous chooser on the dashboard: named auto commands, each built only when it is picked
 * (while disabled, once the alliance is known), so starting auto never waits on loading paths.
 *
 * <p>On top of a plain chooser it can put the robot at the picked auto's starting pose, and run a
 * command as soon as an auto is picked (for example, to show its path in AdvantageScope).
 */
public class BetterAutoChooser implements ComplexTunable {
  private final String DO_NOTHING_NAME;
  private static final Alert selectedNonexistentAuto =
      new Alert(
          "BetterAutoChooser.selectedNonexistentAuto",
          "Selected an auto that isn't an option",
          Alert.Level.HIGH);

  private final HashMap<String, Supplier<Command>> autoRoutines = new HashMap<>();
  private final HashMap<String, Supplier<Pose2d>> startingPoses = new HashMap<>();
  private final HashMap<String, Supplier<Command>> onSelectCommand = new HashMap<>();

  private String selected;
  private String[] options = new String[] {};

  private Optional<Alliance> allianceAtGeneration = Optional.empty();
  private String nameAtGeneration;
  private Command generatedCommand;
  private Command prerunCommand;

  private final Consumer<Pose2d> resetPoseConsumer;
  @Setter private boolean resetPose;

  /** Constructs a new {@link BetterAutoChooser}. */
  public BetterAutoChooser(Consumer<Pose2d> resetPoseConsumer) {
    this("Nothing", resetPoseConsumer, true);
  }

  public BetterAutoChooser(Consumer<Pose2d> resetPoseConsumer, boolean resetPose) {
    this("Nothing", resetPoseConsumer, resetPose);
  }

  /**
   * Constructs a new {@link BetterAutoChooser} with the given name for the do-nothing default
   * option.
   *
   * @param doNothingName The option name for the default choice.
   */
  public BetterAutoChooser(
      String doNothingName, Consumer<Pose2d> resetPoseConsumer, boolean resetPose) {
    DO_NOTHING_NAME = doNothingName;
    nameAtGeneration = DO_NOTHING_NAME;
    generatedCommand = Commands.none();
    prerunCommand = Commands.none();
    addCmd(DO_NOTHING_NAME, Commands::none);
    select(DO_NOTHING_NAME);

    this.resetPoseConsumer = resetPoseConsumer;
    this.resetPose = resetPose;
  }

  public BetterAutoChooser(String doNothingName) {
    this(doNothingName, s -> {}, false);
  }

  public BetterAutoChooser() {
    this("Nothing");
  }

  /**
   * @return the name of the default do-nothing option.
   */
  public String getDefaultName() {
    return DO_NOTHING_NAME;
  }

  /**
   * Select a new option in the chooser.
   *
   * <p>This method is called automatically when published as a sendable.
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
      if (!autoRoutines.containsKey(selected) && !selected.equals(DO_NOTHING_NAME)) {
        selected = DO_NOTHING_NAME;
        selectedNonexistentAuto.set(true);
      } else {
        selectedNonexistentAuto.set(false);
      }
      allianceAtGeneration = MatchState.getAlliance();
      nameAtGeneration = selected;
      generatedCommand = autoRoutines.get(nameAtGeneration).get().withName(nameAtGeneration);
    } else {
      allianceAtGeneration = Optional.empty();
      nameAtGeneration = DO_NOTHING_NAME;
      generatedCommand = Commands.none();
      return nameAtGeneration; // early return if auto invalid
    }

    if (startingPoses.containsKey(nameAtGeneration) && resetPose) {
      resetPoseConsumer.accept(startingPoses.get(nameAtGeneration).get());
    }

    CommandScheduler.getInstance().cancel(prerunCommand);
    if (onSelectCommand.containsKey(nameAtGeneration)) {
      prerunCommand = onSelectCommand.get(nameAtGeneration).get().ignoringDisable(true);
    } else {
      prerunCommand = Commands.none();
    }
    CommandScheduler.getInstance().schedule(prerunCommand);

    return nameAtGeneration;
  }

  public BetterAutoChooser addRoutineConfig(String name, AutoRoutineConfiguration config) {
    onSelectCommand.put(name, config.prerunCmd());
    return addCmd(name, config.autoCommand(), config.startingPose());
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
   * BetterAutoChooser chooser;
   * Autos autos = new Autos(swerve, shooter, intake, feeder);
   * public Robot() {
   *   chooser = new BetterAutoChooser();
   *   chooser.publish("Autonomous Modes");
   *   // fourPieceLeft is a method that returns a command.
   *   chooser.addCmd("4 Piece left", autos::fourPieceLeft);
   *   chooser.addCmd("Just Shoot", shooter::shoot);
   * }
   * </code></pre>
   *
   * @param name The name of the autonomous command.
   * @param generator The function that generates an autonomous command.
   * @return This {@link BetterAutoChooser} instance, to allow for method chaining.
   */
  public BetterAutoChooser addCmd(String name, Supplier<Command> generator) {
    autoRoutines.put(name, generator);
    options = autoRoutines.keySet().toArray(new String[0]);
    return this;
  }

  public BetterAutoChooser addCmd(
      String name, Supplier<Command> generator, Supplier<Pose2d> startingPose) {
    startingPoses.put(name, startingPose);
    return addCmd(name, generator);
  }

  public BetterAutoChooser addCmdRoutine(
      String name, Supplier<Command> generator, Supplier<Command> onSelectCmd) {
    onSelectCommand.put(name, onSelectCmd);
    return addCmd(name, generator);
  }

  /**
   * Returns the currently selected command.
   *
   * @return The currently selected command.
   */
  public Command selectedCommand() {
    if (RobotBase.isSimulation() && nameAtGeneration == DO_NOTHING_NAME) {
      select(selected, true);
    }
    CommandScheduler.getInstance().cancel(prerunCommand);
    return generatedCommand;
  }

  /**
   * Publishes this chooser as a {@code Selectable} at /{@code name}, the format Elastic's ComboBox
   * Chooser and the IDE's Auto menu read (like Horse's and Turnover's {@code
   * LoggedNetworkChooser}).
   */
  public void publish(String name) {
    Tunables.publish(name, this);
  }

  /** Call every loop: rebuilds the picked auto if the alliance changed. */
  public void update() {
    select(selected);
  }

  @Override
  public void publishTunable(TunableTable table) {
    table.publishValue(
        "default",
        () -> DO_NOTHING_NAME,
        null,
        String.class,
        TunableConfig.of(TunableOption.IMMUTABLE));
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

  /**
   * An auto for {@link #addRoutineConfig}: its command, where it starts, and what to run once
   * picked.
   */
  public record AutoRoutineConfiguration(
      Supplier<Command> autoCommand, Supplier<Pose2d> startingPose, Supplier<Command> prerunCmd) {}
}
