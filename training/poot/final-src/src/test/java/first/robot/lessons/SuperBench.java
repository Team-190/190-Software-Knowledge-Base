package first.robot.lessons;

import first.robot.RobotState;
import first.robot.subsystems.shared.elevator.Elevator;
import first.robot.subsystems.v3_Poot.superstructure.V3_PootSuperstructure;
import first.robot.subsystems.v3_Poot.superstructure.V3_PootSuperstructureEdges.EdgeCommand;
import first.robot.subsystems.v3_Poot.superstructure.V3_PootSuperstructureStates;
import first.robot.testing.Peek;
import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Method;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.jgrapht.Graph;
import org.wpilib.command2.Command;
import org.wpilib.command2.CommandScheduler;
import org.wpilib.simulation.DriverStationSim;
import org.wpilib.simulation.SimHooks;

/**
 * Poot's superstructure on pretend mechanisms. Each mechanism moves toward its goal at a speed the
 * test picks; the command scheduler runs the edges, as on the robot.
 */
final class SuperBench implements AutoCloseable {
  final ElevatorBench.Motor elevatorMotor = new ElevatorBench.Motor();
  final Elevator elevator = new Elevator(elevatorMotor);
  final IntakeBench intakeBench = new IntakeBench();
  final ManipulatorBench manipulatorBench = new ManipulatorBench();
  final V3_PootSuperstructure superstructure;
  /** Every state the superstructure was in, in order, without repeats. */
  final List<V3_PootSuperstructureStates> visited = new ArrayList<>();

  SuperBench() {
    CommandScheduler.getInstance().unregisterSubsystem(elevator);
    superstructure = new V3_PootSuperstructure(elevator, intakeBench.intake, manipulatorBench.manipulator);
    speed(1000);
    RobotState.setMode(RobotState.RobotMode.TELEOP);
  }

  /** Mechanism speed: meters (elevator) and 10 × that in degrees (arms) per loop. Infinite-ish by default. */
  SuperBench speed(double metersPerLoop) {
    elevatorMotor.metersPerLoop = metersPerLoop;
    intakeBench.pivot.degPerLoop = metersPerLoop * 100;
    manipulatorBench.arm.degPerLoop = metersPerLoop * 100;
    return this;
  }

  /** One robot loop: the scheduler runs the superstructure's periodic, then the edge commands. */
  void loop() {
    SimHooks.stepTiming(0.02);
    DriverStationSim.notifyNewData();
    CommandScheduler.getInstance().run();
    var now = superstructure.getCurrentState();
    if (visited.isEmpty() || visited.get(visited.size() - 1) != now) visited.add(now);
  }

  /** The mechanisms' own loops only (no state machine). */
  void mechanisms() {
    SimHooks.stepTiming(0.02);
    elevator.periodic();
    intakeBench.intake.periodic();
    manipulatorBench.manipulator.periodic();
  }

  /** Puts every mechanism exactly at its goal. */
  void arrive() {
    if (elevatorMotor.goalMeters != null) elevatorMotor.meters = elevatorMotor.goalMeters;
    if (intakeBench.pivot.positionGoal != null) intakeBench.pivot.position = intakeBench.pivot.positionGoal;
    if (manipulatorBench.arm.positionGoal != null) manipulatorBench.arm.position = manipulatorBench.arm.positionGoal;
  }

  /** Runs {@code command} by hand with the mechanisms' loops; returns whether it finished within {@code loops}. */
  boolean runs(Command command, int loops, Runnable eachLoop) {
    command.initialize();
    for (int i = 0; i < loops; i++) {
      mechanisms();
      eachLoop.run();
      command.execute();
      if (command.isFinished()) {
        command.end(false);
        return true;
      }
    }
    command.end(true);
    return false;
  }

  void loops(int n) {
    for (int i = 0; i < n; i++) loop();
  }

  /** Sets the goal the way the robot's commands do. */
  void goal(V3_PootSuperstructureStates goal) {
    Command c = superstructure.runGoal(goal);
    c.initialize();
    c.execute();
    c.end(false);
  }

  /** Runs until the superstructure is at {@code state} (at most {@code max} loops); returns whether it got there. */
  boolean until(V3_PootSuperstructureStates state, int max) {
    for (int i = 0; i < max; i++) {
      if (superstructure.getCurrentState() == state && superstructure.getNextState() == null) return true;
      loop();
    }
    return superstructure.getCurrentState() == state;
  }

  Graph<V3_PootSuperstructureStates, EdgeCommand> graph() {
    return Peek.field(superstructure, "graph");
  }

  /** The superstructure's own isEdgeAllowed (private: a later lesson's search uses it). */
  boolean allowed(V3_PootSuperstructureStates from, V3_PootSuperstructureStates to, V3_PootSuperstructureStates goal) {
    EdgeCommand edge = graph().getEdge(from, to);
    return (Boolean) call("isEdgeAllowed", new Class<?>[] {EdgeCommand.class, V3_PootSuperstructureStates.class}, edge, goal);
  }

  /** The superstructure's own bfs (private: step() uses it). */
  @SuppressWarnings("unchecked")
  Optional<V3_PootSuperstructureStates> bfs(V3_PootSuperstructureStates start, V3_PootSuperstructureStates goal) {
    return (Optional<V3_PootSuperstructureStates>) call("bfs", new Class<?>[] {V3_PootSuperstructureStates.class, V3_PootSuperstructureStates.class}, start, goal);
  }

  private Object call(String name, Class<?>[] types, Object... args) {
    try {
      Method m = V3_PootSuperstructure.class.getDeclaredMethod(name, types);
      m.setAccessible(true);
      return m.invoke(superstructure, args);
    } catch (InvocationTargetException e) {
      if (e.getCause() instanceof RuntimeException r) throw r;
      throw new RuntimeException(e.getCause());
    } catch (ReflectiveOperationException e) {
      throw new RuntimeException(e);
    }
  }

  @Override
  public void close() {
    CommandScheduler.getInstance().cancelAll();
    CommandScheduler.getInstance().unregisterSubsystem(superstructure);
    RobotState.setHasAlgae(false);
  }
}
