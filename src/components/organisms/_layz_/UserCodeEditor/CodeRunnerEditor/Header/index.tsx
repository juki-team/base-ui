import { CodeLanguage, RUNNER_ACCEPTED_PROGRAMMING_LANGUAGES } from '@juki-team/commons';
import domToImage from 'dom-to-image-more';
import { memo, ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { Button, Select, T } from '../../../../../atoms';
import { downloadBlobAsFile } from '../../../../../helpers';
import { useJukiNotification } from '../../../../../hooks/useJukiNotification';
import { useKeyDown } from '../../../../../hooks/useKeyDown';
import { CodeViewer } from '../../../../../molecules';
import { FullscreenExitIcon, FullscreenIcon, MoreVertIcon } from '../../../../../server';
import type { HeaderProps } from '../types';
import { RunCodeButton } from './RunCodeButton';

const HeaderCmp = <T,>(props: HeaderProps<T>) => {
  const {
    onChangeRef,
    setShowSettings,
    leftOptions,
    centerOptions,
    rightOptions,
    onRunStart,
    expanded,
    setExpanded,
    headerRef,
    headerWidthContainer,
    currentFileName,
    language,
    hasSource,
    getFiles,
    runner,
    setRunState,
    languages,
    readOnly,
    withoutRunCodeButton,
  } = props;

  const { addQuietNotification } = useJukiNotification();

  const downloadAsText = useCallback(() => {
    const currentFile = getFiles()[currentFileName];
    if (currentFile?.source && currentFile?.name) {
      downloadBlobAsFile(currentFile.source as unknown as Blob, currentFile.name);
      addQuietNotification(<T className="tt-se">downloaded</T>);
    }
  }, [addQuietNotification, currentFileName, getFiles]);

  // The highlighted CodeViewer used to export PNGs is only mounted while exporting: rendering it
  // permanently re-highlighted the whole file on every keystroke.
  const [printSource, setPrintSource] = useState<string | null>(null);
  const printNodeRef = useRef<HTMLDivElement>(null);
  const printReadyRef = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (printSource !== null) {
      printReadyRef.current?.();
      printReadyRef.current = null;
    }
  }, [printSource]);

  const toPng = useCallback(async (sourceToPrint: string) => {
    await new Promise<void>((resolve) => {
      printReadyRef.current = resolve;
      setPrintSource(sourceToPrint);
    });
    await new Promise((resolve) => requestAnimationFrame(resolve));
    try {
      if (printNodeRef.current) {
        return await domToImage.toBlob(printNodeRef.current);
      }
    } catch (error) {
      console.error('Error al capturar imagen:', error);
    } finally {
      setPrintSource(null);
    }
    return undefined;
  }, []);

  const downloadAsPng = useCallback(async () => {
    const currentFile = getFiles()[currentFileName];
    if (currentFile?.source && currentFile?.name) {
      const blob = await toPng(currentFile.source);
      if (blob) {
        downloadBlobAsFile(blob, `${currentFile.name}.png`);
        addQuietNotification(<T className="tt-se">downloaded</T>);
      }
    }
  }, [addQuietNotification, currentFileName, getFiles, toPng]);

  const copyAsText = useCallback(async () => {
    const currentFile = getFiles()[currentFileName];
    if (currentFile?.source) {
      try {
        await navigator.clipboard.writeText(currentFile.source);
        addQuietNotification(<T className="tt-se">copied</T>);
      } catch (err) {
        console.error('Failed to copy:', err);
      }
    }
  }, [addQuietNotification, currentFileName, getFiles]);

  const copyAsPng = useCallback(async () => {
    const currentFile = getFiles()[currentFileName];
    if (!currentFile?.source) {
      return;
    }
    try {
      const blob = await toPng(currentFile.source);
      if (blob) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        addQuietNotification(<T className="tt-se">copied</T>);
      }
    } catch (err) {
      console.error('Failed to copy image:', err);
    }
  }, [addQuietNotification, currentFileName, getFiles, toPng]);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      const isMac = navigator.platform.toUpperCase().includes('MAC');
      const metaOrCtrl = isMac ? e.metaKey : e.ctrlKey;

      if (!metaOrCtrl) {
        return;
      }

      // Download as text (Ctrl+Shift+S / ⌘+Shift+S)
      if (e.shiftKey && !e.altKey && e.code === 'KeyS') {
        e.preventDefault();
        downloadAsText();
        return;
      }

      // Download as PNG (Ctrl+Alt+S / ⌘+Option+S)
      if (!e.shiftKey && e.altKey && e.code === 'KeyS') {
        e.preventDefault();
        void downloadAsPng();
        return;
      }

      // Copy as text (Ctrl+Shift+C / ⌘+Shift+C)
      if (e.shiftKey && !e.altKey && e.code === 'KeyC') {
        e.preventDefault();
        void copyAsText();
        return;
      }

      // Copy as PNG (Ctrl+Alt+C / ⌘+Option+C)
      if (!e.shiftKey && e.altKey && e.code === 'KeyC') {
        e.preventDefault();
        void copyAsPng();
      }
    },
    [downloadAsText, downloadAsPng, copyAsText, copyAsPng],
  );

  useKeyDown(handleKeyDown);

  const withRunCodeButton = !withoutRunCodeButton && RUNNER_ACCEPTED_PROGRAMMING_LANGUAGES.includes(language as CodeLanguage);
  const minWidth = runner ? 620 : 570;
  const withLabels = headerWidthContainer > minWidth;

  const moreActions = [
    {
      value: 'copy-text',
      disabled: !hasSource,
      label: <MenuLabel label="copy as text" shortcut="Ctrl+Shift+C / ⌘+Shift+C" />,
    },
    { value: 'copy-png', disabled: !hasSource, label: <MenuLabel label="copy as png" shortcut="Ctrl+Alt+C / ⌘+Option+C" /> },
    {
      value: 'download-text',
      disabled: !hasSource,
      label: <MenuLabel label="download as file" shortcut="Ctrl+Shift+S / ⌘+Shift+S" />,
    },
    {
      value: 'download-png',
      disabled: !hasSource,
      label: <MenuLabel label="download as png" shortcut="Ctrl+Alt+S / ⌘+Option+S" />,
    },
    { value: 'settings', label: <MenuLabel label="settings" /> },
  ];

  // one row: language (and the consumer's left slot) on the left; run, the consumer's actions (submit...) and one
  // "more" menu (copy, download, settings) on the right
  return (
    <div className="options-header-content jk-row nowrap gap jk-pg-xsm" ref={headerRef}>
      <div className="cr-tx-ht jk-row gap left nowrap">
        {readOnly || languages.length === 1 ? (
          <div className="jk-tag bc-io">{(languages.find((lang) => lang.value === language)?.label || language) + ''}</div>
        ) : (
          <Select
            className="languages-selector tx-s"
            options={languages.map((language) => ({
              value: language.value,
              label: (language.label || language.value) as ReactNode,
            }))}
            selectedOption={{
              value: language,
              label: (languages.find((lang) => lang.value === language)?.label || language) as ReactNode,
            }}
            onChange={({ value }) => onChangeRef?.current?.({ language: value as T })}
          />
        )}
        {leftOptions({ withLabels })}
      </div>
      <div className="flex-1" />
      <div className="jk-row gap right nowrap cr-tx-ht">
        {withRunCodeButton && (
          <RunCodeButton
            {...runner}
            onRunStart={onRunStart}
            withLabels={withLabels}
            getFiles={getFiles}
            currentFileName={currentFileName}
            onChangeRef={onChangeRef}
            setRunState={setRunState}
          />
        )}
        {centerOptions({ widthContainer: headerWidthContainer, withLabels })}
        {rightOptions({ withLabels })}
        <Select
          options={moreActions}
          selectedOption={{
            value: '',
            label: (
              <div className="jk-row" data-tooltip-id="jk-tooltip" data-tooltip-content="more actions">
                <MoreVertIcon size="small" />
              </div>
            ),
          }}
          optionsPlacement="bottom-end"
          style={{ width: 'auto' }}
          onChange={({ value }) => {
            switch (value) {
              case 'copy-text':
                void copyAsText();
                break;
              case 'copy-png':
                void copyAsPng();
                break;
              case 'download-text':
                downloadAsText();
                break;
              case 'download-png':
                void downloadAsPng();
                break;
              case 'settings':
                setShowSettings(true);
                break;
            }
          }}
        />
        {expanded !== null && (
          <Button
            data-tooltip-id="jk-tooltip"
            data-tooltip-content={!withLabels ? (expanded ? 'back' : 'expand') : ''}
            data-tooltip-place="bottom-end"
            size="small"
            type="secondary"
            onClick={() => setExpanded((prevState) => !prevState)}
            icon={expanded ? <FullscreenExitIcon /> : <FullscreenIcon />}
          >
            {withLabels && <T className="tt-se">{expanded ? 'back' : 'expand'}</T>}
          </Button>
        )}
      </div>
      {printSource !== null && (
        <div className="code-viewer-to-print bc-sf-md jk-pg jk-br-ie" ref={printNodeRef}>
          <CodeViewer code={printSource} language={language as CodeLanguage} />
        </div>
      )}
    </div>
  );
};

const MenuLabel = ({ label, shortcut }: { label: string; shortcut?: string }) => (
  <div className="jk-row gap nowrap space-between wh-100">
    <T className="tt-se tx-s ws-np">{label}</T>
    {shortcut && <span className="fw-lr tx-t cr-tx-ht ws-np">{shortcut}</span>}
  </div>
);

// memoized: its props don't change while typing (files are read through getFiles at action time)
export const Header = memo(HeaderCmp) as typeof HeaderCmp;
