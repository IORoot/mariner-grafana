import React, { useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import { type GrafanaTheme2, type PanelProps } from '@grafana/data';
import { Alert, useStyles2 } from '@grafana/ui';
import { toSavedCamera } from '../mariner/cameraState';
import { createMarinerMount, type MarinerMount, type MountState } from '../mariner/marinerMount';
import { type MarinerOptions } from '../types';
import { CameraToolbar } from './CameraToolbar';

export const MarinerPanel = ({ options, onOptionsChange, width, height }: PanelProps<MarinerOptions>) => {
  const { source, camera } = options;
  const styles = useStyles2(getStyles);
  const diagram = useRef<HTMLDivElement>(null);
  const mount = useRef<MarinerMount | null>(null);
  const [{ drawn, error, modified = false }, setState] = useState<MountState>({});

  // Before the effect that draws, so that there is a mount to draw with.
  useEffect(() => {
    const created = createMarinerMount(diagram.current!, setState);
    mount.current = created;
    return () => created.dispose();
  }, []);

  // Before the source, so that the diagram opens at the saved camera.
  useEffect(() => {
    mount.current?.setSavedCamera(camera);
  }, [camera]);

  useEffect(() => {
    mount.current?.setSource(source);
  }, [source]);

  useEffect(() => {
    mount.current?.resized();
  }, [width, height]);

  const saveView = () => {
    const current = mount.current?.camera();
    if (current) {
      onOptionsChange({ ...options, camera: toSavedCamera(current) });
    }
  };

  return (
    <div className={styles.panel} style={{ width, height }} data-testid="mariner-panel">
      <div ref={diagram} className={styles.diagram} />
      {drawn && <CameraToolbar modified={modified} onSave={saveView} onReset={() => mount.current?.resetCamera()} />}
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
  diagram: css({
    position: 'absolute',
    inset: 0,
    // Mariner's own reset button knows nothing of the saved camera.
    '[data-mariner="reset"]': { display: 'none !important' },
  }),
  error: css({
    position: 'absolute',
    bottom: theme.spacing(1),
    left: theme.spacing(1),
    right: theme.spacing(1),
    // Alert is see-through, and Mariner's background need not match the theme.
    background: theme.colors.background.primary,
  }),
});
