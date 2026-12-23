import React, { useEffect, useRef, useState } from 'react';
import { css, cx } from '@emotion/css';
import { type GrafanaTheme2, type PanelProps } from '@grafana/data';
import { Alert, useStyles2 } from '@grafana/ui';
import { createMarinerMount, type MarinerMount, type MountState } from '../mariner/marinerMount';
import { describeProblem, toSourceProblem } from '../mariner/sourceProblem';
import { type MarinerOptions } from '../types';

export const MarinerPanel = ({ options: { source }, width, height }: PanelProps<MarinerOptions>) => {
  const styles = useStyles2(getStyles);
  const diagram = useRef<HTMLDivElement>(null);
  const mount = useRef<MarinerMount | null>(null);
  const [{ drawn, error }, setState] = useState<MountState>({});

  // Before the effect that draws, so that there is a mount to draw with.
  useEffect(() => {
    const created = createMarinerMount(diagram.current!, setState);
    mount.current = created;
    return () => created.dispose();
  }, []);

  useEffect(() => {
    mount.current?.setSource(source);
  }, [source]);

  return (
    <div className={styles.panel} style={{ width, height }} data-testid="mariner-panel">
      <div ref={diagram} className={styles.diagram} />
      {error && (
        <div className={cx(styles.error, drawn ? styles.overDiagram : styles.alone)}>
          <Alert
            title={drawn ? 'This is the last diagram that could be drawn' : 'There is no diagram to show'}
            bottomSpacing={0}
          >
            {describeProblem(toSourceProblem(error))}
          </Alert>
        </div>
      )}
    </div>
  );
};

const getStyles = (theme: GrafanaTheme2) => ({
  panel: css({ position: 'relative', overflow: 'hidden' }),
  diagram: css({ position: 'absolute', inset: 0 }),
  error: css({
    position: 'absolute',
    left: theme.spacing(1),
    right: theme.spacing(1),
    // Alert is see-through, and Mariner's background need not match the theme.
    background: theme.colors.background.primary,
  }),
  overDiagram: css({ bottom: theme.spacing(1) }),
  alone: css({ top: '50%', transform: 'translateY(-50%)' }),
});
