import { createAsyncThunk, createSlice, PayloadAction } from "@reduxjs/toolkit";
import { supabase } from "../../lib/supabaseClient";

export type HokFeedPayload = Record<string, unknown> | string;

export interface HokFeedItem {
  id: string;
  feed_type: string;
  season_id: string | null;
  season_name: string | null;
  title: string | null;
  payload: HokFeedPayload;
  updated_at: string;
}

interface HokFeedState {
  data: HokFeedItem[];
  status: "idle" | "loading" | "succeeded" | "failed";
  error: string | null;
  lastSync: string | null;
  latestUpdatedAt: string | null;
  latestVersion: string | null;
  latestContentSignature: string | null;
  lastSeenAt: string | null;
  lastSeenSignature: string | null;
  seenIds: string[];
  hasUnread: boolean;
}

const initialState: HokFeedState = {
  data: [],
  status: "idle",
  error: null,
  lastSync: null,
  latestUpdatedAt: null,
  latestVersion: null,
  latestContentSignature: null,
  lastSeenAt: null,
  lastSeenSignature: null,
  seenIds: [],
  hasUnread: false,
};

export function decodeHokFeedText(value: string): string {
  return value.replace(/\\+u([\da-f]{4})/gi, (_match, code: string) =>
    String.fromCharCode(Number.parseInt(code, 16)),
  );
}

function decodeValue(value: unknown): unknown {
  if (typeof value === "string") return decodeHokFeedText(value);
  if (Array.isArray(value)) return value.map(decodeValue);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, entry]) => [
        decodeHokFeedText(key),
        decodeValue(entry),
      ]),
    );
  }
  return value;
}

function parsePayload(value: unknown): HokFeedPayload {
  let parsed = value;
  for (let depth = 0; depth < 2 && typeof parsed === "string"; depth += 1) {
    const decoded = decodeHokFeedText(parsed);
    try {
      parsed = JSON.parse(decoded) as unknown;
    } catch {
      return decoded;
    }
  }

  if (typeof parsed === "string") return decodeHokFeedText(parsed);
  if (Array.isArray(parsed)) return { items: decodeValue(parsed) as unknown[] };
  if (parsed && typeof parsed === "object") {
    return decodeValue(parsed) as Record<string, unknown>;
  }
  return parsed == null ? {} : { value: parsed };
}

function cleanOptionalText(value: unknown): string | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const text = decodeHokFeedText(String(value)).trim();
  return text || null;
}

export function normalizeHokFeedItem(value: unknown): HokFeedItem | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  const id = cleanOptionalText(row.id);
  const feedType = cleanOptionalText(row.feed_type);
  if (!id || !feedType) return null;

  return {
    id,
    feed_type: feedType,
    season_id: cleanOptionalText(row.season_id),
    season_name: cleanOptionalText(row.season_name),
    title: cleanOptionalText(row.title),
    payload: parsePayload(row.payload),
    updated_at: cleanOptionalText(row.updated_at) ?? "1970-01-01T00:00:00.000Z",
  };
}

export const fetchHokFeed = createAsyncThunk(
  "hokFeed/fetchHokFeed",
  async (lastSyncTimestamp: string | null = null) => {
    let query = supabase.from("hok_feed").select("*");
    if (lastSyncTimestamp) query = query.gte("updated_at", lastSyncTimestamp);

    const { data, error } = await query;
    if (error) throw new Error(error.message);

    const items = (data ?? [])
      .map(normalizeHokFeedItem)
      .filter((item): item is HokFeedItem => item !== null);
    return { items, syncCursor: getLatestUpdatedAt(items) };
  },
);

function getSignature(items: HokFeedItem[]): string {
  return [...items]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((item) => `${item.id}:${item.updated_at}:${item.title ?? ""}:${JSON.stringify(item.payload)}`)
    .join("|");
}

function getLatestUpdatedAt(items: HokFeedItem[]): string | null {
  return items.reduce<string | null>((latest, item) => {
    if (!item.updated_at || Number.isNaN(Date.parse(item.updated_at))) return latest;
    return !latest || Date.parse(item.updated_at) > Date.parse(latest)
      ? item.updated_at
      : latest;
  }, null);
}

const hokFeedSlice = createSlice({
  name: "hokFeed",
  initialState,
  reducers: {
    markHokFeedSeen(state, action: PayloadAction<string>) {
      state.seenIds = [...new Set([...state.seenIds, ...state.data.map((item) => item.id)])];
      state.lastSeenAt = state.latestUpdatedAt ?? action.payload;
      state.lastSeenSignature = state.latestContentSignature;
      state.hasUnread = false;
    },
    setHokFeedSeenIds(state, action: PayloadAction<string[]>) {
      state.seenIds = [...new Set(action.payload.map(String))];
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchHokFeed.pending, (state) => {
        if (state.data.length === 0) state.status = "loading";
      })
      .addCase(fetchHokFeed.fulfilled, (state, action) => {
        const byId = new Map(state.data.map((item) => [item.id, item]));
        action.payload.items.forEach((item) => byId.set(item.id, item));
        state.data = Array.from(byId.values()).sort((a, b) =>
          b.updated_at.localeCompare(a.updated_at),
        );
        state.status = "succeeded";
        if (action.payload.syncCursor) state.lastSync = action.payload.syncCursor;
        state.error = null;

        const signature = getSignature(state.data);
        const latestUpdatedAt = getLatestUpdatedAt(state.data);
        const unseenItem = state.data.some((item) => !state.seenIds.includes(item.id));
        const newerItem = !!state.lastSeenAt && state.data.some((item) =>
          Date.parse(item.updated_at) > Date.parse(state.lastSeenAt!),
        );
        const changedSinceSeen = !!state.lastSeenSignature && signature !== state.lastSeenSignature;

        state.latestContentSignature = signature;
        state.latestUpdatedAt = latestUpdatedAt;
        state.latestVersion = latestUpdatedAt ?? signature;
        state.hasUnread = state.hasUnread || unseenItem || newerItem || changedSinceSeen;
      })
      .addCase(fetchHokFeed.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.error.message ?? "Unable to sync updates";
      });
  },
});

export const { markHokFeedSeen, setHokFeedSeenIds } = hokFeedSlice.actions;
export default hokFeedSlice.reducer;
