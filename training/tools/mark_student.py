#!/usr/bin/env python3
"""Helper for authoring: wraps an exact span of a source file in a #student block.

  from mark_student import mark
  mark(path, first_line_text, last_line_text, lesson_id, hint, placeholder=None, occurrence=1)

first/last_line_text must each match a whole (stripped) line; the block covers them inclusive.
placeholder: lines used while the block is a TODO (keep them harmless: empty, return a neutral value).
"""
from pathlib import Path


def mark(path, first, last, lesson, hint, placeholder=None, occurrence=1, after=None):
    p = Path(path)
    lines = p.read_text().split('\n')
    base = 0
    if after is not None:
        base = next(i for i, l in enumerate(lines) if l.strip() == after.strip())
    starts = [i for i, l in enumerate(lines) if i > base and l.strip() == first.strip()]
    if len(starts) < occurrence:
        raise SystemExit(f'{path}: start line not found: {first!r}')
    s = starts[occurrence - 1]
    e = next((i for i in range(s, len(lines)) if lines[i].strip() == last.strip()), None)
    if e is None:
        raise SystemExit(f'{path}: end line not found after start: {last!r}')
    if any('#student' in l for l in lines[s:e + 1]):
        raise SystemExit(f'{path}: span already contains a #student block')
    indent = lines[s][: len(lines[s]) - len(lines[s].lstrip())]
    block = [f'{indent}// #student {lesson} {hint}', *lines[s:e + 1]]
    if placeholder is not None:
        block.append(f'{indent}// #else')
        block += [f'{indent}// {pl}' if pl else f'{indent}//' for pl in placeholder]
    block.append(f'{indent}// #endstudent')
    lines[s:e + 1] = block
    p.write_text('\n'.join(lines))


def mark_body(path, signature, lesson, hint, placeholder=None):
    """Wraps the whole body of the method whose declaration line contains `signature`."""
    p = Path(path)
    lines = p.read_text().split('\n')
    h = next((i for i, l in enumerate(lines) if signature in l), None)
    if h is None:
        raise SystemExit(f'{path}: method not found: {signature!r}')
    b = next(i for i in range(h, len(lines)) if lines[i].rstrip().endswith('{'))
    depth = 0
    for e in range(b, len(lines)):
        depth += lines[e].count('{') - lines[e].count('}')
        if depth == 0:
            break
    body = lines[b + 1:e]
    if any('#student' in l for l in body):
        raise SystemExit(f'{path}: {signature} already has a #student block')
    first = next(l for l in body if l.strip())
    indent = first[: len(first) - len(first.lstrip())]
    block = [f'{indent}// #student {lesson} {hint}', *body]
    if placeholder is not None:
        block.append(f'{indent}// #else')
        block += [f'{indent}// {pl}' for pl in placeholder]
    block.append(f'{indent}// #endstudent')
    lines[b + 1:e] = block
    p.write_text('\n'.join(lines))


def mark_braced(path, first, lesson, hint, placeholder=None, after=None, occurrence=1):
    """Wraps the statement starting at the line `first` (e.g. "switch (x) {") through its matching
    closing brace (plus a trailing `;` line if the statement ends with one)."""
    p = Path(path)
    lines = p.read_text().split('\n')
    base = -1
    if after is not None:
        base = next(i for i, l in enumerate(lines) if l.strip() == after.strip())
    starts = [i for i, l in enumerate(lines) if i > base and l.strip() == first.strip()]
    if len(starts) < occurrence:
        raise SystemExit(f'{path}: start line not found: {first!r}')
    s = starts[occurrence - 1]
    depth, opened = 0, False
    for e in range(s, len(lines)):
        depth += lines[e].count('{') - lines[e].count('}')
        opened = opened or '{' in lines[e]
        if opened and depth == 0:
            break
    if any('#student' in l for l in lines[s:e + 1]):
        raise SystemExit(f'{path}: span already contains a #student block')
    indent = lines[s][: len(lines[s]) - len(lines[s].lstrip())]
    block = [f'{indent}// #student {lesson} {hint}', *lines[s:e + 1]]
    if placeholder is not None:
        block.append(f'{indent}// #else')
        block += [f'{indent}// {pl}' if pl else f'{indent}//' for pl in placeholder]
    block.append(f'{indent}// #endstudent')
    lines[s:e + 1] = block
    p.write_text('\n'.join(lines))


