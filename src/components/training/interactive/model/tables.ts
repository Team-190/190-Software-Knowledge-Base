/** WPILib's MathUtil.applyDeadband for a stick: nothing near the middle, then a straight line up to 1. */
export function deadband(value: number, size: number): number {
  if (Math.abs(value) <= size) return 0;
  return (value - Math.sign(value) * size) / (1 - size);
}

/** Like WPILib's InterpolatingTreeMap: in between two points, and the nearest one past either end. */
export function lookup(table: [number, number][], key: number): number {
  const rows = [...table].sort((a, b) => a[0] - b[0]);
  if (!rows.length) return NaN;
  const above = rows.findIndex((r) => r[0] >= key);
  if (above === -1) return rows.at(-1)![1];
  if (above === 0 || rows[above][0] === key) return rows[above][1];
  const [a, b] = [rows[above - 1], rows[above]];
  return a[1] + ((b[1] - a[1]) * (key - a[0])) / (b[0] - a[0]);
}
