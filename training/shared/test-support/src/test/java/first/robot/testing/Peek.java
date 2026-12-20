package first.robot.testing;

import java.lang.reflect.Field;

/**
 * Reads a private field, so a test can look at a part of the robot that has no getter (for example
 * the robot container inside {@code Robot}). Only tests use this; robot code never should.
 */
public final class Peek {
  private Peek() {}

  /** The value of {@code object}'s field called {@code name} (declared on its class or a superclass). */
  @SuppressWarnings("unchecked")
  public static <T> T field(Object object, String name) {
    for (Class<?> c = object.getClass(); c != null; c = c.getSuperclass()) {
      try {
        Field f = c.getDeclaredField(name);
        f.setAccessible(true);
        return (T) f.get(object);
      } catch (NoSuchFieldException e) {
        // look in the superclass
      } catch (IllegalAccessException e) {
        throw new IllegalStateException(e);
      }
    }
    throw new IllegalArgumentException(object.getClass().getSimpleName() + " has no field " + name);
  }

  /** The value of the static field called {@code name} on {@code type}. */
  @SuppressWarnings("unchecked")
  public static <T> T staticField(Class<?> type, String name) {
    try {
      Field f = type.getDeclaredField(name);
      f.setAccessible(true);
      return (T) f.get(null);
    } catch (ReflectiveOperationException e) {
      throw new IllegalArgumentException(type.getSimpleName() + " has no static field " + name, e);
    }
  }

  /**
   * Sets {@code object}'s field called {@code name}, so a test can put a part of the robot in a
   * state before the lesson that makes it reachable is done.
   */
  public static void set(Object object, String name, Object value) {
    for (Class<?> c = object.getClass(); c != null; c = c.getSuperclass()) {
      try {
        Field f = c.getDeclaredField(name);
        f.setAccessible(true);
        f.set(object, value);
        return;
      } catch (NoSuchFieldException e) {
        // look in the superclass
      } catch (IllegalAccessException e) {
        throw new IllegalStateException(e);
      }
    }
    throw new IllegalArgumentException(object.getClass().getSimpleName() + " has no field " + name);
  }

  /**
   * Calls the static, no-argument method called {@code name} on {@code type}, even a private one: for
   * a lesson whose TODO is the body of a method that nothing calls yet.
   */
  @SuppressWarnings("unchecked")
  public static <T> T callStatic(Class<?> type, String name) {
    try {
      java.lang.reflect.Method m = type.getDeclaredMethod(name);
      m.setAccessible(true);
      return (T) m.invoke(null);
    } catch (java.lang.reflect.InvocationTargetException e) {
      if (e.getCause() instanceof RuntimeException r) throw r;
      if (e.getCause() instanceof Error err) throw err;
      throw new IllegalStateException(e.getCause());
    } catch (ReflectiveOperationException e) {
      throw new IllegalArgumentException(type.getSimpleName() + " has no method " + name + "()", e);
    }
  }

  /** Sets the static field called {@code name} on {@code type}. */
  public static void setStatic(Class<?> type, String name, Object value) {
    try {
      Field f = type.getDeclaredField(name);
      f.setAccessible(true);
      f.set(null, value);
    } catch (ReflectiveOperationException e) {
      throw new IllegalArgumentException(type.getSimpleName() + " has no static field " + name, e);
    }
  }
}
