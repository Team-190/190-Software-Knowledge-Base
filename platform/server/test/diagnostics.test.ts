import { describe, expect, it } from 'vitest';
import { parseJavacOutput } from '../src/diagnostics.js';

const root = '/ws/alice/xrp';
const output = `> Task :compileJava FAILED
${root}/src/main/java/first/robot/XRPDrive.java:91: error: cannot find symbol
        MathUtil.clamp(
                ^
  symbol:   method clamp(double,double,double)
  location: class MathUtil
${root}/src/main/java/first/robot/Robot.java:12: error: ';' expected
    motor.setThrottle(1.0)
                          ^
2 errors

FAILURE: Build failed with an exception.
> Compilation failed; see the compiler output below.
  ${root}/src/main/java/first/robot/XRPDrive.java:91: error: cannot find symbol
          MathUtil.clamp(
                  ^
    symbol:   method clamp(double,double,double)
    location: class MathUtil
`;

describe('parseJavacOutput', () => {
  const diags = parseJavacOutput(output, root);

  it('finds each error once, even when Gradle repeats it indented', () => {
    expect(diags).toHaveLength(2);
  });

  it('maps files to workspace-relative paths with line and caret column', () => {
    expect(diags[0]).toMatchObject({
      file: 'src/main/java/first/robot/XRPDrive.java',
      line: 91,
      column: 17,
      severity: 'error',
    });
    expect(diags[0].message).toContain('cannot find symbol');
    expect(diags[0].message).toContain('symbol:   method clamp');
    expect(diags[1]).toMatchObject({ file: 'src/main/java/first/robot/Robot.java', line: 12, column: 27 });
  });

  it('ignores files outside the workspace', () => {
    expect(parseJavacOutput('/other/X.java:1: error: nope\n', root)).toEqual([]);
  });
});
