import React, { useState } from 'react';
import { css } from '@emotion/css';
import { type GrafanaTheme2 } from '@grafana/data';
import { Alert, Badge, Button, useStyles2 } from '@grafana/ui';

interface Props {
  /** Whether the camera is away from where `onReset` puts it. */
  modified: boolean;
  onSave: () => void;
  onReset: () => void;
  showLabels: boolean;
  onShowLabels: (show: boolean) => void;
}

export const PanelToolbar = ({ modified, onSave, onReset, showLabels, onShowLabels }: Props) => {
  const styles = useStyles2(getStyles);
  // A panel can only change its options in this tab. Keeping them is up to the user.
  const [remindToSave, setRemindToSave] = useState(false);

  const save = () => {
    onSave();
    setRemindToSave(true);
  };

  return (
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
  );
};

const getStyles = (theme: GrafanaTheme2) => {
  // Buttons and alerts are see-through.
  const background = theme.colors.background.primary;
  return {
    corner: css({
      position: 'absolute',
      top: theme.spacing(1),
      right: theme.spacing(1),
      maxWidth: `calc(100% - ${theme.spacing(2)})`,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'flex-end',
      gap: theme.spacing(1),
      // The gaps still let the mouse through to the diagram.
      pointerEvents: 'none',
      '& > *': { pointerEvents: 'auto' },
    }),
    toolbar: css({
      display: 'flex',
      alignItems: 'center',
      gap: theme.spacing(1),
      padding: theme.spacing(0.5),
      borderRadius: theme.shape.radius.default,
      background,
    }),
    reminder: css({ maxWidth: 400, borderRadius: theme.shape.radius.default, background }),
  };
};
