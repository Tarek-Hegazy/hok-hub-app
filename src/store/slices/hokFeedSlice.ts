import { createAsyncThunk, createSlice, PayloadAction } from "@reduxjs/toolkit";
import { loadVersionedDataset } from "../../lib/datasetVersion";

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
  /** بصمة إصدار التحديثات على السيرفر (عدد الصفوف:آخر updated_at). */
  datasetVersion: string | null;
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
  datasetVersion: null,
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

function decodeValue(value: unknown, depth = 0): unknown {
  if (depth > 64) return value;
  if (typeof value === "string") return decodeHokFeedText(value);
  if (Array.isArray(value)) return value.map((entry) => decodeValue(entry, depth + 1));
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, entry]) => [
        decodeHokFeedText(key),
        decodeValue(entry, depth + 1),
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

export function normalizeHokFeedItems(value: unknown): HokFeedItem[] {
  if (!Array.isArray(value)) return [];
  return value.map(normalizeHokFeedItem).filter((item): item is HokFeedItem => item !== null);
}

function normalizeSeenIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [
    ...new Set(
      value.filter((entry): entry is string => typeof entry === "string" && entry.length > 0),
    ),
  ];
}

export const fetchHokFeed = createAsyncThunk(
  "hokFeed/fetchHokFeed",
  // بإصدار: بصمة الجدول الأول، وتنزيل بس لو اتغيّر، واستبدال كامل — التحديث
  // اللي الأدمن يشيله مايفضلش على الجهاز.
  async (_lastSync: string | null = null, { getState }) => {
    const current = (
      getState() as Record<string, { datasetVersion: string | null; data: unknown[] }>
    )["hokFeed"];
    const load = await loadVersionedDataset<HokFeedItem>({
      table: "hok_feed",
      select: "*",
      // hok_feed بقى عليه trigger بيحرّك updated_at، ونسخته داخلة في النسخة
      // الموحّدة — فمابيتنزّلش غير لما يتغيّر فعلًا (كان بيتنزّل كل فتحة).
      knownVersion: current?.datasetVersion ?? null,
      knownRows: current?.data.length ?? 0,
      normalize: (rows) => normalizeHokFeedItems(rows),
    });
    return {
      items: load.rows,
      version: load.version,
      unchanged: load.unchanged,
      syncCursor: getLatestUpdatedAt(load.rows),
    };
  },
);

function getSignature(items: HokFeedItem[]): string {
  return [...items]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map(
      (item) => `${item.id}:${item.updated_at}:${item.title ?? ""}:${JSON.stringify(item.payload)}`,
    )
    .join("|");
}

function getLatestUpdatedAt(items: HokFeedItem[]): string | null {
  return items.reduce<string | null>((latest, item) => {
    if (!item.updated_at || Number.isNaN(Date.parse(item.updated_at))) return latest;
    return !latest || Date.parse(item.updated_at) > Date.parse(latest) ? item.updated_at : latest;
  }, null);
}

const hokFeedSlice = createSlice({
  name: "hokFeed",
  initialState,
  reducers: {
    markHokFeedSeen(state, action: PayloadAction<string>) {
      state.data = normalizeHokFeedItems(state.data);
      state.seenIds = [
        ...new Set([...normalizeSeenIds(state.seenIds), ...state.data.map((item) => item.id)]),
      ];
      state.lastSeenAt =
        typeof state.latestUpdatedAt === "string"
          ? state.latestUpdatedAt
          : typeof action.payload === "string"
            ? action.payload
            : null;
      state.lastSeenSignature =
        typeof state.latestContentSignature === "string" ? state.latestContentSignature : null;
      state.hasUnread = false;
    },
    setHokFeedSeenIds(state, action: PayloadAction<string[]>) {
      state.seenIds = normalizeSeenIds(action.payload);
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchHokFeed.pending, (state) => {
        state.data = normalizeHokFeedItems(state.data);
        state.seenIds = normalizeSeenIds(state.seenIds);
        state.hasUnread = state.hasUnread === true;
        if (state.data.length === 0) state.status = "loading";
      })
      .addCase(fetchHokFeed.fulfilled, (state, action) => {
        state.data = normalizeHokFeedItems(state.data);
        state.seenIds = normalizeSeenIds(state.seenIds);
        state.hasUnread = state.hasUnread === true;
        if (action.payload?.unchanged) {
          state.status = "succeeded";
          state.error = null;
          return;
        }
        // استبدال كامل بدل الدمج: التحديث المحذوف بيختفي من الجهاز.
        state.data = normalizeHokFeedItems(action.payload?.items).sort((a, b) =>
          b.updated_at.localeCompare(a.updated_at),
        );
        state.datasetVersion = action.payload?.version ?? null;
        state.status = "succeeded";
        if (typeof action.payload?.syncCursor === "string" && action.payload.syncCursor) {
          state.lastSync = action.payload.syncCursor;
        }
        state.error = null;

        const signature = getSignature(state.data);
        const latestUpdatedAt = getLatestUpdatedAt(state.data);
        const unseenItem = state.data.some((item) => !state.seenIds.includes(item.id));
        const lastSeenAt =
          typeof state.lastSeenAt === "string" ? Date.parse(state.lastSeenAt) : Number.NaN;
        const newerItem =
          Number.isFinite(lastSeenAt) &&
          state.data.some(
            (item) =>
              Number.isFinite(Date.parse(item.updated_at)) &&
              Date.parse(item.updated_at) > lastSeenAt,
          );
        const changedSinceSeen =
          typeof state.lastSeenSignature === "string" &&
          state.lastSeenSignature.length > 0 &&
          signature !== state.lastSeenSignature;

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
