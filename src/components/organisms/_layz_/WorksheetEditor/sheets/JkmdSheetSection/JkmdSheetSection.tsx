import {
  cleanRequest,
  ContentResponse,
  isJkmdSheet,
  isStringJson,
  JkmdSheet,
  JkmdSubmissionDto,
  Status,
  WorksheetType,
} from '@juki-team/commons';
import { useRef, useState } from 'react';
import { jukiApiManager } from '../../../../../../settings';
import { InputCheckbox, T } from '../../../../../atoms';
import { authorizedRequest, classNames } from '../../../../../helpers';
import { useJukiNotification } from '../../../../../hooks/useJukiNotification';
import { useSyncedState } from '../../../../../hooks/useSyncedState';
import { ButtonLoader, FloatToolbar } from '../../../../../molecules';
import { MdMathViewer } from '../../../../MdMathViewer/MdMathViewer';
import { EditSheetModal } from '../EditSheetModal';
import { BlockEditControls } from '../BlockEditControls';
import { getActionButtons } from '../getActionButtons';
import { ResultHeader } from '../ResultHeader';
import { SheetSection } from '../types';
import { useOnSaveSheetSection } from '../useOnSaveSheetSection';
import { JkmdSheetSectionEditor } from './JkmdSheetSectionEditor';

export const JkmdSheetSection = (props: SheetSection<JkmdSheet>) => {
  const { content: initialContent, setContent: saveContent, index, chunkId, sheetLength, setSheet, worksheetKey, isSolvable, readOnly, userResults } = props;

  const { notifyResponse } = useJukiNotification();
  // edited explicitly like every block (it was always an editor: one markdown editor mounted per text block of the page
  // and the whole page updated on every keystroke); an empty block starts open so it isn't invisible
  const [edit, setEdit] = useState(() => !!saveContent && !initialContent.content.trim());
  const [modal, setModal] = useState(false);
  const [content, _setContent] = useSyncedState(initialContent);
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

  const submissions = userResults?.data?.submissions[WorksheetType.JK_MD]?.[chunkId] ?? [];
  const lastSubmission = submissions.at(-1);
  const text = content.content.trim();

  return (
    <div
      ref={sectionRef}
      className={classNames('jk-row top left nowrap stretch jk-br-ie pn-re wh-100 jk-md-sheet-section worksheet-block', { editing: edit })}
    >
      {setContent && (
        <EditSheetModal
          isOpen={modal}
          onClose={() => setModal(false)}
          content={content}
          setContent={setContent}
          isValid={(value) => isStringJson(value) && isJkmdSheet(JSON.parse(value))}
        />
      )}
      {setContent && edit ? (
        <div className="jk-col stretch wh-100 worksheet-block-editor">
          <BlockEditControls type={WorksheetType.JK_MD} edit onEdit={() => setEdit(true)} onSave={onSaveEdit} onCancel={onCancelEdit} />
          <JkmdSheetSectionEditor content={content} setContent={setContent} isSolvable={!!isSolvable} />
        </div>
      ) : (
        <div className="jk-col gap stretch jk-md-sheet-section-view wh-100 pn-re">
          <div className="jk-pg-rl wh-100 bc-sf-md">
            {isSolvable && !setSheet && text && (
              <ResultHeader
                floating
                submitted={!!lastSubmission}
                points={content.points}
                userPoints={lastSubmission?.points ?? 0}
                isResolved={!!lastSubmission?.isCompleted}
              >
                {!readOnly && (
                  <ButtonLoader
                    type="secondary"
                    size="small"
                    data-tooltip-id="jk-tooltip"
                    data-tooltip-content={lastSubmission?.read ? 'mark as unread' : 'mark as read'}
                    onClick={async (setLoaderStatus) => {
                      setLoaderStatus(Status.LOADING);
                      const jkMdSubmissionDto: JkmdSubmissionDto = {
                        type: WorksheetType.JK_MD,
                        id: content.id,
                        read: !lastSubmission?.read,
                      };
                      const { url, ...options } = jukiApiManager.API_V2.worksheet.submitJkMd({
                        params: { worksheetKey },
                        body: jkMdSubmissionDto,
                      });
                      const response = cleanRequest<ContentResponse<{}>>(await authorizedRequest(url, options));
                      await userResults?.mutate?.();
                      notifyResponse(response, setLoaderStatus);
                    }}
                    icon={<InputCheckbox checked={!!lastSubmission?.read} onChange={() => null} />}
                  >
                    <T className="tt-se">{lastSubmission?.read ? '_read' : 'unread'}</T>
                  </ButtonLoader>
                )}
              </ResultHeader>
            )}
            {!!text && <MdMathViewer source={text} />}
          </div>
        </div>
      )}
      {setContent && !edit && (
        <BlockEditControls type={WorksheetType.JK_MD} edit={false} onEdit={() => setEdit(true)} onSave={onSaveEdit} onCancel={onCancelEdit} />
      )}
      {setSheet && (
        <FloatToolbar
          actionButtons={getActionButtons({
            type: WorksheetType.JK_MD,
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
