import type { QuizOptionsSubmissionResponseDto, QuizTextSubmissionResponseDto } from '@juki-team/commons';
import { Dispatch, PropsWithChildren, ReactNode, SetStateAction } from 'react';
import { T } from '../../../../atoms';
import { classNames } from '../../../../helpers';

interface ResultHeaderProps {
  points: number;
  userPoints: number;
  isResolved: boolean;
  submitted: boolean;
  childrenTop?: ReactNode;
  /** the title of the block, on the left of the same row (so points and status don't sit on a line of their own) */
  title?: ReactNode;
  /** floated at the top right of the block's content (the text wraps around it) instead of a row of its own */
  floating?: boolean;
}

export const ResultHeader = (props: PropsWithChildren<ResultHeaderProps>) => {
  const { isResolved, submitted, points, userPoints, children, childrenTop, title, floating } = props;

  // a bar at the top right of the block (was an absolute 160px column beside every block, which took that width from
  // the content of the whole page)
  return (
    <div className={classNames('jk-row gap right nowrap result-header', { floating: !!floating })}>
      {title && <div className="flex-1 result-header-title">{title}</div>}
      {childrenTop}
      {!!points && (
        <div
          className={classNames('jk-row jk-tag tx-s ws-np result-header-points', {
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
  title?: ReactNode;
  submissions: (QuizOptionsSubmissionResponseDto | QuizTextSubmissionResponseDto)[];
  points: number;
  selectedIndex: number;
  setSelectedIndex: Dispatch<SetStateAction<number>>;
}

export const ResultHeaders = (props: PropsWithChildren<ResultHeadersProps>) => {
  const { points, submissions, children, selectedIndex, setSelectedIndex, title } = props;

  const lastSubmission = submissions.at(selectedIndex);

  return (
    <ResultHeader
      title={title}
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
