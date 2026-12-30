import React, { useEffect, useMemo, useRef, useState } from 'react';
import { css, cx } from '@emotion/css';
import { LoadingState, type GrafanaTheme2, type PanelProps } from '@grafana/data';
import { Alert, usePanelContext, useStyles2, useTheme2 } from '@grafana/ui';
import { ALL_OBJECTS } from '../allObjects';
import { openLink } from '../links/objectLink';
import { toLiveState } from '../mapping/liveState';
import { mapBindings } from '../mapping/mapBindings';
import { toSavedCamera } from '../mariner/cameraState';
import { diagramObjects } from '../mariner/diagramObjects';
import { createMarinerMount, type MarinerMount, type MountState } from '../mariner/marinerMount';
import { describeProblem, toSourceProblem } from '../mariner/sourceProblem';
import { toHex } from '../toHex';
import { type MarinerInstanceState, type MarinerOptions } from '../types';
import { PanelToolbar } from './PanelToolbar';

export const MarinerPanel = ({
  options,
  onOptionsChange,
  data,
  fieldConfig,
  width,
  height,
  transparent,
  replaceVariables,
}: PanelProps<MarinerOptions>) => {
  const { source, renderer, bindings, links, thresholdColours, showLabels, camera, wheelZoom = true } = options;
  const styles = useStyles2(getStyles);
  const theme = useTheme2();
  const { canvas, primary } = theme.colors.background;
  const colour = toHex(transparent ? canvas : primary);
  const diagram = useRef<HTMLDivElement>(null);
  const mount = useRef<MarinerMount | null>(null);
  const [{ drawn, error, modified = false, angle, flipped = false, lost = false }, setState] = useState<MountState>({});

  const objects = useMemo(() => drawn && diagramObjects(drawn.map), [drawn]);
  /** The link of each object that has one, be it its own or the one for all objects. */
  const linked = useMemo(() => {
    const linkOf = (id: string) => links.find(({ objectId }) => objectId === id);
    const forAll = linkOf(ALL_OBJECTS);
    return new Map(
      objects?.flatMap(({ id, isArea }) => {
        const link = linkOf(id) ?? (isArea ? undefined : forAll);
        return link ? [[id, link]] : [];
      })
    );
  }, [objects, links]);

  const openLinkOf = (id: string, held: boolean) => {
    const link = linked.get(id);
    if (link) {
      openLink({ ...link, objectId: id, newTab: link.newTab || held }, replaceVariables);
    }
  };
  // The mount outlives the options, so it goes through this to the latest.
  const onClick = useRef(openLinkOf);
  useEffect(() => {
    onClick.current = openLinkOf;
  });

  // Before the effect that draws, so that there is a mount to draw with.
  useEffect(() => {
    const created = createMarinerMount(diagram.current!, setState, (id, held) => onClick.current(id, held));
    mount.current = created;
    return () => created.dispose();
  }, []);

  useEffect(() => {
    mount.current?.setClickable([...linked.keys()]);
  }, [linked]);

  useEffect(() => {
    mount.current?.setWheelZoom(wheelZoom);
  }, [wheelZoom]);

  // Before the source, so that the diagram opens at the saved camera.
  useEffect(() => {
    mount.current?.setSavedCamera(camera);
  }, [camera]);

  useEffect(() => {
    mount.current?.setSource(source, { renderer: renderer || undefined, background: { colour } });
  }, [source, renderer, colour]);

  useEffect(() => {
    mount.current?.resized();
  }, [width, height]);

  // The first answer is still on its way, which is not the same as there being no data.
  const waiting = data.state === LoadingState.Loading && data.series.length === 0;
  const { noValue, thresholds } = fieldConfig.defaults;
  const results = useMemo(() => {
    if (!objects || waiting) {
      return undefined;
    }
    return mapBindings(objects, bindings, data.series).results;
  }, [objects, waiting, bindings, data.series]);
  const live = useMemo(
    () =>
      results &&
      toLiveState(results, { noDataText: noValue || undefined, thresholdTheme: thresholdColours ? theme : undefined }),
    [results, noValue, thresholdColours, theme]
  );

  useEffect(() => {
    if (live) {
      mount.current?.setLive(live);
    }
  }, [live]);

  const { onInstanceStateChange } = usePanelContext();
  const told = useRef('');
  useEffect(() => {
    const state: MarinerInstanceState = {
      thresholds: bindings.map(
        (_, row) =>
          results?.find((result) => result.row === row && result.field)?.field?.config.thresholds ?? thresholds
      ),
    };
    // Grafana draws the panel again each time it is told something, so only tell it what is new.
    const text = JSON.stringify(state);
    if (results && text !== told.current) {
      told.current = text;
      onInstanceStateChange?.(state);
    }
  }, [results, bindings, thresholds, onInstanceStateChange]);

  const saveView = () => {
    const current = mount.current?.camera();
    if (current) {
      onOptionsChange({ ...options, camera: toSavedCamera(current) });
    }
  };

  return (
    <div className={styles.panel} style={{ width, height }} data-testid="mariner-panel">
      <div ref={diagram} className={cx(styles.diagram, !showLabels && styles.noLabels)} />
      {drawn && (
        <PanelToolbar
          angle={angle}
          onAngle={(next) => mount.current?.setAngle(next)}
          onRotate={() => mount.current?.rotate()}
          flipped={flipped}
          onFlip={(next) => mount.current?.setFlipped(next)}
          modified={modified}
          onSave={saveView}
          onReset={() => mount.current?.resetCamera()}
          showLabels={showLabels}
          onShowLabels={(show) => onOptionsChange({ ...options, showLabels: show })}
        />
      )}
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
      {lost && !error && (
        <div className={cx(styles.error, styles.overDiagram)}>
          <Alert severity="warning" title="The browser dropped this diagram's drawing" bottomSpacing={0}>
            Browsers limit how many WebGL drawings a page can have, so they drop one to make room. Fewer Mariner panels
            on the dashboard keep them all drawn.
          </Alert>
        </div>
      )}
    </div>
  );
};

const getStyles = (theme: GrafanaTheme2) => ({
  panel: css({
    position: 'relative',
    overflow: 'hidden',
    // The toolbar shows only while the mouse or the keyboard is in the panel. See `PanelToolbar`.
    '&:hover, &:focus-within': { '[data-toolbar]': { opacity: 1, pointerEvents: 'auto' } },
  }),
  diagram: css({
    position: 'absolute',
    inset: 0,
    // Mariner's own reset button knows nothing of the saved camera.
    '[data-mariner="reset"]': { display: 'none !important' },
  }),
  // Not `display`, because Mariner measures the labels only once.
  noLabels: css({ '[data-mariner="labels"]': { visibility: 'hidden' } }),
  error: css({
    position: 'absolute',
    left: theme.spacing(1),
    right: theme.spacing(1),
    // Alert is see-through.
    background: theme.colors.background.primary,
  }),
  overDiagram: css({ bottom: theme.spacing(1) }),
  alone: css({ top: '50%', transform: 'translateY(-50%)' }),
});
