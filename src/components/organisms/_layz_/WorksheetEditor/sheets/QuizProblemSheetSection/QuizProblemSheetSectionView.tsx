import {
  cleanRequest,
  CodeLanguage,
  ContentResponse,
  ProblemDataResponseDto,
  QuizProblemSheet,
  QuizProblemSubmissionDto,
  Status,
  WorksheetType,
} from '@juki-team/commons';
import { WORKSHEET_BLOCK_SCREEN_HEIGHT } from '../../../../../../constants';
import { jukiApiManager } from '../../../../../../settings';
import { T } from '../../../../../atoms';
import { authorizedRequest } from '../../../../../helpers';
import { useJukiNotification } from '../../../../../hooks/useJukiNotification';
import { ButtonLoader, FetcherLayer, FirstLoginWrapper } from '../../../../../molecules';
import { ProblemView } from '../../../../../templates/ProblemView/ProblemView';

interface RunnerSheetSectionProps {
  content: QuizProblemSheet,
  worksheetKey: string,
}

export const QuizProblemSheetSectionView = ({ content, worksheetKey }: RunnerSheetSectionProps) => {
  
  const { notifyResponse } = useJukiNotification();
  
  const validHeight = !Number.isNaN(+content.height) && +content.height > 0;
  
  return (
    <div
      className="jk-col nowrap gap wh-100"
      style={{
        // automatic: the whole screen (it was 60% of it), the statement and the editor scroll inside
        maxHeight: validHeight ? `calc(${+content.height}px + var(--gap))` : WORKSHEET_BLOCK_SCREEN_HEIGHT,
        height: validHeight ? `calc(${+content.height}px + var(--gap))` : WORKSHEET_BLOCK_SCREEN_HEIGHT,
      }}
    >
      <div
        className="jk-col nowrap stretch flex-1 gap wh-100"
        style={{
          height: '100%',
          // maxHeight: validHeight ? `calc(${+content.height}px + var(--gap))` : 'calc(var(--100VH) - 300px)',
          // height: validHeight ? `calc(${+content.height}px + var(--gap))` : 'calc(var(--100VH) * 0.6)',
        }}
      >
        <FetcherLayer<ContentResponse<ProblemDataResponseDto>>
          url={content.problemKey ? jukiApiManager.API_V2.problem.getData({ params: { key: content.problemKey } }).url : null}
        >
          {({ data }) => {
            return (
              <ProblemView<CodeLanguage>
                problem={data.content}
                infoPlacement="name"
                codeEditorStoreKey={`${worksheetKey}/${content.id}`}
                codeEditorCenterButtons={({ getCurrentFile }) => {
                  return [
                    <FirstLoginWrapper key="submit">
                      <ButtonLoader
                        size="small"
                        onClick={async setLoaderStatus => {
                          // read the code at click time: the slot isn't re-rendered on every keystroke
                          const { source = '', language = CodeLanguage.TEXT } = getCurrentFile() || {};
                          setLoaderStatus(Status.LOADING);
                          const quizProblem: QuizProblemSubmissionDto = {
                            id: content.id,
                            type: WorksheetType.QUIZ_PROBLEM,
                            language,
                            source,
                          };
                          const {
                            url,
                            ...options
                          } = jukiApiManager.API_V2.worksheet.submitQuizProblem({
                            params: { worksheetKey },
                            body: quizProblem,
                          });
                          const response = cleanRequest<ContentResponse<any>>(await authorizedRequest(url, options));
                          
                          notifyResponse(response, setLoaderStatus);
                        }}
                      >
                        <T className="tt-se">submit</T>
                      </ButtonLoader>
                    </FirstLoginWrapper>,
                  ];
                }}
              />
            );
          }}
        </FetcherLayer>
      </div>
    </div>
  );
};
