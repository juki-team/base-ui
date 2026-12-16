import { type CodeEditorTestCases, type ProblemDataResponseDto, ProblemType, SubmissionRunStatus } from '@juki-team/commons';
import { ReactNode } from 'react';
import { useJudge } from '../../../hooks/useJudge';
import { UserCodeEditor } from '../../../organisms/_layz_/UserCodeEditor';
import type { CodeEditorExpandPositionType, UserCodeEditorProps } from '../../../organisms/types';

interface ProblemCodeEditorProps<T> {
  problem: ProblemDataResponseDto,
  codeEditorLeftButtons?: UserCodeEditorProps<T>['leftButtons'],
  codeEditorCenterButtons?: UserCodeEditorProps<T>['centerButtons'],
  codeEditorRightButtons?: UserCodeEditorProps<T>['rightButtons'],
  codeEditorStoreKey: string,
  expandPosition?: CodeEditorExpandPositionType,
  languages?: { value: T, label: ReactNode }[],
}

export const ProblemCodeEditor = <T, >(props: ProblemCodeEditorProps<T>) => {
  
  const {
    problem,
    codeEditorLeftButtons,
    codeEditorCenterButtons,
    codeEditorRightButtons,
    codeEditorStoreKey,
    expandPosition,
    languages: validLanguages,
  } = props;
  
  const initialTestCases: CodeEditorTestCases = {};
  problem.statement.sampleCases?.forEach((sample, index) => {
    const key = 'sample-' + index;
    initialTestCases[key] = {
      key,
      log: '',
      sample: true,
      status: SubmissionRunStatus.NONE,
      err: '',
      out: '',
      index,
      in: sample.input,
      withPE: problem.settings.withPE,
      testOut: sample.output,
      hidden: false,
      createdAt: 0,
    };
  });
  
  // an interactive problem needs its interactor, which the IDE can't run yet: only the editor, to submit
  const withoutRunCode = problem.judge.isExternal || problem.settings.type === ProblemType.INTERACTIVE;

  const { languages } = useJudge<T>({
    key: problem.judge.key,
    isExternal: problem.judge.isExternal,
  }, validLanguages || []);
  
  return (
    <UserCodeEditor<T>
      languages={languages}
      storeKey={codeEditorStoreKey}
      leftButtons={codeEditorLeftButtons}
      centerButtons={codeEditorCenterButtons}
      rightButtons={codeEditorRightButtons}
      initialTestCases={!withoutRunCode
        ? initialTestCases
        : undefined}
      enableAddCustomSampleCases={!withoutRunCode}
      expandPosition={expandPosition}
      withoutRunCodeButton={withoutRunCode}
      onlyCodeEditor={withoutRunCode}
    />
  );
};
