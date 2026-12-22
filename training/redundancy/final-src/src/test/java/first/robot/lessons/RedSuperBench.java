package first.robot.lessons;

import first.robot.RobotState;
import first.robot.subsystems.shared.elevator.Elevator;
import first.robot.subsystems.v2_Redundancy.superstructure.V2_RedundancySuperstructure;
import first.robot.subsystems.v2_Redundancy.superstructure.V2_RedundancySuperstructureEdges.EdgeCommand;
import first.robot.subsystems.v2_Redundancy.superstructure.V2_RedundancySuperstructureStates;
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
 * Redundancy's superstructure on pretend mechanisms. Each mechanism moves toward its goal at a
 * speed the test picks; the command scheduler runs the superstructure and its edges, as on the
 * robot.
 */
final class RedSuperBench implements AutoCloseable {
  final ElevatorBench.Motor elevatorMotor = new ElevatorBench.Motor();
  final Elevator elevator = new Elevator(elevatorMotor);
  final FunnelBench funnelBench = new FunnelBench();
  final RedBench parts = new RedBench();
  final V2_RedundancySuperstructure superstructure;
  final List<V2_RedundancySuperstructureStates> visited = new ArrayList<>();

  RedSuperBench() {
    superstructure = new V2_RedundancySuperstructure(elevator, funnelBench.funnel, parts.intake, parts.manipulator);
    speed(1000);
  }

  /** Mechanism speed: meters (elevator, slide) and 100 × that in degrees (arms) per loop. */
  RedSuperBench speed(double metersPerLoop) {
    elevatorMotor.metersPerLoop = metersPerLoop;
    parts.slide.metersPerLoop = metersPerLoop;
    parts.arm.degPerLoop = metersPerLoop * 100;
    funnelBench.clapDaddy.degPerLoop = metersPerLoop * 100;
    return this;
  }

  /** One robot loop: the scheduler runs the superstructure's periodic (and so the mechanisms'), then the edges. */
  void loop() {
    SimHooks.stepTiming(0.02);
    DriverStationSim.notifyNewData();
    CommandScheduler.getInstance().run();
    var now = superstructure.getCurrentState();
    if (visited.isEmpty() || visited.get(visited.size() - 1) != now) visited.add(now);
  }

  void loops(int n) {
    for (int i = 0; i < n; i++) loop();
  }

  /** The mechanisms' own loops only (no state machine). */
  void mechanisms() {
    SimHooks.stepTiming(0.02);
    elevator.periodic();
    funnelBench.funnel.periodic();
    parts.intake.periodic();
    parts.manipulator.periodic();
  }

  /** Puts every mechanism exactly at its goal. */
  void arrive() {
    if (elevatorMotor.goalMeters != null) elevatorMotor.meters = elevatorMotor.goalMeters;
    if (parts.slide.goalMeters != null) parts.slide.meters = parts.slide.goalMeters;
    if (parts.arm.positionGoal != null) parts.arm.position = parts.arm.positionGoal;
    if (funnelBench.clapDaddy.positionGoal != null) funnelBench.clapDaddy.position = funnelBench.clapDaddy.positionGoal;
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

  void goal(V2_RedundancySuperstructureStates goal) {
    Command c = superstructure.runGoal(goal);
    c.initialize();
    c.execute();
    c.end(false);
  }

  boolean until(V2_RedundancySuperstructureStates state, int max) {
    for (int i = 0; i < max; i++) {
      if (superstructure.getCurrentState() == state && superstructure.getNextState() == null) return true;
      loop();
    }
    return superstructure.getCurrentState() == state;
  }

  Graph<V2_RedundancySuperstructureStates, EdgeCommand> graph() {
    return Peek.field(superstructure, "graph");
  }

  boolean allowed(V2_RedundancySuperstructureStates from, V2_RedundancySuperstructureStates to, V2_RedundancySuperstructureStates goal) {
    EdgeCommand edge = graph().getEdge(from, to);
    if (edge == null) throw new IllegalArgumentException("(test) no edge " + from + " -> " + to);
    return (Boolean) call("isEdgeAllowed", new Class<?>[] {EdgeCommand.class, V2_RedundancySuperstructureStates.class}, edge, goal);
  }

  @SuppressWarnings("unchecked")
  Optional<V2_RedundancySuperstructureStates> bfs(V2_RedundancySuperstructureStates start, V2_RedundancySuperstructureStates goal) {
    return (Optional<V2_RedundancySuperstructureStates>) call("bfs", new Class<?>[] {V2_RedundancySuperstructureStates.class, V2_RedundancySuperstructureStates.class}, start, goal);
  }

  private Object call(String name, Class<?>[] types, Object... args) {
    try {
      Method m = V2_RedundancySuperstructure.class.getDeclaredMethod(name, types);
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
    RobotState.setIntakingAlgae(false);
    RobotState.setIntakingCoral(false);
  }
}
