import { GraphSheet, isStringJson, WorksheetType } from '@juki-team/commons';
import { useRef, useState } from 'react';
import { useSyncedState } from '../../../../../hooks/useSyncedState';
import { FloatToolbar } from '../../../../../molecules';
import { ChunkTitle } from '../ChunkTitle';
import { EditSheetModal } from '../EditSheetModal';
import { BlockEditControls } from '../BlockEditControls';
import { getActionButtons } from '../getActionButtons';
import { SheetSection } from '../types';
import { useOnSaveSheetSection } from '../useOnSaveSheetSection';
import { GraphSheetSectionEditor } from './GraphSheetSectionEditor';
import { GraphSheetSectionView } from './GraphSheetSectionView';
import { classNames } from '../../../../../helpers';

export const GraphSheetSection = (props: SheetSection<GraphSheet>) => {
  const { content: initialContent, setContent: saveContent, index, sheetLength, setSheet } = props;

  const [edit, setEdit] = useState(false);
  const [modal, setModal] = useState(false);
  const [content, _setContent] = useSyncedState(initialContent);
  const sectionRef = useRef<HTMLDivElement>(null);
  const onSaveEdit = () => {
    setEdit(!edit);
    saveContent?.(content);
  };
  useOnSaveSheetSection(sectionRef, edit, onSaveEdit);
  const onCancelEdit = () => {
    setEdit(false);
    _setContent(initialContent);
  };

  const setContent = saveContent ? _setContent : undefined;

  return (
    <div ref={sectionRef} className={classNames('jk-row top left nowrap stretch jk-br-ie pn-re wh-100 worksheet-block', { editing: edit })}>
      {setContent && (
        <EditSheetModal
          isOpen={modal}
          onClose={() => setModal(false)}
          content={content}
          setContent={setContent}
          isValid={(value) => isStringJson(value) /*&& isGraphSheet(JSON.parse(value))*/}
        />
      )}
      {setContent && edit ? (
        <div className="jk-col stretch wh-100 worksheet-block-editor">
          <BlockEditControls type={WorksheetType.GRAPH} edit onEdit={() => setEdit(true)} onSave={onSaveEdit} onCancel={onCancelEdit} />
          <GraphSheetSectionEditor content={content} setContent={setContent} />
        </div>
      ) : (
        <div className="jk-col stretch gap nowrap graph-sheet-section-view wh-100">
          <ChunkTitle content={content} />
          <GraphSheetSectionView content={content} />
        </div>
      )}
      {setContent && !edit && (
        <BlockEditControls type={WorksheetType.GRAPH} edit={false} onEdit={() => setEdit(true)} onSave={onSaveEdit} onCancel={onCancelEdit} />
      )}
      {setSheet && (
        <FloatToolbar
          actionButtons={getActionButtons({
            type: WorksheetType.GRAPH,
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
