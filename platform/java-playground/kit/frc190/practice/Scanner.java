package frc190.practice;

import java.io.InputStream;
import java.util.NoSuchElementException;

/**
 * The browser's Java has no java.util.Scanner, so a snippet that imports it gets this one
 * (src/components/playground/wrap.ts). It reads the text in the snippet's input box and, like a
 * terminal, shows what was "typed". nextInt() leaves the rest of the line behind, as the real one does.
 */
public final class Scanner implements AutoCloseable {
  /** Set before main runs. */
  public static String input = "";

  private static int at;

  public Scanner(InputStream in) {}

  public String next() {
    while (at < input.length() && input.charAt(at) <= ' ') {
      at++;
    }
    int start = at;
    while (at < input.length() && input.charAt(at) > ' ') {
      at++;
    }
    if (start == at) {
      throw new NoSuchElementException("the input box has nothing left to read");
    }
    String word = input.substring(start, at);
    System.out.println(word);
    return word;
  }

  public String nextLine() {
    if (at >= input.length()) {
      throw new NoSuchElementException("the input box has no line left to read");
    }
    int end = input.indexOf('\n', at);
    String line = input.substring(at, end < 0 ? input.length() : end);
    at = end < 0 ? input.length() : end + 1;
    if (!line.isEmpty()) {
      System.out.println(line);
    }
    return line;
  }

  public int nextInt() {
    String word = next();
    try {
      return Integer.parseInt(word);
    } catch (NumberFormatException e) {
      throw new InputMismatchException("\"" + word + "\" is not an int");
    }
  }

  public double nextDouble() {
    String word = next();
    try {
      return Double.parseDouble(word);
    } catch (NumberFormatException e) {
      throw new InputMismatchException("\"" + word + "\" is not a double");
    }
  }

  public boolean nextBoolean() {
    return Boolean.parseBoolean(next());
  }

  public boolean hasNextLine() {
    return at < input.length();
  }

  public boolean hasNext() {
    return !input.substring(Math.min(at, input.length())).isBlank();
  }

  @Override
  public void close() {}
}
