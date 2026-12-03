import { CodeEditorSheet, isCodeEditorSheet, isStringJson, WorksheetType } from '@juki-team/commons';
import { useRef, useState } from 'react';
import { classNames } from '../../../../../helpers';
import { useSyncedState } from '../../../../../hooks/useSyncedState';
import { FloatToolbar } from '../../../../../molecules';
import { ChunkTitle } from '../ChunkTitle';
import { EditSheetModal } from '../EditSheetModal';
import { BlockEditControls } from '../BlockEditControls';
import { getActionButtons } from '../getActionButtons';
import { SheetSection } from '../types';
import { useOnSaveSheetSection } from '../useOnSaveSheetSection';
import { CodeEditorSheetSectionEditor } from './CodeEditorSheetSectionEditor';
import { CodeEditorSheetSectionView } from './CodeEditorSheetSectionView';

export const CodeEditorSheetSection = (props: SheetSection<CodeEditorSheet>) => {
  
  const {
    content: initialContent,
    setContent: saveContent,
    index,
    chunkId,
    sheetLength,
    setSheet,
    worksheetKey,
    isSolvable,
    userResults,
    readOnly,
  } = props;
  
  // edited explicitly like every block (it was always an editor: one code editor mounted per block of the page and the
  // whole page updated on every keystroke)
  const [ edit, setEdit ] = useState(false);
  const [ modal, setModal ] = useState(false);
  const [ content, _setContent ] = useSyncedState(initialContent);
  const setContent = saveContent ? _setContent : undefined;
  const sectionRef = useRef<HTMLDivElement>(null);
  const onSaveEdit = () => {
    setEdit(false);
    saveContent?.(content);
  };
  useOnSaveSheetSection(sectionRef, edit, onSaveEdit);
  const onCancelEdit = () => {
    setEdit(false);
    _setContent(initialContent);
  };
  
  return (
    <div
      ref={sectionRef}
      className={classNames('jk-row top left nowrap stretch jk-br-ie pn-re wh-100 worksheet-block', { editing: edit })}
    >
      {setContent && (
        <EditSheetModal
          isOpen={modal}
          onClose={() => setModal(false)}
          content={content}
          setContent={setContent}
          isValid={(value) => isStringJson(value) && isCodeEditorSheet(JSON.parse(value))}
        />
      )}
      {setContent && edit ? (
        <div className="jk-col stretch wh-100 worksheet-block-editor">
          <BlockEditControls type={WorksheetType.CODE_EDITOR} edit onEdit={() => setEdit(true)} onSave={onSaveEdit} onCancel={onCancelEdit} />
          <CodeEditorSheetSectionEditor
            content={content}
            setContent={setContent}
            isSolvable={isSolvable}
          />
        </div>
      ) : (
        <div className="jk-col stretch gap nowrap code-editor-sheet-section-view wh-100">
          <ChunkTitle content={content} />
          <CodeEditorSheetSectionView
            content={content}
            worksheetKey={worksheetKey}
            chunkId={chunkId}
            userResults={userResults}
            readOnly={readOnly}
            isSolvable={isSolvable}
          />
        </div>
      )}
      {setContent && !edit && (
        <BlockEditControls type={WorksheetType.CODE_EDITOR} edit={false} onEdit={() => setEdit(true)} onSave={onSaveEdit} onCancel={onCancelEdit} />
      )}
      {setSheet && (
        <FloatToolbar
          actionButtons={getActionButtons({
            type: WorksheetType.CODE_EDITOR,
            edit,
            setModal,
            index,
            sheetLength,
            setSheet,
          })}
          placement="right-end"
          outer
        />
      )}
    </div>
  );
};
