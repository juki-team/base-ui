import { Children, forwardRef, PropsWithChildren } from 'react';
import { classNames } from '../../../../helpers';
import { WorksheetBodyProps } from '../types';
import { MdMath } from '../../MdMath';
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
      className={classNames('jk-col center nowrap wh-100 jk-br-ie', { 'ow-hn': !setSheet })}
      id="jk-worksheet-body"
      ref={ref}
    >
      {!!sheetPage.header.title && !setSheet && (
        // the title of the page as a heading (it was rendered as one more markdown block, plain text)
        <div className="worksheet-page-title wh-100">
          <MdMath source={sheetPage.header.title} flatView />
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
