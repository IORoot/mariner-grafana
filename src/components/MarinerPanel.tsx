import React, { useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import { colorManipulator, type GrafanaTheme2, type PanelProps } from '@grafana/data';
import { Alert, useStyles2, useTheme2 } from '@grafana/ui';
import { createMarinerMount, type MarinerMount, type MountState } from '../mariner/marinerMount';
import { type MarinerOptions } from '../types';

export const MarinerPanel = ({
  options: { source, renderer },
  width,
  height,
  transparent,
}: PanelProps<MarinerOptions>) => {
  const styles = useStyles2(getStyles);
  const { canvas, primary } = useTheme2().colors.background;
  // Mariner reads only #rrggbb.
  const colour = colorManipulator.asHexString(transparent ? canvas : primary).slice(0, 7);
  const diagram = useRef<HTMLDivElement>(null);
  const mount = useRef<MarinerMount | null>(null);
  const [{ error }, setState] = useState<MountState>({});

  // Before the effect that draws, so that there is a mount to draw with.
  useEffect(() => {
    const created = createMarinerMount(diagram.current!, setState);
    mount.current = created;
    return () => created.dispose();
  }, []);

  useEffect(() => {
    mount.current?.setSource(source, { renderer: renderer || undefined, background: { colour } });
  }, [source, renderer, colour]);

  return (
    <div className={styles.panel} style={{ width, height }} data-testid="mariner-panel">
      <div ref={diagram} className={styles.diagram} />
      {error && (
        <div className={styles.error}>
          <Alert title="The diagram source has a mistake" bottomSpacing={0}>
            {error.message}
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
    bottom: theme.spacing(1),
    left: theme.spacing(1),
    right: theme.spacing(1),
    // Alert is see-through.
    background: theme.colors.background.primary,
  }),
});
