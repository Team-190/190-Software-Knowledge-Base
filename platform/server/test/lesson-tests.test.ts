import { describe, expect, it } from 'vitest';
import { markPassed, parseJUnitXml } from '../src/lesson-tests.js';

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<testsuite name="first.robot.lessons.L01RobotModeTest" tests="3" skipped="1" failures="1" errors="0">
  <testcase name="The simulator&apos;s build runs in SIM" classname="first.robot.lessons.L01RobotModeTest" time="0.01"/>
  <testcase name="The real robot&apos;s build, on the robot, runs in REAL" classname="x" time="0.0">
    <failure message="org.opentest4j.AssertionFailedError: This build is for the real robot. ==&gt; expected: &lt;REAL&gt; but was: &lt;SIM&gt;" type="org.opentest4j.AssertionFailedError">stack</failure>
  </testcase>
  <testcase name="skipped one" classname="x" time="0.0"><skipped/></testcase>
</testsuite>`;

describe('parseJUnitXml', () => {
  it('reads each test, its result, and the assertion message without the expected/actual tail', () => {
    expect(parseJUnitXml(xml)).toEqual([
      { name: "The simulator's build runs in SIM", ok: true },
      { name: "The real robot's build, on the robot, runs in REAL", ok: false, message: 'This build is for the real robot.' },
    ]);
  });
});

describe('markPassed', () => {
  it('adds the lesson, keeps earlier ones, and survives a broken file', () => {
    const one = markPassed(undefined, '02-logging', '2026-12-19T10:00:00.000Z');
    const two = JSON.parse(markPassed(one, '01-robot-mode', '2026-12-19T11:00:00.000Z'));
    expect(Object.keys(two.passed)).toEqual(['01-robot-mode', '02-logging']);
    expect(JSON.parse(markPassed('{oops', 'x', 't')).passed).toEqual({ x: 't' });
  });
});
