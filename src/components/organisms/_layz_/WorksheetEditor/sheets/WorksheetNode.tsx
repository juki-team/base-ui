import {
  BodyWorksheet,
  CodeEditorSheet,
  GraphSheet,
  JkmdSheet,
  QuizOptionsSheet,
  QuizProblemSheet,
  QuizTextSheet,
  WorksheetType,
} from '@juki-team/commons';
import { Fragment } from 'react';
import { DetectRequestAnimationFrame } from '../../../../atoms/DetectRequestAnimationFrame/DetectRequestAnimationFrame';
// import 'reveal.js/dist/reveal.css';
// import 'reveal.js/dist/theme/black.css';
// import 'reveal.js/dist/theme/white.css';
import { classNames } from '../../../../helpers';
import { MdMathViewer } from '../../../MdMathViewer/MdMathViewer';
import { SetContentType, WorksheetNodeProps } from '../types';
import { AddNewChild } from './AddNewChild';
import { CodeEditorSheetSection } from './CodeEditorSheetSection';
import { GraphSheetSection } from './GraphSheetSection';
import { JkmdSheetSection } from './JkmdSheetSection';
import { QuizOptionsSheetSection } from './QuizOptionsSheetSection';
import { QuizProblemSheetSection } from './QuizProblemSheetSection';
import { QuizTextSheetSection } from './QuizTextSheetSection';
import { SheetSection } from './types';

export const WorksheetNode = (props: WorksheetNodeProps) => {
  
  const {
    sheet,
    setSheet,
    userResults,
    readOnly,
    isSolvable,
    worksheetKey,
    asSlides,
    index,
    length,
  } = props;
  
  const chunk = sheet[index];
  
  if (!chunk) {
    return null;
  }
  
  const setContent: SetContentType<BodyWorksheet> | undefined = setSheet ? (value) => {
    setSheet((sheet) => {
      const newSheet = [ ...sheet ];
      if (newSheet[index]) {
        const newContent = typeof value === 'function' ? value(newSheet[index]) : value;
        newSheet.splice(index, 1, structuredClone(newContent));
      }
      return newSheet;
    });
  } : undefined;
  
  const isNextJkmd = sheet[index + 1]?.type === WorksheetType.JK_MD;
  
  const sectionProps = {
    content: chunk,
    setContent: asSlides ? undefined : setContent,
    index,
    chunkId: chunk.id,
    sheetLength: sheet.length,
    setSheet: asSlides ? undefined : setSheet,
    worksheetKey,
    isSolvable,
    userResults,
    readOnly,
  };
  
  if (asSlides && chunk.type === WorksheetType.JK_MD) {
    return (
      <>
        <DetectRequestAnimationFrame name="WorksheetNode" />
        <MdMathViewer source={chunk.content.trim()} flatView />
      </>
    );
  }
  
  return (
    <Fragment key={chunk.id}>
      <div
        id={chunk.id}
        className={classNames('jk-row nowrap stretch top gap pn-re jk-br-ie wh-100', `${chunk.type}-chunk`, {
          editing: !!setSheet,
          'next-jkmd': isNextJkmd,
        })}
      >
        {chunk.type === WorksheetType.JK_MD && (
          <JkmdSheetSection {...sectionProps as SheetSection<JkmdSheet>} />
        )}
        {chunk.type === WorksheetType.CODE_EDITOR && (
          <CodeEditorSheetSection {...sectionProps as SheetSection<CodeEditorSheet>} />
        )}
        {/*{chunk.type === WorksheetType.LIST && (*/}
        {/*  <ListSheetSection sheet={sheet} setSheet={setSheet} actionButtons={actionButtons} />*/}
        {/*)}*/}
        {chunk.type === WorksheetType.GRAPH && (
          <GraphSheetSection {...sectionProps as SheetSection<GraphSheet>} />
        )}
        {chunk.type === WorksheetType.QUIZ_PROBLEM && (
          <QuizProblemSheetSection {...sectionProps as SheetSection<QuizProblemSheet>} />
        )}
        {chunk.type === WorksheetType.QUIZ_OPTIONS && (
          <QuizOptionsSheetSection {...sectionProps as SheetSection<QuizOptionsSheet>} />
        )}
        {chunk.type === WorksheetType.QUIZ_TEXT && (
          <QuizTextSheetSection {...sectionProps as SheetSection<QuizTextSheet>} />
        )}
      </div>
      {setSheet && !asSlides && (
        <div className="jk-row gap extend nowrap center jk-divider tiny editing" style={{ height: 0 }}>
          <AddNewChild
            index={index}
            setSheet={setSheet}
            mdSheet
            codeEditorSheet
            graphSheet
            quizProblemSheet
            quizOptionsSheetType
            quizTextSheetType
            pageDivider
            compacted
            floatToolbarPlacement={index === length - 1 ? 'top' : 'bottom'}
          />
        </div>
      )}
    </Fragment>
  );
};
