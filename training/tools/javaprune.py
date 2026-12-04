"""Small brace-aware helpers for pruning Java source (used by port_2k25.py)."""
import re

def scan(text, i, stop):
    """Advance from i over code, skipping strings/chars/comments, until stop(text, j, depth) is true at
    depth 0 relative to i. Returns j. Depth counts (), [] and {}."""
    depth, j, n = 0, i, len(text)
    while j < n:
        c = text[j]
        if text.startswith('//', j): j = text.find('\n', j); j = n if j < 0 else j; continue
        if text.startswith('/*', j): j = text.index('*/', j) + 2; continue
        if text.startswith('"""', j): j = text.index('"""', j + 3) + 3; continue
        if c in '"\'':
            k = j + 1
            while text[k] != c: k += 2 if text[k] == '\\' else 1
            j = k + 1; continue
        if depth == 0 and stop(text, j): return j
        if c in '({[': depth += 1
        elif c in ')}]':
            if depth == 0: return j  # end of enclosing block
            depth -= 1
        j += 1
    return n

def match_close(text, open_idx):
    """Index of the bracket closing the one at open_idx."""
    return scan(text, open_idx + 1, lambda t, j: False)

def members(text, body_start, body_end):
    """Split a class body (between its braces) into member spans [(start, end)], each including its
    leading comments/annotations. A member ends at ';' or at the '}' closing its block."""
    out, i = [], body_start
    while True:
        # skip whitespace only; comments belong to the next member
        k = i
        while k < body_end and text[k] in ' \t\r\n': k += 1
        if k >= body_end: break
        j = scan(text, k, lambda t, j: t[j] in ';{')
        if j >= body_end: break
        if text[j] == '{':
            close = match_close(text, j)
            end = close + 1
            # `= new Foo() { ... };` / array initialisers: continue to the ';'
            m = re.match(r'\s*;', text[end:])
            if re.search(r'=\s*(new\b[^;{]*)?$', text[k:j]) or (m and '=' in text[k:j]):
                end = scan(text, end, lambda t, j: t[j] == ';') + 1
        else:
            end = j + 1
        out.append((i, end))
        i = end
    return out

def prune_members(text, bad):
    """Remove members of every class whose text matches regex `bad` (applied recursively: a nested
    class that survives is pruned inside too)."""
    def prune_body(s, e):
        nonlocal text
        for ms, me in reversed(members(text, s, e)):
            seg = text[ms:me]
            m = re.search(r'\b(class|interface|enum|record)\s+(\w+)[^;{]*\{', seg)
            if m and not re.search(r'\b(new|=)\b', seg[:m.start()]):
                # nested type: drop it only if it is another robot's, otherwise prune inside it
                if re.search(bad, m.group(2)) or re.search(bad, m.group(0)):
                    text = text[:ms] + text[me:]
                else:
                    ob = ms + m.end() - 1
                    prune_body(ob + 1, match_close(text, ob))
            elif re.search(bad, strip_comments(seg)):
                text = text[:ms] + text[me:]
    m = re.search(r'\b(class|interface|enum|record)\s+\w+[^{]*\{', text)
    if m:
        ob = m.end() - 1
        prune_body(ob + 1, match_close(text, ob))
    return text

LABEL = re.compile(r'(case\s+([^:]*?)\s*(:|->)|default\s*(:|->))')

def strip_comments(text):
    out, i = [], 0
    while i < len(text):
        if text.startswith('//', i): i = text.find('\n', i); i = len(text) if i < 0 else i; continue
        if text.startswith('/*', i): i = text.index('*/', i) + 2; continue
        if text[i] == '"':
            k = i + 1
            while text[k] != '"': k += 2 if text[k] == '\\' else 1
            out.append(text[i:k + 1]); i = k + 1; continue
        out.append(text[i]); i += 1
    return ''.join(out)

def prune_switch_cases(text, bad_label, own_label=None, bad_body=None):
    """In every switch, drop case labels for which bad_label(name) is true; a case group left with no
    labels loses its body too. A `default` that shares its body with another robot (body matches
    regex bad_body) moves to the group labelled with own_label instead."""
    pos = 0
    while (m := re.compile(r'\bswitch\s*\(').search(text, pos)):
        po = m.end() - 1
        pc = match_close(text, po)
        ob = text.index('{', pc)
        cb = match_close(text, ob)
        # find labels at depth 0 of the switch body
        labels, i = [], ob + 1
        while True:
            j = scan(text, i, lambda t, j: LABEL.match(t, j) is not None and (j == 0 or not (t[j-1].isalnum() or t[j-1] == '_')))
            if j >= cb: break
            lm = LABEL.match(text, j)
            labels.append((j, lm.end(), lm))
            i = lm.end()
        # group: consecutive colon labels + body, or one arrow label + body
        groups, g = [], None
        for idx, (s, e, lm) in enumerate(labels):
            arrow = (lm.group(3) or lm.group(4)) == '->'
            nxt = labels[idx + 1][0] if idx + 1 < len(labels) else cb
            body_empty = text[e:nxt].strip() == ''
            if g is None: g = {'labels': [], 'start': s}
            g['labels'].append((s, e, lm))
            if arrow or not body_empty:
                g['end'] = nxt; groups.append(g); g = None
        if g: g['end'] = cb; groups.append(g)
        edits, move_default = [], False
        def names_of(g):
            return [n.strip() for s, e, lm in g['labels'] for n in (lm.group(2) or 'default').split(',')]
        for g in groups:
            names_all = names_of(g)
            keep = [n for n in names_all if not bad_label(n)]
            body = text[g['labels'][-1][1]:g['end']]
            if keep == ['default'] and len(names_all) > 1 and bad_body and re.search(bad_body, strip_comments(body)):
                keep, move_default = [], True
            if not keep:
                # remove the whole group, back to the start of its first label's line
                ls = text.rfind('\n', 0, g['start'])
                edits.append((ls, text.rfind('\n', 0, g['end']) if text[g['end']:].lstrip().startswith(('case', 'default', '}')) else g['end'], ''))
            elif len(keep) != len(names_all):
                for s, e, lm in g['labels']:
                    names = [n.strip() for n in (lm.group(2) or 'default').split(',')]
                    kept = [n for n in names if not bad_label(n)]
                    if kept == names: continue
                    if not kept:
                        ls = text.rfind('\n', 0, s); edits.append((ls, e, ''))
                    else:
                        edits.append((s, e, f'case {", ".join(kept)} {lm.group(3)}'))
        if move_default and own_label:
            own = next((g for g in groups if any(own_label(n) for n in names_of(g))), None)
            if own:
                s, e, lm = own['labels'][-1]
                if (lm.group(3) or lm.group(4)) == '->':
                    # `case A, B ->` can't also say default; this robot is the only one left anyway
                    fs = own['labels'][0][0]
                    edits = [x for x in edits if not (fs <= x[0] < e)] + [(fs, e, 'default ->')]
                else:
                    indent = text[text.rfind('\n', 0, s) + 1:s]
                    edits.append((e, e, f'\n{indent}default:'))
        for s, e, rep in sorted(edits, reverse=True):
            text = text[:s] + rep + text[e:]
        pos = m.end()
    return text
