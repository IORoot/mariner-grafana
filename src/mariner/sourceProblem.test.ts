import { findSourceProblem, describeProblem } from './sourceProblem';

describe('findSourceProblem', () => {
  it('finds nothing wrong with a diagram Mariner can parse', async () => {
    expect(await findSourceProblem('%%{ renderer: minimal }%%\nserver web')).toBeUndefined();
  });

  it('says what and where a mistake is', async () => {
    expect(await findSourceProblem('server web\nweb --> nope')).toEqual({
      message: 'Unknown link target "nope"',
      line: 2,
      column: 9,
    });
  });

  it('finds a renderer in the header that Mariner does not have, although that parses', async () => {
    const problem = await findSourceProblem('%%{ renderer: nope }%%\nserver web');

    expect(problem).toEqual({ message: 'Unknown renderer "nope"' });
  });

  it('does not mind the renderer in the header when another one is used', async () => {
    expect(await findSourceProblem('%%{ renderer: nope }%%\nserver web', 'minimal')).toBeUndefined();
  });
});

describe('describeProblem', () => {
  it('starts with the location if there is one', () => {
    expect(describeProblem({ message: 'Unterminated label', line: 3, column: 12 })).toBe(
      'Line 3, column 12: Unterminated label'
    );
    expect(describeProblem({ message: 'Unknown renderer "nope"' })).toBe('Unknown renderer "nope"');
  });
});
