import { QuizOptionsSubmissionResponseDto } from '@juki-team/commons';
import { Dispatch, PropsWithChildren, ReactNode, SetStateAction } from 'react';
import { T } from '../../../../atoms';
import { classNames } from '../../../../helpers';

interface ResultHeaderProps {
  points: number;
  userPoints: number;
  isResolved: boolean;
  submitted: boolean;
  childrenTop?: ReactNode;
}

export const ResultHeader = (props: PropsWithChildren<ResultHeaderProps>) => {
  const { isResolved, submitted, points, userPoints, children, childrenTop } = props;

  // a bar at the top right of the block (was an absolute 160px column beside every block, which took that width from
  // the content of the whole page)
  return (
    <div className="jk-row gap right nowrap result-header">
      {childrenTop}
      {!!points && (
        <div
          className={classNames('jk-row jk-tag tx-s ws-np', {
            'bc-ss cr-we': isResolved,
            'bc-sf-hi': !submitted,
            'bc-wg cr-we': userPoints > 0 && !isResolved && submitted,
            'bc-er cr-we': userPoints === 0 && !isResolved && submitted,
          })}
        >
          {+(+userPoints || 0).toFixed(2)}&nbsp;/&nbsp;{points}&nbsp;<T>{points === 1 ? 'pt' : 'pts'}</T>
        </div>
      )}
      {children}
    </div>
  );
};

interface ResultHeadersProps {
  submissions: QuizOptionsSubmissionResponseDto[];
  points: number;
  selectedIndex: number;
  setSelectedIndex: Dispatch<SetStateAction<number>>;
}

export const ResultHeaders = (props: PropsWithChildren<ResultHeadersProps>) => {
  const { points, submissions, children, selectedIndex, setSelectedIndex } = props;

  const lastSubmission = submissions.at(selectedIndex);

  return (
    <ResultHeader
      submitted={!!lastSubmission}
      points={points}
      userPoints={lastSubmission?.points ?? 0}
      isResolved={!!lastSubmission?.isCompleted}
      childrenTop={
        <div className="jk-row tx-s">
          <div
            className="jk-row jk-br-ie hoverable"
            onClick={() => {
              setSelectedIndex((prevState) => (prevState - 1 + submissions.length) % submissions.length);
            }}
          >
            ←
          </div>
          <div className="jk-row">
            {selectedIndex + 1} (
            <div
              className="jk-row jk-br-ie hoverable"
              onClick={() => {
                setSelectedIndex(submissions.length - 1);
              }}
            >
              {submissions.length}
            </div>
            )
          </div>
          <div
            className="jk-row jk-br-ie hoverable"
            onClick={() => {
              setSelectedIndex((prevState) => (prevState + 1) % submissions.length);
            }}
          >
            →
          </div>
        </div>
      }
    >
      {children}
    </ResultHeader>
  );
};
