import useBaseUrl from '@docusaurus/useBaseUrl';

# Input/Output

Input/Output (IO for short) refers to how a program communicates with the outside
world; specifically, how it receives (input) and sends (output) information. So far,
we've mostly talked about how data is stored and manipulated, but a program isn't very
useful if it can't interact with a user.

## Output

Output is the easier of the two, and you've likely already seen it used throughout
this guide. Java provides the built-in `System.out` object to print information to
the console.

| Method              | Description                                  |
|---------------------|-----------------------------------------------|
| `System.out.print()`   | Prints text with no line break afterward   |
| `System.out.println()` | Prints text followed by a line break       |

```java run
System.out.print("Motor Voltage: ");
System.out.println(6.5);
```

**Try it:** change `print` to `println` and see where the number goes.

<details>
<summary>What it prints</summary>

```text
Motor Voltage: 6.5
```

</details>

Multiple values can be combined into a single output statement using the `+` operator,
which concatenates (joins together) values into a `String`.

```java run
int numMotors = 4;
System.out.println("Number of motors: " + numMotors);
```

<details>
<summary>What it prints</summary>

```text
Number of motors: 4
```

</details>

<img
src={useBaseUrl("img/images/javafundamentals/paper-jam.gif")}
alt="paper-jam"
/>

## Input

To receive input from a user, Java provides the `Scanner` class, which reads data
typed into the console. Unlike `System.out`, `Scanner` isn't automatically available;
it must be imported and instantiated (created) first.

<img
src={useBaseUrl("img/images/javafundamentals/barcode-scanner.gif")}
alt="barcode-scanner"
/>

### Importing Scanner

Since `Scanner` isn't part of the basic Java language, it must be imported at the top
of the file, above the class declaration.

```java
import java.util.Scanner;
```

For more information about imports and packages, see the Object-Oriented Programming
section.

### Creating a Scanner

Once imported, a `Scanner` object can be created to read from `System.in`, which
represents input typed into the console.

```java
Scanner scanner = new Scanner(System.in);
```

For more information about objects and the `new` keyword, see the Object-Oriented
Programming section.

<img
src={useBaseUrl("img/images/javafundamentals/scanner-uncanny.jpeg")}
alt="scanner-uncanny"
/>

### Reading Input

Once a `Scanner` object exists, it can be used to read different types of input,
depending on the method called.

| Method            | Description                        |
|-------------------|--------------------------------------|
| `nextInt()`       | Reads the next `int`                 |
| `nextDouble()`    | Reads the next `double`              |
| `nextBoolean()`   | Reads the next `boolean`             |
| `next()`          | Reads the next word (`String`)       |
| `nextLine()`      | Reads an entire line (`String`)      |

```java run input="4"
// #setup
import java.util.Scanner;
// #endsetup
Scanner scanner = new Scanner(System.in);

System.out.print("Enter the number of motors: ");
int numMotors = scanner.nextInt();

System.out.println("You have " + numMotors + " motors.");
```

**Try it:** type a word instead of a number and run it again.

### Mixing nextLine() with Other next Methods

One common pitfall when using `Scanner` is mixing `nextLine()` with the other `next`
methods. Methods like `nextInt()` only consume the number itself, leaving the leftover
newline character in the input behind. If `nextLine()` is called immediately after,
it reads that leftover newline instead of waiting for new input, which can seem like
it was skipped entirely.

```java run input="16\nGompei"
// #setup
import java.util.Scanner;
// #endsetup
Scanner scanner = new Scanner(System.in);

System.out.print("Enter your age: ");
int age = scanner.nextInt();

System.out.print("Enter your name: ");
String name = scanner.nextLine(); // This gets skipped!

System.out.println(name + " is " + age);
```

A common fix is to add an extra `scanner.nextLine();` call after `nextInt()` to
consume the leftover newline before reading the next line of input. Try it in the snippet above.
