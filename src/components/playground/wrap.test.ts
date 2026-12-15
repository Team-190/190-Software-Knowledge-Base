import assert from 'node:assert/strict';
import { test } from 'node:test';
import { blank, splitSetup, tidy, wrap } from './wrap.ts';

const main = (code: string, setup?: string) => wrap(code, setup).files['Snippet.java'];
const lineOf = (code: string, text: string, setup?: string) => {
  const p = wrap(code, setup);
  return p.place(p.files['Snippet.java'].split('\n').findIndex((l) => l.includes(text)) + 1);
};
const body = (s: string) => s.slice(s.indexOf('void runSnippet'));

test('statements go in a main method and keep their line and column', () => {
  const code = 'int a = 1;\n\n  System.out.println(a);';
  assert.match(body(main(code)), /\nint a = 1;\n {2}System\.out\.println\(a\);\n}/);
  assert.deepEqual(lineOf(code, 'println'), { part: 'code', line: 3 });
});

test('two pieces on one line keep their columns', () => {
  const out = main('int a = 1; int b = 2;').split('\n');
  assert.ok(out.some((l) => l.indexOf('int b') === 11));
});

test('classes and methods sit beside main, in any order', () => {
  const code = 'class Flywheel { double v; }\npublic static int twice(int x) { return x * 2; }\nFlywheel f = new Flywheel();\nSystem.out.println(twice(2));';
  const out = main(code);
  assert.match(out.slice(0, out.indexOf('runSnippet')), /static\nclass Flywheel/);
  assert.match(out.slice(0, out.indexOf('runSnippet')), /static\n\s+int twice/);
  assert.doesNotMatch(body(out), /int twice/);
});

test('control flow, lambdas and array initializers are statements', () => {
  for (const code of [
    'if (x) {\n} else if (y) {\n} else {\n}',
    'try { a(); } catch (RuntimeException e) { b(); } finally { c(); }',
    'do { i++; } while (i < 3);',
    'int[][] grid = {\n {1},\n {2}\n};',
    'Runnable r = () -> { go(); };\nr.run();',
    'switch (s) { case 1 -> go(); default -> {} }',
    'outer:\nfor (int i = 0; i < 3; i++) { break outer; }',
    'for (int a : list) { go(a); }',
    'new Thread(() -> {}) { }.start();',
    'final double X = 1;',
  ])
    assert.equal(body(main(code)).replace(/\s/g, '').includes(code.replace(/\s/g, '')), true, code);
});

test('enums, records, generics and annotations are types', () => {
  for (const code of ['enum S { A, B }', 'record P(double x) {}', 'public class Pair<T> { T a; }', '@FunctionalInterface\npublic interface Calc { double go(double x); }', 'abstract class A { abstract void b(); }', 'sealed interface X permits Y {}'])
    assert.doesNotMatch(body(main(code)), /enum|record|class|interface/, code);
  assert.match(main('public class Pair<T> { T a; }'), /static\n +class Pair<T>/);
  assert.doesNotMatch(body(main('public static <T> T last(ArrayList<T> list) {\n  return list.get(0);\n}')), /last/);
});

test('a whole program runs its own main', () => {
  assert.match(main('public class Main {\n  public static void main(String[] args) {\n  }\n}'), /runSnippet\(\) throws Throwable { Main\.main\(new String\[0\]\); }/);
});

test('imports go to the top, a package line is left out, and Scanner is ours', () => {
  const p = wrap('package first.robot;\nimport java.util.Scanner;\nint n = new Scanner(System.in).nextInt();', '', '5\n');
  const out = p.files['Snippet.java'];
  assert.ok(out.startsWith('import frc190.practice.Scanner;'.padStart(0)) || /^\s*import frc190\.practice\.Scanner;/.test(out));
  assert.doesNotMatch(out, /package/);
  assert.equal(p.reads, true);
  assert.match(p.files['Launch.java'], /input = "5\\n"/);
});

test('only code that needs the robot library loads it', () => {
  assert.deepEqual(wrap('int a = 1; // org.wpilib').jars, ['basics.jar']);
  assert.deepEqual(wrap('import org.wpilib.command2.Commands;').jars, ['basics.jar', 'robot.jar']);
});

test('setup is taken out of a fence, and errors there are placed there', () => {
  const s = splitSetup('// #setup\nint velocity = 7;\n// #endsetup\n\nif (velocity > 5) {}\n');
  assert.deepEqual(s, { setup: 'int velocity = 7;', code: 'if (velocity > 5) {}' });
  assert.deepEqual(lineOf(s.code, 'velocity = 7', s.setup), { part: 'setup', line: 1 });
  assert.deepEqual(lineOf(s.code, 'if (', s.setup), { part: 'code', line: 1 });
});

test('unmatched braces are pointed at where they are', () => {
  assert.deepEqual(wrap('int a = 1;\nif (a > 0) {\n  a++;').problems, [{ place: { part: 'code', line: 2 }, message: 'This { is never closed.' }]);
  assert.deepEqual(wrap('int a = 1;\n}\n').problems.map((p) => p.place.line), [2]);
  assert.deepEqual(wrap('String s = "{ not a brace"; // }').problems, []);
});

test('a literal division by zero is left for run time', () => {
  assert.match(main('int a = 10 / 0;'), /static int zero\$ = 0;[\s\S]*int a = 10 \/ Snippet\.zero\$;/);
  for (const code of ['int a = 10 / 05;', 'double a = 10 / 0.5;', 'String s = "10 / 0";', 'int a = 1; // 10 / 0']) assert.doesNotMatch(main(code), /zero\$/, code);
});

test('strings, characters, text blocks and comments are blanked to the same length', () => {
  const src = 'a("x\\"{"); \'{\'; /* { */ """\n {\n"""; // {';
  assert.equal(blank(src).length, src.length);
  assert.doesNotMatch(blank(src), /{/);
});

test("compiler messages don't mention the wrapper", () => {
  assert.equal(tidy('cannot find symbol\n  symbol:   variable foo\n  location: class Snippet'), 'cannot find symbol\n  symbol:   variable foo');
  assert.equal(tidy('constructor Flywheel in class Snippet.Flywheel'), 'constructor Flywheel in class Flywheel');
});
