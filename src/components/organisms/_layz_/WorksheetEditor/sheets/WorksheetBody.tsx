import { Children, forwardRef, PropsWithChildren } from 'react';
import { classNames } from '../../../../helpers';
import { WorksheetBodyProps } from '../types';
import { AddNewChild } from './AddNewChild';
import { WorksheetNode } from './WorksheetNode';

export const WorksheetBody = forwardRef<HTMLDivElement, PropsWithChildren<WorksheetBodyProps>>(function Cmp(props, ref) {
  
  const {
    sheetPage,
    setSheet,
    userResults,
    readOnly,
    isSolvable,
    worksheetKey,
    children,
    asSlides,
  } = props;
  
  return (
    <div
      // gap: every block is a card of its own, separated like the page title (touching cards left a notch at their corners)
      className={classNames('jk-col center nowrap wh-100 jk-br-ie', { 'ow-hn': !setSheet, gap: !setSheet })}
      id="jk-worksheet-body"
      ref={ref}
    >
      {!!sheetPage.header.title && !setSheet && (
        // the title of the page as a heading (it was rendered as one more markdown block, plain text)
        <div className="worksheet-page-title wh-100">
          {sheetPage.header.title}
        </div>
      )}
      {Children.toArray(sheetPage.content.map((chunk, index) => (
        <WorksheetNode
          key={chunk.id}
          sheet={sheetPage.content}
          setSheet={setSheet}
          userResults={userResults}
          readOnly={readOnly}
          isSolvable={isSolvable}
          worksheetKey={worksheetKey}
          asSlides={asSlides}
          index={index}
          length={sheetPage.content.length}
        />
      )))}
      {!sheetPage.content.length && setSheet && (
        <div className="jk-row gap extend nowrap center jk-divider tiny">
          <AddNewChild
            index={0}
            setSheet={setSheet}
            mdSheet
            codeEditorSheet
            graphSheet
            quizProblemSheet
            quizOptionsSheetType
            quizTextSheetType
            pageDivider
            compacted
            floatToolbarPlacement="bottom"
          />
        </div>
      )}
      {children}
    </div>
  );
});
