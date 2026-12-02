import {
  CODE_LANGUAGE,
  CodeLanguage,
  ONE_SECOND,
  ProfileSetting,
  RUNNER_ACCEPTED_PROGRAMMING_LANGUAGES,
} from '@juki-team/commons';
import { ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CODE_EDITOR_PROGRAMMING_LANGUAGES } from '../../../../../constants';
import { usePageStore } from '../../../../../stores/page/usePageStore';
import { useUserStore } from '../../../../../stores/user/useUserStore';
import { Button, Portal, T } from '../../../../atoms';
import { classNames } from '../../../../helpers';
import { useStableRef } from '../../../../hooks/useStableRef';
import { SplitPane } from '../../../../molecules';
import type { EditorStateCache } from '../../../../molecules/_lazy_/CodeEditor/types';
import MdMathEditor from '../../MdMathEditor/MdMathEditor';
import { FileTreePanel } from './FileTreePanel/FileTreePanel';
import type { FileTreeFiles } from './FileTreePanel/types';
import { FirstPane } from './FirstPane';
import { MdxRenderer } from './MdxViewer/MdxRenderer';
import { MermaidViewer } from './MermaidViewer/MermaidViewer';
import { TestCases } from './TestCases';
import { CodeRunnerEditorProps, Runner } from './types';

let defaultLanguages: { value: unknown; label: ReactNode }[] | undefined;
const getDefaultLanguages = <T,>() =>
  (defaultLanguages ??= CODE_EDITOR_PROGRAMMING_LANGUAGES.map((lang) => ({
    value: lang,
    label: (CODE_LANGUAGE[lang]?.label || lang) as ReactNode,
  }))) as { value: T; label: ReactNode }[];

