package first.robot.testing;

import java.io.IOException;
import java.io.InputStream;
import java.lang.classfile.ClassFile;
import java.lang.classfile.ClassHierarchyResolver;
import java.lang.classfile.ClassTransform;
import java.lang.classfile.CodeTransform;
import java.lang.classfile.instruction.FieldInstruction;
import java.lang.classfile.instruction.InvokeInstruction;
import java.lang.constant.ClassDesc;
import java.lang.constant.MethodTypeDesc;
import java.lang.reflect.Constructor;
import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Method;

/**
 * Runs the robot's own code as if this build were for another robot, or running on real hardware,
 * without changing a line of it. Tests use it to check what a lesson's code <i>does</i> in every case,
 * however the student chose to write it.
 *
 * <p>It loads a fresh copy of the robot's classes ({@code first.robot.*}, not the tests) in which:
 *
 * <ul>
 *   <li>{@code ROBOT} is the robot type you name ({@code RobotConfig.ROBOT}, or {@code Constants.ROBOT} on
 *       robots that keep it there);
 *   <li>{@code RobotBase.isReal()} and {@code RobotBase.isSimulation()} give the answer you choose;
 *   <li>optionally, {@code Logger.start()} does nothing ({@link #skipLoggerStart()}).
 * </ul>
 *
 * Libraries (WPILib, AdvantageKit, GompeiLib, ...) are shared with the rest of the tests, so whatever
 * the copied code does to them is real: use {@link RealRobot} for anything that builds the whole robot.
 */
public final class Pretend {
  private String robot;
  private Boolean real;
  private boolean skipLoggerStart;

  private Pretend() {}

  /** Pretend this build is for the robot type called {@code robotType} (a {@code RobotConfig.RobotType} value). */
  public static Pretend robot(String robotType) {
    Pretend p = new Pretend();
    p.robot = robotType;
    return p;
  }

  /** Pretend the code is (true) or isn't (false) running on real robot hardware. */
  public Pretend onRealHardware(boolean real) {
    this.real = real;
    return this;
  }

  /** Make {@code Logger.start()} do nothing, so nothing gets logged (or written to a USB stick). */
  public Pretend skipLoggerStart() {
    skipLoggerStart = true;
    return this;
  }

  /** Calls the robot's static, no-argument method {@code className.method()} and returns what it returns. */
  public Object call(String className, String method) {
    try {
      Method m = loader().loadClass(className).getDeclaredMethod(method);
      m.setAccessible(true);
      return m.invoke(null);
    } catch (InvocationTargetException e) {
      throw rethrow(e.getCause());
    } catch (ReflectiveOperationException e) {
      throw new IllegalStateException(e);
    }
  }

  /** Builds the robot's {@code className} with its no-argument constructor. */
  public Object construct(String className) {
    try {
      Constructor<?> c = loader().loadClass(className).getDeclaredConstructor();
      c.setAccessible(true);
      return c.newInstance();
    } catch (InvocationTargetException e) {
      throw rethrow(e.getCause());
    } catch (ReflectiveOperationException e) {
      throw new IllegalStateException(e);
    }
  }

  private static RuntimeException rethrow(Throwable t) {
    if (t instanceof RuntimeException r) throw r;
    if (t instanceof Error e) throw e;
    return new IllegalStateException(t);
  }

  /** Called instead of {@code Logger.start()} after {@link #skipLoggerStart()}. */
  public static void skip() {}

  /** A new class loader with this pretend's copy of the robot's classes. */
  public ClassLoader loader() {
    return new Loader(Pretend.class.getClassLoader());
  }

  private static final ClassDesc ROBOT_BASE = ClassDesc.of("org.wpilib.framework.RobotBase");
  private static final ClassDesc LOGGER = ClassDesc.of("org.littletonrobotics.junction.Logger");
  private static final ClassDesc ROBOT_CONFIG = ClassDesc.of("first.robot.RobotConfig");
  private static final ClassDesc CONSTANTS = ClassDesc.of("first.robot.Constants");
  private static final ClassDesc PRETEND = ClassDesc.of(Pretend.class.getName());

  /** Only the robot's own classes are copied; the tests and this harness stay shared. */
  private static boolean isRobotClass(String name) {
    return name.startsWith("first.robot.") && !name.startsWith("first.robot.testing.") && !name.startsWith("first.robot.lessons.");
  }

  private final class Loader extends ClassLoader {
    Loader(ClassLoader parent) {
      super(parent);
    }

    @Override
    protected Class<?> loadClass(String name, boolean resolve) throws ClassNotFoundException {
      if (!isRobotClass(name)) return super.loadClass(name, resolve);
      synchronized (getClassLoadingLock(name)) {
        Class<?> c = findLoadedClass(name);
        if (c == null) {
          byte[] bytes;
          try (InputStream in = getParent().getResourceAsStream(name.replace('.', '/') + ".class")) {
            if (in == null) throw new ClassNotFoundException(name);
            bytes = transform(in.readAllBytes());
          } catch (IOException e) {
            throw new ClassNotFoundException(name, e);
          }
          c = defineClass(name, bytes, 0, bytes.length);
        }
        if (resolve) resolveClass(c);
        return c;
      }
    }
  }

  private byte[] transform(byte[] bytes) {
    // Stack maps are rebuilt, which needs the class hierarchy: read it from the test's classpath.
    ClassFile cf =
        ClassFile.of(
            ClassFile.ClassHierarchyResolverOption.of(
                ClassHierarchyResolver.ofResourceParsing(Pretend.class.getClassLoader()).orElse(ClassHierarchyResolver.defaultResolver())));
    var model = cf.parse(bytes);
    ClassDesc self = model.thisClass().asSymbol();
    boolean isConfig = self.equals(ROBOT_CONFIG) || self.equals(CONSTANTS);
    CodeTransform code =
        (b, e) -> {
          if (e instanceof InvokeInstruction i && i.owner().asSymbol().equals(ROBOT_BASE) && real != null && i.typeSymbol().descriptorString().equals("()Z")) {
            String n = i.name().stringValue();
            if (n.equals("isReal") || n.equals("isSimulation")) {
              boolean answer = n.equals("isReal") ? real : !real;
              if (answer) b.iconst_1();
              else b.iconst_0();
              return;
            }
          }
          if (e instanceof InvokeInstruction i
              && i.owner().asSymbol().equals(LOGGER)
              && i.name().stringValue().equals("start")
              && i.typeSymbol().descriptorString().equals("()V")
              && skipLoggerStart) {
            b.invokestatic(PRETEND, "skip", MethodTypeDesc.ofDescriptor("()V"));
            return;
          }
          if (isConfig
              && robot != null
              && e instanceof FieldInstruction f
              && f.opcode() == java.lang.classfile.Opcode.PUTSTATIC
              && f.owner().asSymbol().equals(self)
              && f.name().stringValue().equals("ROBOT")) {
            // Replace whatever the class set ROBOT to with the robot type asked for.
            b.pop();
            b.getstatic(f.typeSymbol(), robot, f.typeSymbol());
          }
          b.with(e);
        };
    return cf.transformClass(model, ClassTransform.transformingMethodBodies(code));
  }
}
