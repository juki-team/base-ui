import { isStringJson } from '@juki-team/commons';
import { getSettingsStoreKey, getSourcesStoreKey, getTestCasesStoreKey } from '../../../helpers';

/**
 * localStorage of the code editor, one entry per document (storeKey: a problem, a worksheet block...) instead of one
 * entry per user holding every document ever opened. That single entry grew without limit (it also kept the outputs of
 * every run), was parsed whole on every mount and stringified whole 300 ms after every pause while typing.
 *
 * - jk-code-editor/<kind>/<nickname>/<storeKey>: the data of one document
 * - jk-code-editor/index/<nickname>: { [storeKey]: last time used }, to drop the least recently used documents
 *
 * The old per-user entries (jk-sources-storage/<nickname>...) are split into the new ones the first time they are read
 * and then removed.
 */

export type CodeEditorStorageKind = 'sources' | 'test-cases' | 'settings';

const MAX_DOCUMENTS = 100;

const LEGACY_KEYS: { [kind in CodeEditorStorageKind]: (nickname: string) => string } = {
  sources: getSourcesStoreKey,
  'test-cases': getTestCasesStoreKey,
  settings: getSettingsStoreKey,
};

const KINDS = Object.keys(LEGACY_KEYS) as CodeEditorStorageKind[];

const getScopedKey = (kind: CodeEditorStorageKind, nickname: string, storeKey: string) =>
  `jk-code-editor/${kind}/${nickname}/${storeKey}`;

const getIndexKey = (nickname: string) => `jk-code-editor/index/${nickname}`;

const hasStorage = () => typeof localStorage !== 'undefined';

const readJson = (key: string): unknown => {
  if (!hasStorage()) {
    return undefined;
  }
  const raw = localStorage.getItem(key);
  return raw && isStringJson(raw) ? JSON.parse(raw) : undefined;
};

const readIndex = (nickname: string): Record<string, number> => {
  const index = readJson(getIndexKey(nickname));
  return index && typeof index === 'object' ? (index as Record<string, number>) : {};
};

const writeIndex = (nickname: string, index: Record<string, number>) => {
  try {
    localStorage.setItem(getIndexKey(nickname), JSON.stringify(index));
  } catch {
    // the index only drives the cleanup: losing a write is harmless
  }
};

/** Removes the least recently used documents, keeping `keep` of them. */
const prune = (nickname: string, keep: number) => {
  const index = readIndex(nickname);
  const storeKeys = Object.keys(index).sort((a, b) => (index[b] ?? 0) - (index[a] ?? 0));
  for (const storeKey of storeKeys.slice(keep)) {
    for (const kind of KINDS) {
      localStorage.removeItem(getScopedKey(kind, nickname, storeKey));
    }
    delete index[storeKey];
  }
  writeIndex(nickname, index);
};

const touch = (nickname: string, storeKey: string, time = Date.now()) => {
  const index = readIndex(nickname);
  if (index[storeKey] === time) {
    return;
  }
  index[storeKey] = time;
  writeIndex(nickname, index);
  if (Object.keys(index).length > MAX_DOCUMENTS) {
    prune(nickname, MAX_DOCUMENTS);
  }
};

const setItem = (key: string, value: string, nickname: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // quota exceeded: make room with the least recently used documents and try once more
    prune(nickname, Math.floor(MAX_DOCUMENTS / 2));
    try {
      localStorage.setItem(key, value);
    } catch {
      // still no room: the document stays in memory only
    }
  }
};

const migrated = new Set<string>();

/** Splits the old per-user entry of `kind` into per-document entries (once per page load and user). */
export const migrateLegacyCodeEditorStorage = (
  kind: CodeEditorStorageKind,
  nickname: string,
  format: (recovered: unknown) => Record<string, unknown>,
) => {
  const migrationKey = `${kind}\u0000${nickname}`;
  if (!hasStorage() || migrated.has(migrationKey)) {
    return;
  }
  migrated.add(migrationKey);
  const legacyKey = LEGACY_KEYS[kind](nickname);
  const legacy = readJson(legacyKey);
  if (legacy === undefined) {
    return;
  }
  const index = readIndex(nickname);
  for (const [storeKey, value] of Object.entries(format(legacy))) {
    const scopedKey = getScopedKey(kind, nickname, storeKey);
    if (value !== undefined && localStorage.getItem(scopedKey) === null) {
      setItem(scopedKey, JSON.stringify(value), nickname);
    }
    // migrated documents have no date of use: the oldest, the first to go
    index[storeKey] ??= 0;
  }
  writeIndex(nickname, index);
  localStorage.removeItem(legacyKey);
};

export const readCodeEditorStorage = <T>(
  kind: CodeEditorStorageKind,
  nickname: string,
  storeKey: string,
  format: (recovered: unknown) => Record<string, T>,
): T | undefined => {
  const value = readJson(getScopedKey(kind, nickname, storeKey));
  return value === undefined ? undefined : format({ [storeKey]: value })[storeKey];
};

export const writeCodeEditorStorage = (kind: CodeEditorStorageKind, nickname: string, storeKey: string, value: string) => {
  if (!hasStorage()) {
    return;
  }
  setItem(getScopedKey(kind, nickname, storeKey), value, nickname);
  touch(nickname, storeKey);
};

/**
 * Writes the source of one file straight into the stored document, for the keystrokes still buffered when the editor
 * leaves a document (another storeKey) or unmounts: its state no longer holds that document, so this is the only place
 * they can go.
 */
export const patchStoredSource = (nickname: string, storeKey: string, fileName: string, source: string) => {
  const stored = readJson(getScopedKey('sources', nickname, storeKey));
  if (!stored || typeof stored !== 'object') {
    return;
  }
  const file = (stored as Record<string, unknown>)[fileName];
  if (!file || typeof file !== 'object') {
    return;
  }
  writeCodeEditorStorage(
    'sources',
    nickname,
    storeKey,
    JSON.stringify({ ...(stored as Record<string, unknown>), [fileName]: { ...(file as Record<string, unknown>), source } }),
  );
};
