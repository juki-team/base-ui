import { isQuizProblemSheet, isStringJson, QuizProblemSheet, WorksheetType } from '@juki-team/commons';
import { useRef, useState } from 'react';
import { T } from '../../../../../atoms';
import { CheckIcon } from '../../../../../atoms/server';
import { useSyncedState } from '../../../../../hooks/useSyncedState';
import { FloatToolbar } from '../../../../../molecules';
import { ChunkTitle } from '../ChunkTitle';
import { EditSheetModal } from '../EditSheetModal';
import { BlockEditControls } from '../BlockEditControls';
import { getActionButtons } from '../getActionButtons';
import { ResultHeader } from '../ResultHeader';
import { SheetSection } from '../types';
import { useOnSaveSheetSection } from '../useOnSaveSheetSection';
import { QuizProblemSheetSectionEditor } from './QuizProblemSheetSectionEditor';
import { QuizProblemSheetSectionView } from './QuizProblemSheetSectionView';
import { classNames } from '../../../../../helpers';

export const QuizProblemSheetSection = (props: SheetSection<QuizProblemSheet>) => {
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
  } = props;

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
  const submissions = userResults?.data?.submissions[WorksheetType.QUIZ_PROBLEM]?.[chunkId] ?? [];
  const lastSubmission = submissions.at(-1);

  return (
    <div className={classNames('jk-row top left nowrap stretch jk-br-ie pn-re wh-100 worksheet-block', { editing: edit })}>
      {setContent && (
        <EditSheetModal
          isOpen={modal}
          onClose={() => setModal(false)}
          content={content}
          setContent={setContent}
          isValid={(value) => isStringJson(value) && isQuizProblemSheet(JSON.parse(value))}
        />
      )}
      {setContent && edit ? (
        <div className="jk-col stretch wh-100 worksheet-block-editor">
          <BlockEditControls type={WorksheetType.QUIZ_PROBLEM} edit onEdit={() => setEdit(true)} onSave={onSaveEdit} onCancel={onCancelEdit} />
          <QuizProblemSheetSectionEditor content={content} setContent={setContent} isSolvable={isSolvable} />
        </div>
      ) : (
        <div className="jk-col gap stretch center quiz-problem-sheet-section-view wh-100 pn-re">
          {isSolvable && !setSheet && (
            <ResultHeader
              title={<ChunkTitle content={content} />}
              submitted={!!lastSubmission}
              points={content.points}
              userPoints={lastSubmission?.points ?? 0}
              isResolved={!!lastSubmission?.isCompleted}
            >
              {!!lastSubmission?.isCompleted && (
                <>
                  <CheckIcon size="tiny" /> <T className="tt-se">resolved</T>
                </>
              )}
            </ResultHeader>
          )}
          {!(isSolvable && !setSheet) && <ChunkTitle content={content} />}
          {content.problemKey ? (
            <QuizProblemSheetSectionView content={content} worksheetKey={worksheetKey} />
          ) : (
            <div className="jk-row center">
              <T className="tt-se cr-er">problem not selected</T>
            </div>
          )}
        </div>
      )}
      {setContent && !edit && (
        <BlockEditControls type={WorksheetType.QUIZ_PROBLEM} edit={false} onEdit={() => setEdit(true)} onSave={onSaveEdit} onCancel={onCancelEdit} />
      )}
      {setSheet && (
        <FloatToolbar
          actionButtons={getActionButtons({
            type: WorksheetType.QUIZ_PROBLEM,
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
