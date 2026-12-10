import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { canonical, merge } from './merge';
import { sanitize } from './sanitize';
import type { AppData } from './types';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** Null when this build has no Supabase project configured: the app then works on this device only. */
export const supabase: SupabaseClient | null =
  url && key ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'expense-tracker-auth' } }) : null;

const TABLE = 'user_data';

interface Row {
  data: unknown;
  rev: number;
}

export class SyncConflict extends Error {}

/**
 * One sync round: read the cloud copy, merge it with this device's copy, write the result back if the
 * cloud was missing anything. Uses a revision number so two devices writing at once never overwrite
 * each other (the loser re-reads and merges again).
 * Returns the merged data, or throws.
 */
export async function syncOnce(client: SupabaseClient, userId: string, local: AppData): Promise<AppData> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const { data: row, error } = await client.from(TABLE).select('data, rev').eq('user_id', userId).maybeSingle<Row>();
    if (error) throw error;

    if (!row) {
      const { error: insErr } = await client.from(TABLE).insert({ user_id: userId, data: local, rev: 1 });
      if (!insErr) return local;
      if (insErr.code === '23505') continue; // another device created it first: read it and merge
      throw insErr;
    }

    const remote = sanitize(row.data);
    const merged = remote ? merge(local, remote) : local;
    if (remote && canonical(merged) === canonical(remote)) return merged; // cloud already has everything

    const { data: updated, error: upErr } = await client
      .from(TABLE)
      .update({ data: merged, rev: row.rev + 1 })
      .eq('user_id', userId)
      .eq('rev', row.rev)
      .select('rev');
    if (upErr) throw upErr;
    if (updated && updated.length) return merged;
    // Someone else wrote in between: go round again with their version.
  }
  throw new SyncConflict('Too many devices writing at once, will retry shortly.');
}
