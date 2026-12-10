/** Counts product events on the device (D-081). Pulled out of the controller; behaviour unchanged. */
import { dayFromDate, dayKey } from '../core/dates';
import { type EventLog, type EventName, record, serializeEvents } from '../domain/events';

export class UsageLog {
  /** "Viewed" events count once per day: a re-render is not a visit. */
  private viewedToday = new Set<string>();
  private queue: Promise<void> = Promise.resolve();

  constructor(
    private readonly clock: () => Date,
    private readonly io: { ready: () => boolean; current: () => EventLog; save: (serialized: string, events: EventLog) => Promise<void> },
  ) {}

  /** Counts `name` for today. Never throws and never blocks the caller: a count must not break a money action. */
  track(name: EventName): Promise<void> {
    if (name.endsWith('_viewed')) {
      const key = `${dayKey(dayFromDate(this.clock()))}:${name}`;
      if (this.viewedToday.has(key)) return Promise.resolve();
      this.viewedToday.add(key);
    }
    this.queue = this.queue.then(async () => {
      if (!this.io.ready()) return;
      try {
        const events = record(this.io.current(), name, this.clock());
        await this.io.save(serializeEvents(events), events);
      } catch {
        // A lost count is acceptable; a failed money action is not.
      }
    });
    return this.queue;
  }

  /** Resolves once every count asked for so far is stored (tests, and before a backup). */
  whenTracked = () => this.queue;

  reset = () => this.viewedToday.clear();
}
