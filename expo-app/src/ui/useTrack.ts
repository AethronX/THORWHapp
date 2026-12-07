import { useEffect } from 'react';
import type { EventName } from '../domain/events';
import { useController } from './AppContext';

/** Counts `name` in the on-device usage log when the screen shows (and `when` holds). D-081. */
export function useTrack(name: EventName, when = true) {
  const c = useController();
  useEffect(() => {
    if (when) void c.track(name);
  }, [c, name, when]);
}
