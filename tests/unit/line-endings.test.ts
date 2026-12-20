import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = fileURLToPath(new URL('../../', import.meta.url));

// One line per tracked file: "i/<index eol> w/<worktree eol> attr/<attributes> <tab><path>".
const files = execFileSync('git', ['ls-files', '--eol'], { cwd: root, encoding: 'utf8' })
  .trim()
  .split('\n')
  .map(line => {
    const [info, path] = line.split('\t');
    const [index, worktree, ...attr] = info.trim().split(/\s+/);
    return { path, index, worktree, attr: attr.join(' ') };
  });

describe('line endings', () => {
  it('reads the whole tracked tree', () => {
    expect(files.length).toBeGreaterThan(100);
    expect(files.map(file => file.path)).toContain('.gitattributes');
  });

  it('gives every tracked file the LF checkout rule, whatever core.autocrlf says', () => {
    expect(files.filter(file => file.attr !== 'attr/text=auto eol=lf').map(file => file.path)).toEqual([]);
  });

  it('has no CRLF in the index or in this checkout', () => {
    const crlf = files.filter(file => /crlf|mixed/.test(file.index) || /crlf|mixed/.test(file.worktree));
    expect(crlf.map(file => `${file.path} ${file.index} ${file.worktree}`)).toEqual([]);
  });
});
