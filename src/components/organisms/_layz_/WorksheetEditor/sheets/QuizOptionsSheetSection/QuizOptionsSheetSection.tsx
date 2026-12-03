import {
  cleanRequest,
  ContentResponse,
  isQuizOptionsSheet,
  isStringJson,
  QuizOptionsSheet,
  QuizOptionsSubmissionDto,
  Status,
  WorksheetType,
} from '@juki-team/commons';
import { useRef, useState } from 'react';
import { jukiApiManager } from '../../../../../../settings';
import { T } from '../../../../../atoms';
import { authorizedRequest, classNames } from '../../../../../helpers';

import { useJukiNotification } from '../../../../../hooks/useJukiNotification';
import { useSyncedState } from '../../../../../hooks/useSyncedState';
import { ButtonLoader, FloatToolbar } from '../../../../../molecules';
import { ChunkTitle } from '../ChunkTitle';
import { EditSheetModal } from '../EditSheetModal';
import { BlockEditControls } from '../BlockEditControls';
import { getActionButtons } from '../getActionButtons';
import { ResultHeaders } from '../ResultHeader';
import { SheetSection } from '../types';
import { useOnSaveSheetSection } from '../useOnSaveSheetSection';
import { QuizOptionsSheetSectionEditor } from './QuizOptionsSheetSectionEditor';
import { QuizOptionsSheetSectionView } from './QuizOptionsSheetSectionView';

export const QuizOptionsSheetSection = (props: SheetSection<QuizOptionsSheet>) => {
  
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
  
  const { notifyResponse } = useJukiNotification();
  const [ edit, setEdit ] = useState(false);
  const [ modal, setModal ] = useState(false);
  const [ content, _setContent ] = useSyncedState(initialContent);
  const setContent = saveContent ? _setContent : undefined;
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
  
  const submissions = userResults?.data?.submissions[WorksheetType.QUIZ_OPTIONS]?.[chunkId] ?? [];
  const [ selectedIndex, setSelectedIndex ] = useSyncedState(submissions.length - 1);
  const lastSubmission = submissions.at(selectedIndex);
  const [ checkedOptions, setCheckedOptions ] = useSyncedState<string[]>(lastSubmission?.checkedOptions ?? []);
  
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
          isValid={(value) => isStringJson(value) && isQuizOptionsSheet(JSON.parse(value))}
        />
      )}
      {setContent && edit ? (
        <div className="jk-col stretch wh-100 worksheet-block-editor">
          <BlockEditControls type={WorksheetType.QUIZ_OPTIONS} edit onEdit={() => setEdit(true)} onSave={onSaveEdit} onCancel={onCancelEdit} />
          <QuizOptionsSheetSectionEditor
            content={content}
            setContent={setContent}
            isSolvable={isSolvable}
          />
        </div>
      ) : (
        <div className="jk-col stretch gap quiz-options-sheet-section-view wh-100 pn-re">
          {isSolvable && !setSheet && (
            <ResultHeaders
              title={<ChunkTitle content={content} />}
              submissions={submissions}
              points={content.points}
              selectedIndex={selectedIndex}
              setSelectedIndex={setSelectedIndex}
            >
              {!readOnly && (
                <ButtonLoader
                  type="secondary"
                  size="small"
                  onClick={async (setLoaderStatus) => {
                    setLoaderStatus(Status.LOADING);
                    const jkMdSubmissionDto: QuizOptionsSubmissionDto = {
                      type: WorksheetType.QUIZ_OPTIONS,
                      id: content.id,
                      checkedOptions,
                    };
                    const { url, ...options } = jukiApiManager.API_V2.worksheet.submitQuizOptions({
                      params: { worksheetKey },
                      body: jkMdSubmissionDto,
                    });
                    const response = cleanRequest<ContentResponse<{}>>(await authorizedRequest(url, options));
                    await userResults?.mutate?.();
                    notifyResponse(response, setLoaderStatus);
                  }}
                >
                  <T className="tt-se">save</T>
                </ButtonLoader>
              )}
            </ResultHeaders>
          )}
          {!(isSolvable && !setSheet) && <ChunkTitle content={content} />}
          <QuizOptionsSheetSectionView
            content={content}
            checkedOptions={checkedOptions}
            setCheckedOptions={setCheckedOptions}
            readOnly={readOnly}
          />
        </div>
      )}
      {setContent && !edit && (
        <BlockEditControls type={WorksheetType.QUIZ_OPTIONS} edit={false} onEdit={() => setEdit(true)} onSave={onSaveEdit} onCancel={onCancelEdit} />
      )}
      {setSheet && (
        <FloatToolbar
          actionButtons={getActionButtons({
            type: WorksheetType.QUIZ_OPTIONS,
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
