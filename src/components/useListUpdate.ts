import { useEffect, useRef, useState } from 'react';

/**
 * Changes a list that Grafana holds. Leaving a text field for a click elsewhere makes two changes, and Grafana can be
 * too late with the value after the first. Without this the second would undo it.
 *
 * It also holds which row is open in a long list, as adding and removing rows changes that.
 */
export const useListUpdate = <T>(list: T[], onChange: (list: T[]) => void) => {
  const latest = useRef(list);
  const [open, setOpen] = useState<number>();
  // Only when Grafana gives a new list: opening a row draws the editor again too, and that can be with the old one.
  useEffect(() => {
    latest.current = list;
  }, [list]);
  const update = (next: (list: T[]) => T[]) => {
    latest.current = next(latest.current);
    onChange(latest.current);
  };
  return {
    open,
    setOpen,
    /** Makes another list of the latest, and closes the open row, as rows can move. */
    replace: (next: (list: T[]) => T[]) => {
      update(next);
      setOpen(undefined);
    },
    /** Adds the row made from those there are, and opens it. */
    add: (make: (list: T[]) => T) => {
      update((all) => [...all, make(all)]);
      setOpen(latest.current.length - 1);
    },
    change: (index: number, changes: Partial<T>) =>
      update((all) => all.map((item, i) => (i === index ? { ...item, ...changes } : item))),
    remove: (index: number) => {
      update((all) => all.filter((_, i) => i !== index));
      setOpen((was) => (was === undefined || was === index ? undefined : was > index ? was - 1 : was));
    },
  };
};