export function CodeRunnerEditor<T>(props: CodeRunnerEditorProps<T>) {
  const {
    readOnly,
    languages: _languages,
    onChange: _onChange,
    leftButtons,
    centerButtons,
    rightButtons,
    testCases,
    tabSize = 4,
    fontSize = 14,
    timeLimit = ONE_SECOND,
    memoryLimit = 1048576, // 1GB
    expandPosition,
    className,
    enableAddCustomSampleCases,
    enableAddSampleCases,
    onlyCodeEditor,
    files,
    getLatestFiles,
    currentFileName,
    documentScope = '',
    triggerFocus,
    mdEditorRef,
    withoutRunCodeButton,
    mermaidTheme,
    mermaidConfigJson,
    mermaidFileName,
    onBlur,
  } = props;

  const { source = '', language = CodeLanguage.TEXT as T } = files?.[currentFileName] ?? {};

  // Per-document CodeMirror states (undo history, selection, scroll). Owned here, above the pane that
  // gets remounted when toggling fullscreen, so the editor comes back exactly as it was.
  const editorStateCache = useRef<EditorStateCache>(new Map()).current;
  const getDocumentKey = (fileName: string) => `${documentScope}\u0000${fileName}`;
  const documentKey = getDocumentKey(currentFileName);

  // consumers usually build `languages` with .map() on every render; keep one stable reference per set of values
  const languagesKey = (_languages ?? []).map(({ value }) => String(value)).join('\u0000');
  const languagesRef = useStableRef(_languages);
  const languages = useMemo(
    () => languagesRef.current ?? getDefaultLanguages<T>(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [languagesKey, languagesRef],
  );

  // the file tree only needs metadata: a new object only when a file is added/removed/renamed/moved
  const treeSignature = Object.entries(files)
    .map(
      ([key, { name, folderPath, index, description }]) =>
        `${key}\u0001${name}\u0001${folderPath}\u0001${index}\u0001${description ?? ''}`,
    )
    .join('\u0002');
  const treeFiles = useMemo<FileTreeFiles>(
    () =>
      Object.fromEntries(
        Object.entries(files).map(([key, { name, folderPath, index, description }]) => [
          key,
          { name, folderPath, index, description },
        ]),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [treeSignature],
  );
  // A rename (also the one of a language change) replaces one key by another with the same source: the document is the
  // same, so its editor state moves to the new key. Done during render because the editor swaps documents in its effects,
  // which run before the ones of this component.
  const previousDocumentRef = useRef({ documentScope, files, currentFileName });
  const previousDocument = previousDocumentRef.current;
  if (previousDocument.files !== files && previousDocument.documentScope === documentScope) {
    const removed = Object.keys(previousDocument.files).filter((key) => !files[key]);
    const added = Object.keys(files).filter((key) => !previousDocument.files[key]);
    const [oldName] = removed;
    const [newName] = added;
    if (
      removed.length === 1 &&
      added.length === 1 &&
      oldName !== undefined &&
      newName !== undefined &&
      previousDocument.files[oldName]?.source === files[newName]?.source
    ) {
      const oldKey = getDocumentKey(oldName);
      const newKey = getDocumentKey(newName);
      const cached = editorStateCache.get(oldKey);
      if (cached) {
        editorStateCache.set(newKey, cached);
        editorStateCache.delete(oldKey);
      }
      if (oldName === previousDocument.currentFileName) {
        (editorStateCache.renames ??= new Map()).set(oldKey, newKey);
      }
    }
  }
  previousDocumentRef.current = { documentScope, files, currentFileName };

  // drop cached states of deleted files (a re-created file must not inherit the old undo history)
  useEffect(() => {
    const liveKeys = new Set(Object.keys(treeFiles).map(getDocumentKey));
    for (const key of Array.from(editorStateCache.keys())) {
      if (!liveKeys.has(key)) {
        editorStateCache.delete(key);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [treeFiles, documentScope]);

  const onChangeRef = useStableRef(readOnly ? undefined : _onChange);

  // header + button slots read the files lazily, so typing doesn't re-render them; through getLatestFiles when given,
  // which adds the keystrokes the parent hasn't committed yet (run, submit, copy... must see them)
  const filesRef = useStableRef(files);
  const getLatestFilesRef = useStableRef(getLatestFiles);
  const getFiles = useCallback(() => getLatestFilesRef.current?.() ?? filesRef.current, [filesRef, getLatestFilesRef]);
  const hasSource = source.length > 0;

  const preferredTheme = useUserStore((state) => state.user.settings[ProfileSetting.THEME]);

  // console (test cases) below the editor by default, like the mockups: the code keeps the full width
  const [direction, setDirection] = useState<'row' | 'column'>('column');
  const [expanded, setExpanded] = useState(false);

  const isSmallScreen = usePageStore((store) => store.viewPort.isSmallScreen);

  const isRunnerLanguage = RUNNER_ACCEPTED_PROGRAMMING_LANGUAGES.includes(language as CodeLanguage);
  // the test cases don't depend on the source: kept apart so typing doesn't rebuild them
  const testCasesChild = useMemo(
    () =>
      isRunnerLanguage ? (
        <TestCases
          testCases={testCases}
          timeLimit={timeLimit}
          memoryLimit={memoryLimit}
          onChangeRef={onChangeRef}
          direction={direction}
          enableAddSampleCases={readOnly ? false : !!enableAddSampleCases}
          enableAddCustomSampleCases={readOnly ? false : !!enableAddCustomSampleCases}
          readOnly={!!readOnly}
        />
      ) : null,
    [
      isRunnerLanguage,
      testCases,
      timeLimit,
      memoryLimit,
      onChangeRef,
      direction,
      readOnly,
      enableAddSampleCases,
      enableAddCustomSampleCases,
    ],
  );
  // previews of the source (mermaid, mdx, markdown): these do follow every keystroke
  const sourcePreviewChild = useMemo(() => {
    if (isRunnerLanguage) {
      return null;
    }
    if (language === CodeLanguage.MERMAID) {
      return (
        <MermaidViewer source={source} mermaidTheme={mermaidTheme} configJson={mermaidConfigJson} fileName={mermaidFileName} />
      );
    }
    if (language === CodeLanguage.MDX) {
      return (
        <div className="ht-100 wh-100 ow-ao jk-pg-xsm">
          <MdxRenderer source={source} />
        </div>
      );
    }
    if (language === CodeLanguage.MARKDOWN) {
      return (
        <MdMathEditor
          ref={mdEditorRef}
          className="ow-ao ht-100"
          value={source}
          onChange={(source) => onChangeRef?.current?.({ source })}
        />
      );
    }

    return null;
  }, [isRunnerLanguage, source, language, onChangeRef, mdEditorRef, mermaidTheme, mermaidConfigJson, mermaidFileName]);
  const secondChild = testCasesChild ?? sourcePreviewChild;

  const hasSecondPane = secondChild != null;
  const onlyFirstPane = onlyCodeEditor || !hasSecondPane;
  const runner: Omit<Runner, 'id' | 'isRunning'> = useMemo(
    () => ({
      testCases: testCases || {},
      timeLimit,
      memoryLimit,
      enableAddSampleCases: !!enableAddSampleCases,
      enableAddCustomSampleCases: !!enableAddCustomSampleCases,
    }),
    [enableAddCustomSampleCases, enableAddSampleCases, memoryLimit, testCases, timeLimit],
  );
  const firstChild = useMemo(
    () => (
      <FirstPane
        {...{
          preferredTheme,
          language,
          readOnly,
          source,
          tabSize,
          fontSize,
          languages,
          onlyFirstPane,
          triggerFocus,
          setExpanded,
          getFiles,
          hasSource,
          currentFileName,
          leftButtons,
          centerButtons,
          rightButtons,
          onChangeRef,
          runner,
          expandPosition,
          expanded,
          withoutRunCodeButton,
          documentKey,
          editorStateCache,
        }}
      />
    ),
    [
      preferredTheme,
      language,
      readOnly,
      source,
      tabSize,
      fontSize,
      languages,
      onlyFirstPane,
      triggerFocus,
      getFiles,
      hasSource,
      currentFileName,
      leftButtons,
      centerButtons,
      rightButtons,
      onChangeRef,
      runner,
      expandPosition,
      expanded,
      withoutRunCodeButton,
      documentKey,
      editorStateCache,
    ],
  );

  const closableSecondPane = useMemo(
    () => (hasSecondPane ? { align: 'right' as const, expandLabel: <T className="label tx-t">test cases</T> } : undefined),
    [hasSecondPane],
  );

  const closableFirstPane = useMemo(
    () =>
      hasSecondPane && isSmallScreen
        ? { align: 'right' as const, expandLabel: <T className="label tx-t">code editor</T> }
        : undefined,
    [hasSecondPane, isSmallScreen],
  );

  const body = (
    <div
      className={classNames(
        'jk-code-mirror-editor-layout jk-br-ie jk-col nowrap stretch bc-sf-md ht-100 wh-100 pn-re',
        { 'elevation-1': expanded },
        className,
      )}
      style={{ overflow: expanded ? 'hidden' : undefined }}
      onBlur={
        onBlur
          ? (event) => {
              // only when the focus leaves the editor, not when it moves inside it (code -> file tree...)
              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                onBlur();
              }
            }
          : undefined
      }
    >
      <div className="flex-1 ow-hn jk-row nowrap stretch">
        <FileTreePanel
          files={treeFiles}
          currentFileName={currentFileName}
          onChangeRef={onChangeRef}
          readOnly={readOnly}
        />
        {/* flex instead of measuring the file tree: min-width 0 lets the editor shrink next to it */}
        <div className="jk-row transition-width flex-1" style={{ minWidth: 0 }}>
          {Object.keys(files).length === 0 ? (
            <div className="jk-col gap jk-pg">
              <T className="tt-se">there are no files in the editor, create a new file to start using the editor</T>
              <Button type="secondary" onClick={() => onChangeRef.current?.({ newFileName: '' })}>
                <T className="tt-se">create a new file</T>
              </Button>
            </div>
          ) : onlyFirstPane ? (
            firstChild
          ) : (
            <SplitPane
              direction={direction}
              minSize={80}
              onlyFirstPane={!hasSecondPane}
              closableSecondPane={closableSecondPane}
              closableFirstPane={closableFirstPane}
              toggleable
              onChangeDirection={setDirection}
              onePanelAtATime={isSmallScreen}
              className="ht-100"
            >
              {firstChild}
              {secondChild}
            </SplitPane>
          )}
        </div>
      </div>
    </div>
  );

  if (expanded) {
    return (
      <Portal>
        <div className="jk-overlay jk-overlay-backdrop">
          <div style={{ position: 'absolute', ...expandPosition }}>{body}</div>
        </div>
      </Portal>
    );
  }

  return body;
}
