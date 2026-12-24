import React, { useState, type ReactNode } from 'react';
import { css, cx } from '@emotion/css';
import { type GrafanaTheme2 } from '@grafana/data';
import { Checkbox, FilterInput, Icon, useStyles2 } from '@grafana/ui';

/** A list with more rows than this can be searched, and has a line for each row in place of its form. */
const MOST_IN_FULL = 20;

export interface RowLine {
  /** What it says, in one or more columns. */
  texts: string[];
  hasProblem: boolean;
}

interface Props {
  /** What the rows are, for the search box, such as "bindings". */
  rowsName: string;
  /** What the line of each row says, in the order of the rows. */
  lines: readonly RowLine[];
  /** Whether a short list has lines too. */
  alwaysLines?: boolean;
  /** The index of the row whose form is open, for a list that has lines. */
  open?: number;
  onOpen: (index?: number) => void;
  renderForm: (index: number) => ReactNode;
  /** The buttons beneath the list. */
  actions: ReactNode;
}

/** The rows of an option editor: a form for each, or a line that opens it. */
export const RowList = ({ alwaysLines, actions, ...rows }: Props) => {
  const styles = useStyles2(getStyles);

  return (
    <div className={styles.list}>
      {alwaysLines || rows.lines.length > MOST_IN_FULL ? (
        <Lines {...rows} />
      ) : (
        rows.lines.map((_, index) => <React.Fragment key={index}>{rows.renderForm(index)}</React.Fragment>)
      )}
      <div className={styles.actions}>{actions}</div>
    </div>
  );
};

const Lines = ({ rowsName, lines, open, onOpen, renderForm }: Omit<Props, 'alwaysLines' | 'actions'>) => {
  const styles = useStyles2(getStyles);
  const [search, setSearch] = useState('');
  const [problemsOnly, setProblemsOnly] = useState(false);

  const isLong = lines.length > MOST_IN_FULL;
  const words = search.toLowerCase().split(/\s+/);
  const shown = lines
    .map((line, index) => ({ ...line, index }))
    .filter(
      ({ texts, hasProblem, index }) =>
        // The open row stays, or it would vanish while it is being put right.
        !isLong ||
        index === open ||
        ((hasProblem || !problemsOnly) && words.every((word) => texts.join(' ').toLowerCase().includes(word)))
    );

  return (
    <>
      {isLong && (
        <>
          <FilterInput
            placeholder={`Search ${rowsName}`}
            aria-label={`Search ${rowsName}`}
            escapeRegex={false}
            value={search}
            onChange={setSearch}
          />
          <div>
            <Checkbox
              label="Problems only"
              value={problemsOnly}
              onChange={({ currentTarget }) => setProblemsOnly(currentTarget.checked)}
            />
          </div>
        </>
      )}
      <div className={cx(isLong && styles.scrolling)}>
        {shown.map(({ texts, hasProblem, index }) => (
          <div key={index}>
            <button
              type="button"
              className={styles.line}
              aria-expanded={index === open}
              onClick={() => onOpen(index === open ? undefined : index)}
            >
              <Icon name={index === open ? 'angle-down' : 'angle-right'} />
              {texts.map((text, column) => (
                <React.Fragment key={column}>
                  <span className={styles.text} title={text}>
                    {text}
                  </span>{' '}
                </React.Fragment>
              ))}
              {hasProblem ? (
                <span role="img" aria-label="Has a problem" className={styles.problem}>
                  <Icon name="exclamation-triangle" />
                </span>
              ) : (
                <span className={styles.noProblem} />
              )}
            </button>
            {index === open && <div ref={keepInView}>{renderForm(index)}</div>}
          </div>
        ))}
        {isLong && shown.length === 0 && 'No rows match'}
      </div>
    </>
  );
};

// Not made inside the component, because React calls a new function again on every render.
const keepInView = (form: HTMLElement | null) => {
  if (form) {
    // The row, which has its line too. A form that is closed is in none.
    const scroll = () => form.parentElement?.scrollIntoView({ block: 'nearest' });
    scroll();
    // The form of a new binding grows when the panel tells its thresholds.
    new ResizeObserver(scroll).observe(form);
  }
};

const getStyles = (theme: GrafanaTheme2) => ({
  list: css({ display: 'flex', flexDirection: 'column', gap: theme.spacing(1) }),
  actions: css({ display: 'flex', flexWrap: 'wrap', gap: theme.spacing(1) }),
  // So that what is below a long list stays near.
  scrolling: css({ position: 'relative', maxHeight: 400, overflowY: 'auto' }),
  line: css({
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(1),
    width: '100%',
    padding: theme.spacing(0.5),
    border: 'none',
    background: 'none',
    textAlign: 'left',
    '&:hover': { background: theme.colors.action.hover },
  }),
  text: css({
    flex: '1 1 0',
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    '& ~ &': { color: theme.colors.text.secondary },
  }),
  // As wide as the icon, so that the columns line up.
  noProblem: css({ width: 16 }),
  problem: css({ color: theme.colors.warning.text }),
});
