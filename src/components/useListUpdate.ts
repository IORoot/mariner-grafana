import { useEffect, useRef } from 'react';

/**
 * Changes a list that Grafana holds. Leaving a text field for a click elsewhere makes two changes, and Grafana can be
 * too late with the value after the first. Without this the second would undo it.
 */
export const useListUpdate = <T>(list: T[], onChange: (list: T[]) => void) => {
  const latest = useRef(list);
  useEffect(() => {
    latest.current = list;
  });
  return (change: (list: T[]) => T[]) => {
    latest.current = change(latest.current);
    onChange(latest.current);
  };
};
