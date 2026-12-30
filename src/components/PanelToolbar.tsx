import React, { useState } from 'react';
import { css } from '@emotion/css';
import { type GrafanaTheme2 } from '@grafana/data';
import { Alert, Badge, Button, RadioButtonGroup, Tooltip, useStyles2 } from '@grafana/ui';
import { type Angle } from '../mariner/cameraState';

const ANGLES: Array<{ value: Angle; label: string; description: string }> = [
  { value: 'iso', label: 'Iso', description: 'Isometric view' },
  { value: 'top', label: 'Top', description: 'View from above' },
];

interface Props {
  /** The angle the camera looks from, if it is one of these. */
  angle?: Angle;
  onAngle: (angle: Angle) => void;
  onRotate: () => void;
  /** Whether the objects are tipped to face up, which they only can be from above. */
  flipped: boolean;
  onFlip: (flipped: boolean) => void;
  /** Whether the camera is away from where `onReset` puts it. */
  modified: boolean;
  onSave: () => void;
  onReset: () => void;
  showLabels: boolean;
  onShowLabels: (show: boolean) => void;
}

export const PanelToolbar = ({
  angle,
  onAngle,
  onRotate,
  flipped,
  onFlip,
  modified,
  onSave,
  onReset,
  showLabels,
  onShowLabels,
}: Props) => {
  const styles = useStyles2(getStyles);
  // A panel can only change its options in this tab. Keeping them is up to the user.
  const [remindToSave, setRemindToSave] = useState(false);

  const save = () => {
    onSave();
    setRemindToSave(true);
  };

  return (
    <>
      <div className={styles.bar}>
        <div className={styles.toolbar} data-toolbar>
          {/* `onClick`, so that the angle already on can be selected again to undo turning. */}
          <RadioButtonGroup aria-label="Viewing angle" size="sm" options={ANGLES} value={angle} onClick={onAngle} />
          {angle === 'iso' && (
            <Tooltip content="Rotate">
              <Button size="sm" variant="secondary" icon="sync" aria-label="Rotate" onClick={onRotate} />
            </Tooltip>
          )}
          {angle === 'top' && (
            <Tooltip content="Flip">
              <Button
                size="sm"
                variant={flipped ? 'primary' : 'secondary'}
                icon="arrows-v"
                aria-label="Flip"
                aria-pressed={flipped}
                onClick={() => onFlip(!flipped)}
              />
            </Tooltip>
          )}
        </div>
        <div className={styles.corner}>
          <div className={styles.toolbar} data-toolbar>
            <Tooltip content={showLabels ? 'Hide labels' : 'Show labels'}>
              <Button
                size="sm"
                variant="secondary"
                icon={showLabels ? 'eye-slash' : 'eye'}
                aria-label={showLabels ? 'Hide labels' : 'Show labels'}
                onClick={() => onShowLabels(!showLabels)}
              />
            </Tooltip>
            <Tooltip content="Save view">
              <Button size="sm" variant="secondary" icon="save" aria-label="Save view" onClick={save} />
            </Tooltip>
            {/* The span, because a disabled button shows no tooltip. */}
            <Tooltip content="Reset">
              <span>
                <Button
                  size="sm"
                  variant="secondary"
                  icon="history"
                  aria-label="Reset"
                  onClick={onReset}
                  disabled={!modified}
                />
              </span>
            </Tooltip>
          </div>
          {remindToSave && !modified && (
            <div className={styles.reminder}>
              <Alert
                severity="info"
                title="Save the dashboard to keep this view"
                bottomSpacing={0}
                onRemove={() => setRemindToSave(false)}
              >
                Until then it is lost when the page reloads. Select Edit, then Save dashboard.
              </Alert>
            </div>
          )}
        </div>
      </div>
      {/* In the bottom right, and not under the buttons, so that it stays when they are hidden. */}
      {modified && (
        <div className={styles.status}>
          <Badge text="Modified" color="orange" />
        </div>
      )}
    </>
  );
};

const getStyles = (theme: GrafanaTheme2) => {
  // Buttons and alerts are see-through.
  const background = theme.colors.background.primary;
  return {
    bar: css({
      position: 'absolute',
      top: theme.spacing(1),
      left: theme.spacing(1),
      right: theme.spacing(1),
      display: 'flex',
      // In a narrow panel the right side goes under the left.
      flexWrap: 'wrap',
      alignItems: 'flex-start',
      gap: theme.spacing(1),
      // The gaps still let the mouse through to the diagram.
      pointerEvents: 'none',
    }),
    corner: css({
      marginLeft: 'auto',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'flex-end',
      gap: theme.spacing(1),
    }),
    // Hidden until the panel is hovered or focused (see `MarinerPanel`). Touch screens have no hover, so they always get it.
    toolbar: css({
      display: 'flex',
      alignItems: 'center',
      gap: theme.spacing(1),
      padding: theme.spacing(0.5),
      borderRadius: theme.shape.radius.default,
      background,
      opacity: 0,
      pointerEvents: 'none',
      transition: 'opacity 150ms',
      '@media (hover: none)': { opacity: 1, pointerEvents: 'auto' },
    }),
    status: css({ position: 'absolute', right: theme.spacing(1), bottom: theme.spacing(1), pointerEvents: 'none' }),
    reminder: css({ pointerEvents: 'auto', maxWidth: 400, borderRadius: theme.shape.radius.default, background }),
  };
};