def unmark(path, ids=None):
    """Removes #student blocks (all, or only those whose id is in `ids`), keeping the real code."""
    import re
    p = Path(path)
    out, skip, active = [], False, False
    for l in p.read_text().split('\n'):
        m = re.match(r'\s*// #student (\S+)', l)
        if m:
            active = ids is None or m.group(1) in ids
            if not active:
                out.append(l)
            continue
        if re.match(r'\s*// #else\s*$', l) and active:
            skip = True
            continue
        if re.match(r'\s*// #endstudent\s*$', l):
            if not active:
                out.append(l)
            skip, active = False, False
            continue
        if not skip:
            out.append(l)
    p.write_text('\n'.join(out))


def mark_stmts(path, needles, lesson, hint, placeholder=None):
    """Wraps whole statements. Each needle must appear on exactly one line; the statement around it
    (back to the line after the previous `;`/`{`/`}`/comment, forward to the line ending in `;`)
    becomes its own block. Statements that are next to each other are merged into one block."""
    p = Path(path)
    lines = p.read_text().split('\n')
    spans = []
    for n in needles:
        hits = [i for i, l in enumerate(lines) if n in l]
        if len(hits) != 1:
            raise SystemExit(f'{path}: needle {n!r} found {len(hits)} times')
        i = hits[0]
        s = i
        while s > 0:
            prev = lines[s - 1].strip()
            if not prev or prev.endswith((';', '{', '}')) or prev.startswith('//'):
                break
            s -= 1
        e = i
        while not lines[e].rstrip().endswith(';'):
            e += 1
        spans.append((s, e))
    spans = sorted(set(spans))
    merged = []
    for s, e in spans:
        if merged and all(not lines[k].strip() for k in range(merged[-1][1] + 1, s)):
            merged[-1] = (merged[-1][0], e)
        else:
            merged.append((s, e))
    for s, e in reversed(merged):
        if any('#student' in l for l in lines[s:e + 1]):
            raise SystemExit(f'{path}: span already contains a #student block')
        indent = lines[s][: len(lines[s]) - len(lines[s].lstrip())]
        block = [f'{indent}// #student {lesson} {hint}', *lines[s:e + 1]]
        if placeholder is not None:
            block.append(f'{indent}// #else')
            block += [f'{indent}// {pl}' for pl in placeholder]
        block.append(f'{indent}// #endstudent')
        lines[s:e + 1] = block
    p.write_text('\n'.join(lines))


def mark_parens(path, first, lesson, hint, placeholder=None, next_line=None, occurrence=1):
    """Wraps the statement starting at line `first` (optionally only where the following line is
    `next_line`) through the line where its parentheses balance and it ends with `;`."""
    p = Path(path)
    lines = p.read_text().split('\n')
    starts = [i for i, l in enumerate(lines) if l.strip() == first.strip()
              and (next_line is None or (i + 1 < len(lines) and lines[i + 1].strip() == next_line.strip()))]
    if len(starts) < occurrence:
        raise SystemExit(f'{path}: start line not found: {first!r}')
    s = starts[occurrence - 1]
    depth = 0
    for e in range(s, len(lines)):
        code = lines[e].split('//')[0]
        depth += code.count('(') - code.count(')')
        if depth == 0 and code.rstrip().endswith(';'):
            break
    if any('#student' in l for l in lines[s:e + 1]):
        raise SystemExit(f'{path}: span already contains a #student block')
    indent = lines[s][: len(lines[s]) - len(lines[s].lstrip())]
    block = [f'{indent}// #student {lesson} {hint}', *lines[s:e + 1]]
    if placeholder is not None:
        block.append(f'{indent}// #else')
        block += [f'{indent}// {pl}' for pl in placeholder]
    block.append(f'{indent}// #endstudent')
    lines[s:e + 1] = block
    p.write_text('\n'.join(lines))
