import React, { useState } from 'react';
import { css } from '@emotion/css';
import { type GrafanaTheme2 } from '@grafana/data';
import { Alert, Badge, Button, RadioButtonGroup, useStyles2 } from '@grafana/ui';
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
    <div className={styles.bar}>
      <div className={styles.toolbar}>
        {/* `onClick`, so that the angle already on can be selected again to undo turning. */}
        <RadioButtonGroup aria-label="Viewing angle" size="sm" options={ANGLES} value={angle} onClick={onAngle} />
        {angle === 'iso' && (
          <Button size="sm" variant="secondary" title="Turn the diagram 90°" onClick={onRotate}>
            Rotate
          </Button>
        )}
        {angle === 'top' && (
          <Button
            size="sm"
            variant={flipped ? 'primary' : 'secondary'}
            title="Tip the objects so that their fronts face up"
            aria-pressed={flipped}
            onClick={() => onFlip(!flipped)}
          >
            Flip
          </Button>
        )}
      </div>
      <div className={styles.corner}>
        <div className={styles.toolbar}>
          {modified && <Badge text="Modified" color="orange" />}
          <Button
            size="sm"
            variant="secondary"
            icon={showLabels ? 'eye-slash' : 'eye'}
            onClick={() => onShowLabels(!showLabels)}
          >
            {showLabels ? 'Hide labels' : 'Show labels'}
          </Button>
          <Button size="sm" variant="secondary" onClick={save}>
            Save view
          </Button>
          <Button size="sm" variant="secondary" onClick={onReset} disabled={!modified}>
            Reset
          </Button>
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
    toolbar: css({
      display: 'flex',
      alignItems: 'center',
      gap: theme.spacing(1),
      padding: theme.spacing(0.5),
      borderRadius: theme.shape.radius.default,
      background,
      pointerEvents: 'auto',
    }),
    reminder: css({ pointerEvents: 'auto', maxWidth: 400, borderRadius: theme.shape.radius.default, background }),
  };
};
