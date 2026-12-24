import { type AppData } from './types.ts';
import { DEFAULT_DATA } from './defaultState.ts';
import { parseBackup, exportBackup } from './backup.ts';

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
      if (parsed.ok) this.cache = parsed.data;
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
