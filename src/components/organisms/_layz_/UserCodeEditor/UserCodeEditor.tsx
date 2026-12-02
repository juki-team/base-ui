import {
  CODE_LANGUAGE,
  type CodeEditorTestCases,
  CodeLanguage,
  isStringJson,
  removeExtension,
  SubmissionRunStatus,
  Theme,
} from '@juki-team/commons';
import type { CodeEditorFile, CodeEditorFiles } from './code-editor-file';
import {
  type CodeEditorStorageKind,
  migrateLegacyCodeEditorStorage,
  patchStoredSource,
  readCodeEditorStorage,
  writeCodeEditorStorage,
} from './code-editor-storage';
import type { RefAttributes } from 'react';
import {
  type Dispatch,
  type ForwardedRef,
  forwardRef,
  type ReactElement,
  type SetStateAction,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { EMPTY_OBJECT } from '../../../../constants';
import { useUserStore } from '../../../../stores/user/useUserStore';
import { T } from '../../../atoms';
import { getEditorSettingsStorageKey, normalizeFolderPath } from '../../../helpers';
import { useJukiNotification } from '../../../hooks/useJukiNotification';
import { useStableRef } from '../../../hooks/useStableRef';
import { useSyncedState } from '../../../hooks/useSyncedState';
import type { MdMathEditorHandle } from '../MdMathEditor/types';
import { CodeRunnerEditor } from './CodeRunnerEditor/CodeRunnerEditor';
import type { CodeRunnerEditorPropertiesType } from './CodeRunnerEditor/types';
import type { UserCodeEditorHandle, UserCodeEditorProps } from './types';

function getStoreRecovered(storeKey: string | undefined) {
  let storeRecovered = {};
  if (typeof localStorage !== 'undefined') {
    const localStorageData = storeKey ? localStorage.getItem(storeKey) || '{}' : '{}';
    if (isStringJson(localStorageData)) {
      storeRecovered = JSON.parse(localStorageData);
    }
  }
  return storeRecovered;
}

function useSaveStorage<T extends Record<string, unknown>>(
  storeKey: string | undefined,
  defaultValue: T,
): [T, Dispatch<SetStateAction<T>>] {
  const defaultValueRef = useStableRef(defaultValue);
  // read localStorage lazily (once) and again only when the key changes, not on every render
  const [value, setValue] = useState<T>(() => ({ ...defaultValue, ...getStoreRecovered(storeKey) }));

  const [loadedStoreKey, setLoadedStoreKey] = useState(storeKey);
  if (loadedStoreKey !== storeKey) {
    setLoadedStoreKey(storeKey);
    setValue({ ...defaultValueRef.current, ...getStoreRecovered(storeKey) });
  }

  useEffect(() => {
    const id = setTimeout(() => {
      if (storeKey) {
        const stringValue = JSON.stringify(value);
        if (localStorage.getItem(storeKey) !== stringValue) {
          localStorage.setItem(storeKey, stringValue);
        }
      }
    }, 300);
    return () => clearTimeout(id);
  }, [storeKey, value]);

  return [value, setValue];
}

/**
 * State of one document (storeKey) of the editor, persisted on its own localStorage entry (see code-editor-storage).
 * The state keeps the { [storeKey]: value } shape the editor updates; only the current storeKey is held and written.
 */
function useSaveChunkStorage<T extends Record<string, unknown>>(
  kind: CodeEditorStorageKind,
  nickname: string,
  storeKey: string,
  initialValue: StorageType<T>,
  merge: (a: T, b: T | undefined) => T,
  formatStoreRecovered: (recovered: unknown) => StorageType<T>,
  serialize: (value: T) => unknown = (value) => value,
): [StorageType<T>, Dispatch<SetStateAction<StorageType<T>>>] {
  const mergeRef = useStableRef(merge);
  const formatStoreRecoveredRef = useStableRef(formatStoreRecovered);
  const serializeRef = useStableRef(serialize);

  const mergeState = useCallback(
    (current?: StorageType<T>) => {
      migrateLegacyCodeEditorStorage(kind, nickname, formatStoreRecoveredRef.current);
      // localStorage is written with a debounce, so the in-memory state (current) takes priority over it
      const stored = current?.[storeKey] ?? readCodeEditorStorage(kind, nickname, storeKey, formatStoreRecoveredRef.current);
      const initial = initialValue[storeKey];
      const value = initial !== undefined ? mergeRef.current(initial, stored) : stored;
      return (value !== undefined ? { [storeKey]: value } : {}) as StorageType<T>;
    },
    [kind, nickname, storeKey, formatStoreRecoveredRef, mergeRef, initialValue],
  );

  const [value, setValue] = useState<StorageType<T>>(() => mergeState());

  // Re-merge synchronously during render when the key or the initial value changes, instead of in an
  // effect: an effect would commit one render with an empty chunk (and notify consumers with `{}`).
  const [appliedMergeState, setAppliedMergeState] = useState(() => mergeState);
  if (appliedMergeState !== mergeState) {
    setAppliedMergeState(() => mergeState);
    setValue((prev) => mergeState(prev));
  }

  // debounced write of the current document only; what is pending is written right away when the document changes
  // (another storeKey) or on unmount, so switching problems quickly never loses the last keystrokes
  const pendingRef = useRef<{ nickname: string; storeKey: string; data: string } | null>(null);
  const lastWrittenRef = useRef<string | null>(null);
  const flushRef = useRef(() => {});
  flushRef.current = () => {
    const pending = pendingRef.current;
    pendingRef.current = null;
    if (pending && pending.data !== lastWrittenRef.current) {
      writeCodeEditorStorage(kind, pending.nickname, pending.storeKey, pending.data);
      lastWrittenRef.current = pending.data;
    }
  };

  const current = value[storeKey];
  useEffect(() => {
    if (current === undefined) {
      return;
    }
    pendingRef.current = { nickname, storeKey, data: JSON.stringify(serializeRef.current(current)) };
    const id = setTimeout(() => flushRef.current(), 300);
    return () => clearTimeout(id);
  }, [nickname, storeKey, current, serializeRef]);

  useEffect(
    () => () => {
      flushRef.current();
      lastWrittenRef.current = null;
    },
    [kind, nickname, storeKey],
  );
  // reloading or leaving the page doesn't unmount anything: write what is pending before the page goes away
  useEffect(() => {
    const onPageHide = () => flushRef.current();
    window.addEventListener('pagehide', onPageHide);
    return () => window.removeEventListener('pagehide', onPageHide);
  }, []);

  return [value, setValue];
}

/** Only the cases the user added are restored (the samples come from the problem), and never their outputs. */
const serializeTestCases = (testCases: CodeEditorTestCases) => {
  const result: CodeEditorTestCases = {};
  for (const [key, testCase] of Object.entries(testCases)) {
    if (testCase.sample === false) {
      result[key] = { ...testCase, out: '', err: '', log: '', status: SubmissionRunStatus.NONE };
    }
  }
  return result;
};

// Consumers are notified (onFilesChange / onTestCasesChange) at most once per this delay while typing.
// Pending notifications are flushed right away when the editor loses focus, on run and on unmount,
// so the parent always has the latest value before any user action outside the editor.
const CHANGE_NOTIFICATION_DELAY = 300; // ms
// keystrokes are committed to the state after this pause in the typing (see pendingSourceRef)
const SOURCE_COMMIT_DELAY = 300; // ms

function useDebouncedNotification<V>(
  value: V,
  notify: (value: V) => void,
  immediateRef?: { current: boolean },
): () => void {
  const notifyRef = useStableRef(notify);
  const pendingRef = useRef<{ value: V } | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const flush = useCallback(() => {
    clearTimeout(timeoutRef.current);
    const pending = pendingRef.current;
    if (pending) {
      pendingRef.current = null;
      notifyRef.current(pending.value);
    }
  }, [notifyRef]);

  useEffect(() => {
    pendingRef.current = { value };
    clearTimeout(timeoutRef.current);
    if (immediateRef?.current) {
      // a flush was asked while the latest keystrokes were still being committed: this is that value
      immediateRef.current = false;
      flush();
      return;
    }
    timeoutRef.current = setTimeout(flush, CHANGE_NOTIFICATION_DELAY);
  }, [value, flush, immediateRef]);

  // never drop the last change: flush on unmount (closing a modal, switching sections...)
  useEffect(() => flush, [flush]);

  return flush;
}

type StorageType<T extends Record<string, unknown>> = {
  [key: string]: T;
};

const getDefaultFileName = (codeLanguage: CodeLanguage) => CODE_LANGUAGE[codeLanguage]?.mainFilename ?? 'main.source';

const getExtension = (codeLanguage: unknown) => CODE_LANGUAGE[codeLanguage as CodeLanguage]?.fileExtension[0] ?? 'source';

const getTemplate = (codeLanguage: unknown) => CODE_LANGUAGE[codeLanguage as CodeLanguage]?.templateSourceCode ?? '';

/** Empty, or the untouched template of any language: nothing the user wrote is lost by replacing it. */
const isTemplateSource = (source: string) => {
  const trimmed = source.trim();
  return !trimmed || Object.values(CODE_LANGUAGE).some(({ templateSourceCode }) => templateSourceCode?.trim() === trimmed);
};

const getFileExtension = (fileName: string) => {
  const dotIndex = fileName.lastIndexOf('.');
  return dotIndex > 0 ? fileName.slice(dotIndex + 1).toLowerCase() : '';
};

// true when the file name already has an extension accepted by the language (e.g. main.cpp for C++17 and C++20)
const hasValidExtension = (fileName: string, codeLanguage: unknown) =>
  (CODE_LANGUAGE[codeLanguage as CodeLanguage]?.fileExtension ?? []).includes(getFileExtension(fileName));

const getFileKey = (folderPath: string, name: string) => (folderPath ? `${folderPath}/${name}` : name);

const mergeTestCases = (a: CodeEditorTestCases, b: CodeEditorTestCases | undefined): CodeEditorTestCases => {
  const newTestCases: CodeEditorTestCases = {};
  for (const [key, testCase] of Object.entries(a)) {
    newTestCases[key] = {
      ...testCase,
      out: b?.[key]?.out ?? testCase?.out ?? '',
      err: b?.[key]?.err ?? testCase?.err ?? '',
      log: b?.[key]?.log ?? testCase?.log ?? '',
      status: b?.[key]?.status ?? testCase?.status ?? SubmissionRunStatus.NONE,
      createdAt: b?.[key]?.createdAt ?? testCase?.createdAt ?? 0,
    };
    if (key === '*') {
      newTestCases[key].in = b?.[key]?.in ?? testCase?.in ?? '';
    }
  }

  for (const [key, testCase] of Object.entries(b ?? {})) {
    if (!newTestCases[key]) {
      newTestCases[key] = testCase;
    }
  }
  return newTestCases;
};

const mergeSources = <T,>(a: CodeEditorFiles<T>, b: CodeEditorFiles<T> | undefined): CodeEditorFiles<T> => {
  return { ...b, ...a };
};

const mergeSettings = (a: SettingsStore, b: SettingsStore | undefined): SettingsStore => ({ ...a, ...b });

const EMPTY_TEST_CASES: CodeEditorTestCases = {};

const getNewFileName = (prefix: string, suffix: string, exist: (name: string) => boolean) => {
  let newFile = `${prefix}${suffix}`;
  let i = 1;
  while (exist(newFile)) {
    newFile = `${prefix}(${i})${suffix}`;
    i++;
  }
  return newFile;
};

type SettingsStore = { lastFileName: string };

const formatSettingsStoreRecovered = (recovered: unknown): StorageType<SettingsStore> => {
  const state: StorageType<SettingsStore> = {};
  for (const [key, value] of Object.entries(recovered || {})) {
    state[key] = {
      lastFileName:
        typeof (value as { lastFileName?: string })?.lastFileName === 'string'
          ? (value as { lastFileName: string }).lastFileName
          : '',
    };
  }
  return state;
};

const formatStoreRecovered =
  <T,>(languages: UserCodeEditorProps<T>['languages']) =>
  (recovered: unknown): StorageType<CodeEditorFiles<T>> => {
    const state: StorageType<CodeEditorFiles<T>> = {};
    for (const [key, value] of Object.entries(recovered || {})) {
      state[key] = {};
      let index = 1;
      for (const [lang, source] of Object.entries(value || {})) {
        if (typeof source === 'string') {
          const name = `source-${index}.${getExtension(lang as CodeLanguage)}`;
          state[key][name] = {
            source,
            language: languages?.some(({ value }) => value === lang) ? (lang as T) : (CodeLanguage.TEXT as T),
            index,
            name,
            hidden: false,
            protected: false,
            readonly: false,
            folderPath: '',
            description: '',
            active: false,
          };
          index++;
        } else if (typeof source === 'object' && source !== null) {
          const folderPath = normalizeFolderPath(
            'folderPath' in source && typeof source?.folderPath === 'string' ? source.folderPath : '',
          );
          const baseName = normalizeFolderPath('name' in source && typeof source?.name === 'string' ? source.name : '');
          const name = state[key]?.[getFileKey(folderPath, baseName)]
            ? getNewFileName(
                baseName,
                `.${getExtension('language' in source && typeof source?.language === 'string' ? source.language : '')}`,
                (n) => !!state[key]?.[getFileKey(folderPath, n)],
              )
            : baseName;
          const fileKey = getFileKey(folderPath, name);
          state[key][fileKey] = {
            source: 'source' in source && typeof source?.source === 'string' ? source?.source : '',
            language: (('language' in source && typeof source?.language === 'string'
              ? languages?.some(({ value }) => value === source?.language)
                ? (source?.language as T)
                : (CodeLanguage.TEXT as T)
              : '') || CodeLanguage.TEXT) as T,
            index: 'index' in source && typeof source?.index === 'number' ? source?.index : 0,
            name,
            hidden: 'hidden' in source && typeof source?.hidden === 'boolean' ? source.hidden : false,
            protected: 'protected' in source && typeof source?.protected === 'boolean' ? source.protected : false,
            readonly: 'readonly' in source && typeof source?.readonly === 'boolean' ? source.readonly : false,
            folderPath,
            description: 'description' in source && typeof source?.description === 'string' ? source?.description : '',
            // keep the entry point across reloads
            active: 'active' in source && typeof source?.active === 'boolean' ? source.active : false,
          };
        }
      }
    }

    for (const [key, value] of Object.entries(state)) {
      state[key] = {};
      for (const [, file] of Object.entries(value || {})) {
        if (!file.name) {
          file.name = getNewFileName(
            'recovered',
            `.${getExtension(file.language)}`,
            (name) => !!state[key]?.[getFileKey(file.folderPath, name)],
          );
        }
        state[key][getFileKey(file.folderPath, file.name)] = file;
      }
    }

    return state;
  };

type CodeEditorSettingsStore<T> = {
  theme: Theme;
  lastLanguageUsed: T;
  tabSize: number;
  fontSize: number;
};

const formatTestCasesStoreRecover = (recovered: unknown): StorageType<CodeEditorTestCases> => {
  const state: StorageType<CodeEditorTestCases> = {};
  for (const [key, value] of Object.entries(recovered || {})) {
    state[key] = {};
    for (const [caseKey, caseValue] of Object.entries(value as object)) {
      if (caseValue?.sample === false) {
        state[key][caseKey] = {
          key: caseKey,
          in: caseValue?.in || '',
          testOut: caseValue?.testOut || '',
          withPE: caseValue?.withPE || false,
          sample: false,
          hidden: caseValue?.hidden || false,
          index: caseValue?.index ?? -1,
          createdAt: caseValue?.createdAt ?? 0,
          out: caseValue?.out || '',
          err: caseValue?.err || '',
          log: caseValue?.log || '',
          status: caseValue?.status || SubmissionRunStatus.NONE,
        };
      }
    }
  }
  return state;
};

const getNewInitialTestCases = (testCaseStoreKey: string, initialTestCases: CodeEditorTestCases) => {
  const response: StorageType<CodeEditorTestCases> = { [testCaseStoreKey]: { ...initialTestCases } };
  if (Object.keys(initialTestCases).length === 0) {
    response[testCaseStoreKey]!['*'] = {
      key: '*',
      in: '',
      testOut: '',
      withPE: false,
      sample: false,
      hidden: false,
      index: -1,
      createdAt: 0,
      out: '',
      err: '',
      log: '',
      status: SubmissionRunStatus.NONE,
    };
  }
  return response;
};

function UserCodeEditorInner<T>(props: UserCodeEditorProps<T>, ref: ForwardedRef<UserCodeEditorHandle<T>>) {
  const {
    className,
    expandPosition,
    initialTestCases = {},
    initialFileName,
    storeKey,
    languages,
    leftButtons,
    centerButtons,
    rightButtons,
    onFilesChange,
    onCurrentFileNameChange,
    onTestCasesChange,
    initialFiles,
    enableAddSampleCases,
    enableAddCustomSampleCases,
    onIsRunningChange,
    readOnly,
    onCodeRunStatusChange,
    onlyCodeEditor,
    withoutRunCodeButton,
    mermaidTheme,
    mermaidConfigJson,
    mermaidFileName,
  } = props;

  const userNickname = useUserStore((state) => state.user.nickname);
  const { addErrorNotification } = useJukiNotification();

  const editorSettingsStorageKey = getEditorSettingsStorageKey(userNickname);

  const [editorSettings, setEditorSettings] = useSaveStorage<CodeEditorSettingsStore<T>>(editorSettingsStorageKey, {
    theme: Theme.LIGHT,
    lastLanguageUsed: CodeLanguage.CPP as T,
    tabSize: 2,
    fontSize: 14,
  });

  let defaultLanguage = editorSettings.lastLanguageUsed;
  if (languages?.length && !languages.some((lang) => lang.value === defaultLanguage) && languages[0]) {
    defaultLanguage = languages[0].value;
  }
  // parents usually build `languages` with .map() on every render; key the formatter on its values instead
  const languagesKey = (languages ?? []).map(({ value }) => String(value)).join('\u0000');
  const languagesRef = useStableRef(languages);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const formatter = useMemo(() => formatStoreRecovered(languagesRef.current), [languagesKey, languagesRef]);

  // Consumers often feed what we emit through onFilesChange/onTestCasesChange straight back as
  // initialFiles/initialTestCases. Those echoes (same object reference) must not re-seed the store:
  // the parent is one render behind and would overwrite the last keystroke.
  const lastEmittedFilesRef = useRef<CodeEditorFiles<T> | undefined>(undefined);
  const seedFilesRef = useRef(initialFiles);
  if (initialFiles !== seedFilesRef.current && initialFiles !== lastEmittedFilesRef.current) {
    seedFilesRef.current = initialFiles;
  }
  const seedFiles = seedFilesRef.current;
  const [newInitialFiles] = useSyncedState<StorageType<CodeEditorFiles<T>>>(
    useMemo(() => formatter({ [storeKey]: { ...seedFiles } }), [formatter, storeKey, seedFiles]),
  );
  const [filesStore, setFilesStore] = useSaveChunkStorage<CodeEditorFiles<T>>(
    'sources',
    userNickname,
    storeKey,
    newInitialFiles,
    mergeSources,
    formatter,
  );
  const onFilesChangeRef = useStableRef(onFilesChange);
  const files: CodeEditorFiles<T> = filesStore[storeKey] || EMPTY_OBJECT;
  const filesRef = useStableRef(files);
  const notifyFilesNowRef = useRef(false);
  const flushFilesChange = useDebouncedNotification(
    files,
    (emitted) => {
      lastEmittedFilesRef.current = emitted;
      onFilesChangeRef.current?.(emitted);
    },
    notifyFilesNowRef,
  );

  // Keystrokes don't go through React state one by one: the code editor keeps the document, the latest source waits here
  // (with the document and file it belongs to) and is committed to the state after a pause, or right away before
  // anything that reads or changes the files. Typing then re-renders nothing above the code editor.
  const pendingSourceRef = useRef<{ nickname: string; storeKey: string; fileName: string; source: string } | null>(null);
  const commitTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const commitPendingSource = useCallback(() => {
    clearTimeout(commitTimeoutRef.current);
    const pending = pendingSourceRef.current;
    if (!pending) {
      return false;
    }
    pendingSourceRef.current = null;
    setFilesStore((prevState) => {
      const file = prevState[pending.storeKey]?.[pending.fileName];
      if (!file || file.source === pending.source) {
        return prevState;
      }
      return {
        ...prevState,
        [pending.storeKey]: { ...prevState[pending.storeKey], [pending.fileName]: { ...file, source: pending.source } },
      };
    });
    return true;
  }, [setFilesStore]);
  /** The files with the keystrokes not committed yet: what every reader (run, submit, copy, getFiles...) must see. */
  const getLatestFiles = useCallback((): CodeEditorFiles<T> => {
    const files = filesRef.current;
    const pending = pendingSourceRef.current;
    const file = pending ? files[pending.fileName] : undefined;
    if (!pending || pending.storeKey !== storeKey || !file) {
      return files;
    }
    return { ...files, [pending.fileName]: { ...file, source: pending.source } };
  }, [filesRef, storeKey]);
  // the page goes away (reload, close, navigation outside the app) with keystrokes still buffered: no render will
  // commit them, so they go straight to the stored document (the storage hook writes its own pending data first)
  useEffect(() => {
    const onPageHide = () => {
      const pending = pendingSourceRef.current;
      if (pending) {
        pendingSourceRef.current = null;
        patchStoredSource(pending.nickname, pending.storeKey, pending.fileName, pending.source);
      }
    };
    window.addEventListener('pagehide', onPageHide);
    return () => window.removeEventListener('pagehide', onPageHide);
  }, []);
  // leaving this document (another storeKey) or unmounting with keystrokes still buffered: the state can't take them
  // anymore, so they go straight to the stored document they belong to
  useEffect(
    () => () => {
      clearTimeout(commitTimeoutRef.current);
      const pending = pendingSourceRef.current;
      if (pending && pending.storeKey === storeKey) {
        pendingSourceRef.current = null;
        patchStoredSource(pending.nickname, pending.storeKey, pending.fileName, pending.source);
        flushFilesChange();
      }
    },
    [storeKey, flushFilesChange],
  );

  // the seed for lastFileName depends on the initial files only, so adding/renaming files doesn't re-merge the settings store
  const seedFileName =
    initialFileName ?? Object.keys(newInitialFiles[storeKey] ?? {})[0] ?? getDefaultFileName(defaultLanguage as CodeLanguage);
  const [newInitialSettings] = useSyncedState<StorageType<SettingsStore>>(
    useMemo(() => ({ [storeKey]: { lastFileName: seedFileName } }), [storeKey, seedFileName]),
  );
  const [settingsStore, setSettingsStore] = useSaveChunkStorage<SettingsStore>(
    'settings',
    userNickname,
    storeKey,
    newInitialSettings,
    mergeSettings,
    formatSettingsStoreRecovered,
  );
  const onCurrentFileNameChangeRef = useStableRef(onCurrentFileNameChange);
  const lastFileName = settingsStore[storeKey]?.lastFileName ?? seedFileName;
  // never point the editor at a file that doesn't exist (stale lastFileName after a reload or an external change)
  const fileKeys = Object.keys(files);
  const currentFileName = files[lastFileName] || fileKeys.length === 0 ? lastFileName : fileKeys[0]!;
  const currentFileNameRef = useStableRef(currentFileName);
  useEffect(() => onCurrentFileNameChangeRef.current?.(currentFileName), [currentFileName, onCurrentFileNameChangeRef]);
  const setCurrentFileName = (lastFileName: string) => {
    commitPendingSource(); // the buffered keystrokes belong to the file being left
    setSettingsStore((prevState) => ({
      ...prevState,
      [storeKey]: {
        ...prevState[storeKey],
        lastFileName,
      },
    }));

    // keep `active` (the entry point) in sync with the open file
    setFilesStore((prevState) => {
      const prevFiles = prevState[storeKey];
      if (!prevFiles || !prevFiles[lastFileName]) {
        return prevState;
      }
      let changed = false;
      const updatedFiles = Object.fromEntries(
        Object.entries(prevFiles).map(([fileName, fileData]) => {
          const active = fileName === lastFileName;
          if ((fileData.active ?? false) !== active) {
            changed = true;
            return [fileName, { ...fileData, active }];
          }
          return [fileName, fileData];
        }),
      );
      return changed ? { ...prevState, [storeKey]: updatedFiles } : prevState;
    });
  };

  const testCaseStoreKey = storeKey;
  const lastEmittedTestCasesRef = useRef<CodeEditorTestCases | undefined>(undefined);
  const seedTestCasesRef = useRef(initialTestCases);
  if (initialTestCases !== seedTestCasesRef.current && initialTestCases !== lastEmittedTestCasesRef.current) {
    seedTestCasesRef.current = initialTestCases;
  }
  const seedTestCases = seedTestCasesRef.current;
  const [newInitialTestCases] = useSyncedState<StorageType<CodeEditorTestCases>>(
    useMemo(() => getNewInitialTestCases(testCaseStoreKey, seedTestCases), [testCaseStoreKey, seedTestCases]),
  );
  const [testCasesStore, setTestCasesStore] = useSaveChunkStorage<CodeEditorTestCases>(
    'test-cases',
    userNickname,
    testCaseStoreKey,
    newInitialTestCases,
    mergeTestCases,
    formatTestCasesStoreRecover,
    serializeTestCases,
  );
  const onTestCasesChangeRef = useStableRef(onTestCasesChange);
  const testCases = testCasesStore[testCaseStoreKey] ?? EMPTY_TEST_CASES;
  const testCasesRef = useStableRef(testCases);
  const flushTestCasesChange = useDebouncedNotification(testCases, (emitted) => {
    lastEmittedTestCasesRef.current = emitted;
    onTestCasesChangeRef.current?.(emitted);
  });

  const flushChanges = useCallback(() => {
    if (commitPendingSource()) {
      notifyFilesNowRef.current = true; // the committed source arrives on the next render: notify it as soon as it does
    }
    flushFilesChange();
    flushTestCasesChange();
  }, [commitPendingSource, flushFilesChange, flushTestCasesChange]);

  const [editorTriggerFocus, setEditorTriggerFocus] = useState(0);
  const focusEditor = () => setTimeout(() => setEditorTriggerFocus((n) => n + 1), 200);
  const mdEditorRef = useRef<MdMathEditorHandle>(null);

  useImperativeHandle(
    ref,
    () => ({
      setFile: (file: CodeEditorFile<T>) => {
        setFilesStore((prevState) => {
          if (prevState[storeKey]) {
            const folderPath = normalizeFolderPath(file.folderPath);
            const fileKey = getFileKey(folderPath, file.name);
            return {
              ...prevState,
              [storeKey]: {
                ...prevState[storeKey],
                [fileKey]: {
                  ...file,
                  folderPath,
                },
              },
            };
          }
          return prevState;
        });
      },
      markdownGetSelection: () => mdEditorRef.current?.getSelectionMarkdown() ?? '',
      markdownReplaceSelectionWithMarkdown: (md: string) => mdEditorRef.current?.replaceSelectionWithMarkdown(md),
      markdownHighlightSelectionNodes: (className: string) => mdEditorRef.current?.highlightSelectionNodes(className),
      markdownClearHighlight: () => mdEditorRef.current?.clearHighlight(),
      getFiles: getLatestFiles,
      getTestCases: () => testCasesRef.current,
      getCurrentFileName: () => currentFileNameRef.current,
      flushChanges,
    }),
    [setFilesStore, storeKey, getLatestFiles, testCasesRef, currentFileNameRef, flushChanges],
  );

  const changeFileName = (
    prevState: StorageType<CodeEditorFiles<T>>,
    oldKey: string,
    newName: string,
    newFolderPath: string,
    newDescription?: string,
  ) => {
    const files = prevState[storeKey] || {};
    if (files[oldKey]) {
      const resolvedFolderPath = (newFolderPath !== undefined ? newFolderPath : files[oldKey]?.folderPath) || '';
      const newKey = getFileKey(resolvedFolderPath, newName);
      const updatedFile = {
        ...files[oldKey],
        name: newName,
        folderPath: resolvedFolderPath,
        ...(newDescription !== undefined && { description: newDescription }),
      };
      const { [oldKey]: _removed, ...newFiles } = { ...files }; // eslint-disable-line @typescript-eslint/no-unused-vars
      newFiles[newKey] = updatedFile;
      return {
        ...prevState,
        [storeKey]: newFiles,
      };
    }
    return prevState;
  };

  const onChange = ({
    source: newSourceCode,
    language: newLanguage,
    onTestCasesChange,
    theme,
    tabSize,
    fontSize,
    isRunning,
    codeRunStatus,
    newFileName,
    fileName,
    fileNameEdited,
    fileNameDeleted,
  }: CodeRunnerEditorPropertiesType<T>) => {
    const isSourceChange = typeof newSourceCode === 'string';
    // markdown is edited by MdMathEditor (controlled by `source`), not by the code editor: no buffering there
    const bufferSource = isSourceChange && files[currentFileName]?.language !== CodeLanguage.MARKDOWN;
    if (!bufferSource) {
      commitPendingSource(); // any other change (language, files, settings, run...) starts from the latest source
    }
    if (codeRunStatus) {
      if (codeRunStatus === SubmissionRunStatus.RECEIVED) {
        flushChanges(); // running is a user action outside the typing flow: consumers get the latest code now
      }
      onCodeRunStatusChange?.(codeRunStatus, { files: getLatestFiles(), currentFileName, testCases });
    }
    if (typeof isRunning === 'boolean') {
      onIsRunningChange?.(isRunning);
    }
    if (bufferSource) {
      pendingSourceRef.current = { nickname: userNickname, storeKey, fileName: currentFileName, source: newSourceCode };
      clearTimeout(commitTimeoutRef.current);
      commitTimeoutRef.current = setTimeout(commitPendingSource, SOURCE_COMMIT_DELAY);
    } else if (isSourceChange) {
      setFilesStore((prevState) => {
        if (prevState[storeKey] && prevState[storeKey][currentFileName]) {
          return {
            ...prevState,
            [storeKey]: {
              ...prevState[storeKey],
              [currentFileName]: {
                ...prevState[storeKey][currentFileName],
                source: newSourceCode,
              },
            },
          };
        }
        return prevState;
      });
      // onSourceChange?.(newSourceCode);
    }
    if (newLanguage) {
      setEditorSettings((prevState) => ({ ...prevState, lastLanguageUsed: newLanguage }));
      const typedFiles = files as CodeEditorFiles<T>;
      const currentFile = typedFiles[currentFileName];
      if (currentFile) {
        const currentFolderPath = currentFile.folderPath ?? '';
        // only rename when the extension no longer matches the language (C++17 -> C++20 keeps main.cpp)
        const newBaseName = hasValidExtension(currentFile.name, newLanguage)
          ? currentFile.name
          : getNewFileName(
              removeExtension(currentFile.name),
              `.${getExtension(newLanguage)}`,
              (name) => !!typedFiles[getFileKey(currentFolderPath, name)],
            );
        const newKey = getFileKey(currentFolderPath, newBaseName);
        setFilesStore((prevState) => {
          const prevFile = prevState[storeKey]?.[currentFileName];
          if (!prevFile) {
            return prevState;
          }
          // a file still holding a template follows the language; code the user wrote is never replaced
          const source = isTemplateSource(prevFile.source) ? getTemplate(newLanguage) : prevFile.source;
          const newState: StorageType<CodeEditorFiles<T>> = {
            ...prevState,
            [storeKey]: {
              ...prevState[storeKey],
              [currentFileName]: { ...prevFile, language: newLanguage, source },
            },
          };
          return newKey === currentFileName
            ? newState
            : changeFileName(newState, currentFileName, newBaseName, currentFolderPath);
        });
        if (newKey !== currentFileName) {
          setCurrentFileName(newKey);
        }
      }
      focusEditor();
    }
    if (onTestCasesChange) {
      setTestCasesStore((prevState) => ({
        ...prevState,
        [testCaseStoreKey]: onTestCasesChange(prevState[testCaseStoreKey] || {}),
      }));
    }
    if (theme) {
      setEditorSettings((prevState) => ({ ...prevState, theme }));
      focusEditor();
    }
    if (tabSize) {
      setEditorSettings((prevState) => ({ ...prevState, tabSize }));
      focusEditor();
    }
    if (fontSize) {
      setEditorSettings((prevState) => ({ ...prevState, fontSize }));
      focusEditor();
    }
    if (newFileName !== undefined) {
      const typedFiles = files as CodeEditorFiles<T>;
      const folderPath = normalizeFolderPath(newFileName);
      const newName = getNewFileName(
        'new',
        `.${getExtension(defaultLanguage)}`,
        (name) => !!typedFiles[getFileKey(folderPath, name)],
      );
      const newKey = getFileKey(folderPath, newName);
      const maxIndex = Object.values(typedFiles).reduce((accum, { index }) => Math.max(accum, index || 0), 0);
      setFilesStore((prevState) => {
        const prevFiles = prevState[storeKey] || {};
        if (prevFiles[newKey]) {
          return prevState;
        }
        return {
          ...prevState,
          [storeKey]: {
            ...prevFiles,
            [newKey]: {
              source: CODE_LANGUAGE[defaultLanguage as CodeLanguage]?.templateSourceCode || '',
              language: defaultLanguage,
              index: maxIndex + 1,
              name: newName,
              hidden: false,
              protected: false,
              readonly: false,
              folderPath,
              description: '',
              active: true,
            },
          },
        };
      });
      setCurrentFileName(newKey);
      focusEditor();
    }
    if (fileName) {
      setCurrentFileName(fileName);
      focusEditor();
    }
    if (typeof fileNameEdited?.[0] === 'string' && typeof fileNameEdited?.[1] === 'string') {
      const oldKey = fileNameEdited[0];
      const newName = fileNameEdited[1];
      const typedFiles = files as CodeEditorFiles<T>;
      const newFolderPath = fileNameEdited[2] !== undefined ? fileNameEdited[2] : (typedFiles[oldKey]?.folderPath ?? '');
      const newKey = getFileKey(newFolderPath, newName);
      if (typedFiles[newKey] && newKey !== oldKey) {
        addErrorNotification(<T className="tt-se">file name already exists</T>);
      } else {
        setFilesStore((prevState) => changeFileName(prevState, oldKey, newName, newFolderPath, fileNameEdited[3]));
        setCurrentFileName(newKey);
        focusEditor();
      }
    }
    if (fileNameDeleted) {
      setFilesStore((prevState) => {
        const prevFiles = prevState[storeKey] || {};
        if (!prevFiles[fileNameDeleted]) {
          return prevState;
        }
        const { [fileNameDeleted]: _removed, ...newFiles } = prevFiles; // eslint-disable-line @typescript-eslint/no-unused-vars
        return { ...prevState, [storeKey]: newFiles };
      });
      // only switch files when the open one was deleted
      if (fileNameDeleted === currentFileName) {
        const remaining = Object.keys(files).filter((key) => key !== fileNameDeleted);
        setCurrentFileName(remaining[0] ?? '');
      }
      focusEditor();
    }
  };

  return (
    <CodeRunnerEditor<T>
      onBlur={flushChanges}
      triggerFocus={editorTriggerFocus}
      files={files}
      getLatestFiles={getLatestFiles}
      currentFileName={currentFileName}
      documentScope={storeKey}
      className={className}
      theme={editorSettings.theme}
      tabSize={editorSettings.tabSize}
      fontSize={editorSettings.fontSize}
      languages={languages}
      readOnly={readOnly}
      onChange={onChange}
      leftButtons={leftButtons}
      centerButtons={centerButtons}
      rightButtons={rightButtons}
      testCases={testCases}
      expandPosition={expandPosition}
      enableAddSampleCases={enableAddSampleCases}
      enableAddCustomSampleCases={enableAddCustomSampleCases}
      onlyCodeEditor={onlyCodeEditor}
      mdEditorRef={mdEditorRef}
      withoutRunCodeButton={withoutRunCodeButton}
      mermaidTheme={mermaidTheme}
      mermaidConfigJson={mermaidConfigJson}
      mermaidFileName={mermaidFileName}
    />
  );
}

export default forwardRef(UserCodeEditorInner) as <T>(
  props: UserCodeEditorProps<T> & RefAttributes<UserCodeEditorHandle<T>>,
) => ReactElement | null;
