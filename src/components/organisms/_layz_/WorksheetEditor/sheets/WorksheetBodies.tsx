import {
  type BodyWorksheet,
  isCodeEditorSheet,
  isJkmdSheet,
  isQuizOptionsSheet,
  isQuizProblemSheet,
  isStringJson,
  NEW_PAGE_SHEET,
  type NewPageSheet,
  WorksheetType,
} from '@juki-team/commons';
import { useCallback, useRef, useState } from 'react';
import { QueryParamKey } from '../../../../../enums';
import { Button, Input, T } from '../../../../atoms';
import { DeleteIcon, SettingsIcon } from '../../../../atoms/server';
import { classNames } from '../../../../helpers';
import { NotUndefined } from '../../../../types';
import type { WorksheetBodiesProps, WorksheetBodyProps } from '../types';
import { EditSheetModal } from './EditSheetModal';
import { WorksheetBody } from './WorksheetBody';

export const WorksheetBodies = (props: WorksheetBodiesProps) => {
  
  const {
    sheetsInPages,
    isEditor,
    setSheets,
    userResults,
    isSolvable,
    worksheetKey,
    page,
    onPageChange,
    lastPageChildren,
    renderNextPage,
    readOnly,
  } = props;
  
  const containerRef = useRef<HTMLDivElement>(null);
  const [ modal, setModal ] = useState(false);
  const setPageSheets = useCallback((newPageHeader: NewPageSheet | null, newPageSheetContent: BodyWorksheet[]) => {
    const newSheetsInPages = [ ...sheetsInPages ];
    newSheetsInPages[page - 1] = {
      header: newPageHeader ?? newSheetsInPages[page - 1]?.header ?? NEW_PAGE_SHEET(),
      content: newPageSheetContent,
    };
    const newSheets = [];
    for (const { header, content } of newSheetsInPages) {
      newSheets.push(header, ...content);
    }
    setSheets?.(newSheets);
  }, [ page, setSheets, sheetsInPages ]);
  
  const setSheet: NotUndefined<WorksheetBodyProps['setSheet']> = useCallback((value) => {
    const newPageSheetContent = typeof value === 'function' ? value(sheetsInPages[page - 1]?.content ?? []) : value;
    setPageSheets(null, newPageSheetContent);
  }, [ page, setPageSheets, sheetsInPages ]);
  
  const pages = sheetsInPages.length;
  
  const sheetPage = sheetsInPages[page - 1];
  if (!sheetPage) {
    return null;
  }
  
  return (
    <div
      className={classNames('jk-col gap nowrap top stretch extend worksheet-bodies wh-100', {
        'is-solvable': isSolvable,
        // a judge problem (statement + code editor side by side) doesn't fit in the reading width of the text pages
        // by type, not isQuizProblemSheet: that guard also requires `problemJudge`, which the viewer's sheets don't carry
        'has-problem': sheetPage.content.some(({ type }) => type === WorksheetType.QUIZ_PROBLEM),
      })}
    >
      {setSheets && (
        // the page title in the editor: a card like the blocks, label on top, the title in heading size, actions on the right
        <div className="jk-col stretch bc-sf-md jk-br-ie jk-pg-sm worksheet-editor-page-title" key={`${page}`}>
          <T className="tt-se tx-s cr-g3">page title</T>
          <div className="jk-row gap nowrap">
            {/* the page title is a label (table of contents, breadcrumbs, summary), not markdown: a plain input */}
            <div className="flex-1 worksheet-editor-page-title-input" style={{ minWidth: 0 }}>
              <Input
                value={sheetPage.header.title}
                onChange={(title) => {
                  setPageSheets({ ...sheetPage.header, title }, sheetPage.content);
                }}
                expand
              />
            </div>
          <Button
            data-tooltip-id="jk-tooltip"
            data-tooltip-content="remove page divider"
            icon={<DeleteIcon />}
            onClick={() => {
              const newSheetsInPages = [ ...sheetsInPages ];
              const newSheets = [];
              if (page === pages) {
                let i = 0;
                for (const { header, content } of newSheetsInPages) {
                  if (i !== page - 1) {
                    newSheets.push(header);
                  }
                  newSheets.push(...content);
                  i++;
                }
                setSheets(newSheets);
              } else {
                let i = 0;
                let contentDeleted = null;
                for (const { header, content } of newSheetsInPages) {
                  if (i === page - 1) {
                    contentDeleted = content;
                  } else {
                    newSheets.push(header);
                    if (contentDeleted !== null) {
                      newSheets.push(...contentDeleted);
                      contentDeleted = null;
                    }
                    newSheets.push(...content);
                  }
                  i++;
                }
                setSheets(newSheets);
              }
              if (page > 1 && page === pages) {
                onPageChange(
                  Math.max(page, 1),
                  1,
                  { name: QueryParamKey.PAGE_FOCUS, value: 'jk-worksheet-viewer-container' },
                );
              }
            }}
            disabled={pages <= 1}
          />
          <Button
            icon={<SettingsIcon size="small" />}
            onClick={() => setModal(true)}
          >
          
          </Button>
          </div>
        </div>
      )}
      {setSheets && (
        <EditSheetModal<BodyWorksheet[]>
          isOpen={modal}
          onClose={() => setModal(false)}
          content={sheetPage.content}
          setContent={setSheet}
          isValid={(value) => {
            if (isStringJson(value)) {
              const values = JSON.parse(value);
              if (Array.isArray(values)) {
                return values.every(value => isCodeEditorSheet(value) || isJkmdSheet(value) || isQuizOptionsSheet(value) || isQuizProblemSheet(value));
              }
            }
            return false;
          }}
        />
      )}
      <WorksheetBody
        sheetPage={sheetPage}
        setSheet={setSheets ? setSheet : undefined}
        userResults={userResults}
        readOnly={!!readOnly}
        isSolvable={isSolvable}
        isEditor={isEditor}
        worksheetKey={worksheetKey}
        ref={containerRef}
      >
      </WorksheetBody>
      {page < pages ? (renderNextPage ? renderNextPage({
        nextPage: page + 1,
        goToNextPage: () => onPageChange(
          page + 1,
          1,
          { name: QueryParamKey.PAGE_FOCUS, value: 'jk-worksheet-viewer-container' },
        ),
      }) : (
        <Button
          className="next-button"
          type="secondary"
          onClick={() => onPageChange(
            page + 1,
            1,
            { name: QueryParamKey.PAGE_FOCUS, value: 'jk-worksheet-viewer-container' },
          )}
          expand
        >
          <T className="tt-se">next page</T>
        </Button>
      )) : lastPageChildren}
    </div>
  );
};
