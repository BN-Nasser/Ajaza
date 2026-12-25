import { type AppData } from './types.ts';
import { DEFAULT_DATA } from './defaultState.ts';
import { DEFAULT_APPEARANCE } from '../theme/appearance.ts';

/**
 * The version of the shipped look. When it goes up, an install that already had a look of its
 * own is moved to the new default exactly once - he asked for the new colour to actually arrive
 * on his phone - and from then on his own choice is the one that stays.
 */
const APPEARANCE_VERSION = 1;
import { parseBackup, exportBackup } from './backup.ts';
import { migrateRecord } from './recordMigration.ts';
import { todayISO } from '../format.ts';

export interface KV {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

const KEY = 'ajaza.data.v1';

export class Store {
  private cache: AppData = DEFAULT_DATA;
  private kv: KV;
  constructor(kv: KV) {
    this.kv = kv;
  }

  async load(): Promise<AppData> {
    const text = await this.kv.getItem(KEY);
    if (text) {
      const parsed = parseBackup(text);
      if (parsed.ok) {
        this.cache = parsed.data;
        if ((this.cache.appearanceV ?? 0) < APPEARANCE_VERSION) {
          this.cache = { ...this.cache, appearance: { ...DEFAULT_APPEARANCE }, appearanceV: APPEARANCE_VERSION };
          await this.save(this.cache);
        }
        // The one-time correction of his record, written before anything draws and never again.
        const migrated = migrateRecord(this.cache, todayISO());
        if (migrated !== this.cache) {
          this.cache = migrated;
          await this.save(this.cache);
        }
      }
    }
    return this.cache;
  }

  get data(): AppData {
    return this.cache;
  }

  async save(next: AppData): Promise<void> {
    this.cache = next;
    await this.kv.setItem(KEY, exportBackup(next));
  }
}
