package frc190.practice;

/** What the page starts: runs the snippet's main and reports an uncaught exception the way Java does. */
public final class Launcher {
  public interface Body {
    void run() throws Throwable;
  }

  private Launcher() {}

  public static void launch(Body main) {
    try {
      main.run();
    } catch (Throwable t) {
      String message = t.getMessage();
      if (message == null) {
        message = explain(t);
      }
      System.err.println("Exception in thread \"main\" " + t.getClass().getName().replace("frc190.practice.", "java.util.") + (message == null ? "" : ": " + message));
      System.out.println("\u0002threw");
    }
  }

  /** The browser's Java leaves these without the message a desktop JVM gives. */
  private static String explain(Throwable t) {
    if (t instanceof ArithmeticException) {
      return "/ by zero";
    }
    if (t instanceof ArrayIndexOutOfBoundsException) {
      return "that index isn't in the array";
    }
    if (t instanceof NullPointerException) {
      return "something used here is null";
    }
    return null;
  }
}
