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
  const update = (next: (list: T[]) => T[]) => {
    latest.current = next(latest.current);
    onChange(latest.current);
  };
  return {
    update,
    change: (index: number, changes: Partial<T>) =>
      update((all) => all.map((item, i) => (i === index ? { ...item, ...changes } : item))),
    remove: (index: number) => update((all) => all.filter((_, i) => i !== index)),
  };
};
