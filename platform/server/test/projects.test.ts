import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadCourses } from '../src/courses.js';
import { loadProjects, loadTeamRepos, teamBranch } from '../src/projects.js';

const TRAINING = path.resolve(import.meta.dirname, '../../../training');

describe('projects', () => {
  it('lists courses and team repos with their runtimes', () => {
    const team = loadTeamRepos(TRAINING);
    const projects = loadProjects(TRAINING, loadCourses(TRAINING), team);
    expect(projects.get('xrp')).toMatchObject({ kind: 'course', simTask: 'run', policy: 'course' });
    expect(projects.get('horse')?.mainClass).toBe('first.robot.Main');
    const t = projects.get('team-2k26-robot-code');
    expect(t).toMatchObject({ kind: 'team', simTask: 'simulateJava', java: 17, policy: 'team', mainClass: 'frc.robot.Main' });
    // Course ids and team ids never collide.
    for (const id of team.repos.keys()) expect(loadCourses(TRAINING).has(id)).toBe(false);
  });

  it('gives each student their own branch', () => {
    expect(teamBranch(loadTeamRepos(TRAINING), 'Alice')).toBe('students/alice');
  });
});
