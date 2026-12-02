import {
  CodeEditorTestCase,
  CodeEditorTestCases,
  getDataOfTestCase,
  getVerdictFromTestCase,
  mex,
  NotificationType,
  ProblemVerdict,
  SUBMISSION_RUN_STATUS,
  SubmissionRunStatus,
} from '@juki-team/commons';
import { memo, type RefObject, useMemo, useState } from 'react';
import { InputToggle, Popover, T, TextArea } from '../../../../../atoms';
import { classNames } from '../../../../../helpers';
import { useJukiNotification } from '../../../../../hooks/useJukiNotification';
import { SplitPane, TabsInline, TabsInlineBody } from '../../../../../molecules';
import { NewlineInfo } from '../../../../../molecules/InformationPopover/NewlineInfo';
import { AddIcon, CheckIcon, DeleteIcon, DraftIcon, InfoIIcon, SpinIcon } from '../../../../../server';
import { TabsType } from '../../../../../types';
import { ProblemVerdictTag } from '../../../../ProblemVerdictTag/ProblemVerdictTag';
import type { CodeRunnerEditorOnChangeType, TestCasesProps } from '../types';
import { LogInfo } from './LogInfo';

const AddCaseButton = <T,>({
  onChangeRef,
  testCasesValues,
  sample = false,
}: {
  onChangeRef: RefObject<CodeRunnerEditorOnChangeType<T> | undefined>;
  testCasesValues: CodeEditorTestCase[];
  sample?: boolean;
}) => {
  const { addNotification } = useJukiNotification();

  return (
    <div
      data-tooltip-id="jk-tooltip"
      data-tooltip-content={`add ${sample ? 'sample' : 'custom sample'} case`}
      data-tooltip-place="left"
      className="jk-button secondary small only-icon jk-br-ie"
    >
      <AddIcon
        size="small"
        onClick={() => {
          const customCases = testCasesValues.filter((testCaseValue) => !testCaseValue.sample);
          const noCustomCases = testCasesValues.filter((testCaseValue) => testCaseValue.sample);
          const cases = sample ? noCustomCases : customCases;
          if (cases.length < (sample ? 30 : 16)) {
            const key = globalThis.crypto.randomUUID();
            const index = mex(cases.map((testCaseValue) => testCaseValue.index));
            onChangeRef.current?.({
              onTestCasesChange: (testCases) => ({
                ...testCases,
                [key]: {
                  key,
                  index,
                  in: '',
                  out: '',
                  testOut: '',
                  withPE: noCustomCases?.[0]?.withPE ?? true,
                  err: '',
                  log: '',
                  hidden: false,
                  sample: sample,
                  status: SubmissionRunStatus.NONE,
                  createdAt: 0,
                },
              }),
            });
          } else {
            addNotification({ type: NotificationType.QUIET, message: <T>maximum test cases achieved</T> });
          }
        }}
      />
    </div>
  );
};

const EMPTY_TEST_CASES: CodeEditorTestCases = {};

const TestCasesCmp = <T,>(props: TestCasesProps<T>) => {
  const {
    testCases = EMPTY_TEST_CASES,
    onChangeRef,
    timeLimit,
    memoryLimit,
    direction,
    enableAddSampleCases,
    enableAddCustomSampleCases,
    readOnly = false,
  } = props;

  // `onChangeRef.current` is read at event time; render decisions use the prop so memo() stays correct
  const editable = !readOnly;
  // console below the editor (the editor split is a column): the cases go in a row of named tabs above input/output
  const horizontalCases = direction === 'column';

  const testCasesValues = useMemo(
    () =>
      Object.values(testCases).sort((a, b) =>
        a.key === '*' ? -1 : b.key === '*' ? 1 : a.sample !== b.sample ? +b.sample - +a.sample : a.index - b.index,
      ),
    [testCases],
  );
  const [selectedTestCaseKey, setTestCaseKey] = useState(testCasesValues[0]?.key || '*');
  // derived, not synced in an effect: a removed case falls back to the first one in the same render
  const testCaseKey = testCases[selectedTestCaseKey] ? selectedTestCaseKey : (testCasesValues[0]?.key ?? selectedTestCaseKey);

  const [inputTab, setInputTab] = useState('input');
  const test = testCases[testCaseKey] as CodeEditorTestCase | undefined;
  const testWithError =
    !!test &&
    (getDataOfTestCase(test, timeLimit, memoryLimit).failed ||
      !!test?.err ||
      (
        [
          SubmissionRunStatus.FAILED,
          SubmissionRunStatus.COMPILATION_ERROR,
          SubmissionRunStatus.FAILED_TEST_CASE,
        ] as SubmissionRunStatus[]
      ).includes(test.status));
  // jump to the error tab when the case starts/stops failing (adjusted during render instead of in an effect)
  const [outputTab, setOutputTab] = useState(testWithError ? 'error' : 'output');
  const [lastTestWithError, setLastTestWithError] = useState(testWithError);
  if (lastTestWithError !== testWithError) {
    setLastTestWithError(testWithError);
    setOutputTab(testWithError ? 'error' : 'output');
  }

  const isLoadingState =
    test?.status === SubmissionRunStatus.RECEIVED ||
    test?.status === SubmissionRunStatus.COMPILING ||
    test?.status === SubmissionRunStatus.RUNNING_TEST_CASES ||
    test?.status === SubmissionRunStatus.RUNNING_TEST_CASE;

  const loader = isLoadingState && (
    <div
      className="jk-overlay jk-overlay-backdrop jk-row center pn-ae"
      style={{ background: 'transparent', position: 'absolute' }}
    >
      <div className="jk-row" style={{ alignItems: 'baseline' }}>
        <T className="tt-se">{SUBMISSION_RUN_STATUS[test?.status].label}</T>&nbsp;
        <div className="dot-flashing" />
      </div>
    </div>
  );

  const outputTabs: TabsType = {};

  if (test?.testOut) {
    outputTabs['test-output'] = {
      key: 'test-output',
      header: (
        <div className="jk-row gap left nowrap">
          <T className="tt-se">expected output</T>
          {test?.withPE && <NewlineInfo text={test?.testOut || ''} />}
        </div>
      ),
      body: (
        <div className="ht-100 jk-col stretch nowrap">
          <div className="jk-pg-xsm ow-ao flex-1">
            <span className="jk-text-stdout">{test?.testOut}</span>
          </div>
        </div>
      ),
    };
  }
  outputTabs['output'] = {
    key: 'output',
    header: (
      <T
        className={classNames(
          'tt-se',
          // { 'cr-er': !!test && getDataOfTestCase(test, timeLimit, memoryLimit).failed },
        )}
      >
        your output
      </T>
    ),
    body: (
      <div className="ht-100 jk-col stretch nowrap pn-re">
        {loader}
        <div className="jk-pg-xsm ow-ao flex-1">
          <span className="jk-text-stdout">{test?.out}</span>
        </div>
      </div>
    ),
  };

  if (testWithError) {
    outputTabs['error'] = {
      key: 'error',
      header: (
        <T
          className={classNames(
            'tt-se',
            // { 'bc-er cr-we': (!!test && getDataOfTestCase(test, timeLimit, memoryLimit).failed) || !!test?.err },
          )}
        >
          error
        </T>
      ),
      body: (
        <div className="ht-100 jk-col stretch nowrap pn-re">
          {loader}
          {test && !test?.err ? (
            <div className="jk-row">
              <LogInfo testCase={test} timeLimit={timeLimit} memoryLimit={memoryLimit} />
            </div>
          ) : (
            <div className="jk-pg-xsm ow-ao flex-1">
              <span className="jk-text-stderr tx-t bc-er cr-we jk-pg-xsm">{test?.err}</span>
            </div>
          )}
        </div>
      ),
    };
  }

  const inputTabs: TabsType = {
    input: {
      key: 'input',
      header: <T className="tt-se">input</T>,
      body:
        (test?.sample ? enableAddSampleCases : enableAddCustomSampleCases) && editable ? (
          <TextArea
            style={{
              height: 'calc(100% - 4px)',
              overflow: 'auto',
              width: 'calc(100% - 4px)',
              margin: 2,
              position: 'absolute',
            }}
            wrap="off"
            className="tx-s flex-1"
            value={test?.in}
            disabled={!test}
            onChange={
              test
                ? (value) =>
                    onChangeRef?.current?.({
                      // merge over the latest state, not the rendered `test`, so run results arriving meanwhile are kept
                      onTestCasesChange: (testCases) => ({
                        ...testCases,
                        [test.key]: { ...(testCases[test.key] ?? test), in: value },
                      }),
                    })
                : undefined
            }
          />
        ) : (
          <div className="flex-1 ow-ao jk-pg-xsm">
            <span className="jk-text-stdout">{test?.in}</span>
          </div>
        ),
    },
  };

  if (test?.sample && enableAddSampleCases) {
    inputTabs['output'] = {
      key: 'output',
      header: <T className="tt-se">expected output</T>,
      body: editable ? (
        <TextArea
          style={{
            height: 'calc(100% - 4px)',
            overflow: 'auto',
            width: 'calc(100% - 4px)',
            margin: 2,
            position: 'absolute',
          }}
          wrap="off"
          className="tx-s flex-1"
          value={test?.testOut}
          onChange={(value) =>
            onChangeRef?.current?.({
              onTestCasesChange: (testCases) => ({
                ...testCases,
                [test.key]: { ...(testCases[test.key] ?? test), testOut: value },
              }),
            })
          }
        />
      ) : (
        <div className="flex-1 ow-ao jk-pg-xsm">
          <span className="jk-text-stdout">{test?.testOut}</span>
        </div>
      ),
    };
    inputTabs['settings'] = {
      key: 'settings',
      header: <T className="tt-se">settings</T>,
      body: (
        <div className="jk-col gap jk-pg-sm">
          <InputToggle
            size="small"
            checked={test?.hidden}
            leftLabel={<T className="tt-se tx-s">no hidden</T>}
            rightLabel={<T className="tt-se tx-s">hidden</T>}
            onChange={
              editable
                ? (hidden) =>
                    onChangeRef?.current?.({
                      onTestCasesChange: (testCases) => ({
                        ...testCases,
                        [test.key]: { ...(testCases[test.key] ?? test), hidden },
                      }),
                    })
                : undefined
            }
          />
          <InputToggle
            size="small"
            checked={test?.withPE}
            leftLabel={<T className="tt-se tx-s">without PE</T>}
            rightLabel={<T className="tt-se tx-s">with PE</T>}
            onChange={
              editable
                ? (withPE) =>
                    onChangeRef?.current?.({
                      onTestCasesChange: (testCases) => ({
                        ...testCases,
                        [test.key]: { ...(testCases[test.key] ?? test), withPE },
                      }),
                    })
                : undefined
            }
          />
        </div>
      ),
    };
  }

  return (
    <div
      className={classNames('jk-code-mirror-editor-test-cases stretch nowrap', {
        'jk-row': !horizontalCases,
        'jk-col': horizontalCases,
      })}
    >
      <div
        className={classNames('stretch tx-t test-cases-header', {
          'jk-col nowrap top ow-ao border-right-highlight-light': !horizontalCases,
          // tabs wrap to a second line instead of scrolling
          'jk-row left gap jk-pg-xsm border-bottom-highlight-light horizontal': horizontalCases,
        })}
      >
        {!horizontalCases && (
          <div className="jk-row ta-cr fw-bd jk-pg-xsm-tb border-bottom-highlight-light">
            <T className="tt-se" style={{ width: 48, lineHeight: 1 }}>
              test cases
            </T>
          </div>
        )}
        {testCasesValues.map((testCase) => {
          const verdict = getVerdictFromTestCase(testCase, timeLimit, memoryLimit).verdict;

          return (
            <div
              key={testCase.key}
              data-tooltip-id="jk-tooltip"
              data-tooltip-content={`${testCase.sample ? 'sample' : 'custom sample'} case`}
              data-tooltip-place="left"
              onClick={() => setTestCaseKey(testCase.key)}
              className={classNames('jk-row hoverable jk-pg-xsm space-between nowrap', {
                'bc-ht-lt': testCase.key === testCaseKey,
                'jk-br-ie test-case-tab': horizontalCases,
                selected: horizontalCases && testCase.key === testCaseKey,
              })}
              style={horizontalCases ? undefined : { minWidth: 80 }}
            >
              <div className="jk-row left nowrap">
                {horizontalCases ? (
                  // named tabs when the console is below the editor: "Sample 1", "Case 2", "Input"
                  <span className={classNames('ws-np', { 'fw-bd': testCase.key === testCaseKey })}>
                    {testCase.key === '*' ? (
                      <T className="tt-se">input</T>
                    ) : (
                      <>
                        <T className="tt-se">{testCase.sample ? 'sample' : 'case'}</T> {testCase.index + 1}
                      </>
                    )}
                  </span>
                ) : testCase.key === '*' ? (
                  <DraftIcon size="small" />
                ) : (
                  <DraftIcon
                    letter={((testCase.index + 1) % 10) + ''}
                    letterSize={12}
                    size="small"
                    className={classNames({ 'cr-io-lt': testCase.sample })}
                  />
                )}
                {(testCase.sample ? enableAddSampleCases : enableAddCustomSampleCases) && testCase.key !== '*' && (
                  <>
                    &nbsp;
                    <DeleteIcon
                      size="tiny"
                      className="clickable br-50-pc"
                      data-tooltip-id="jk-tooltip"
                      data-tooltip-content="delete case"
                      data-tooltip-place="right"
                      onClick={() => {
                        onChangeRef?.current?.({
                          onTestCasesChange: (testCases) => {
                            const newTestCases = { ...testCases };
                            delete newTestCases[testCase.key];
                            return newTestCases;
                          },
                        });
                      }}
                    />
                  </>
                )}
              </div>
              {testCase.status !== SubmissionRunStatus.NONE &&
                (!(
                  [
                    SubmissionRunStatus.EXECUTED_TEST_CASE,
                    SubmissionRunStatus.FAILED_TEST_CASE,
                    SubmissionRunStatus.COMPILATION_ERROR,
                  ] as SubmissionRunStatus[]
                ).includes(testCase.status) ? (
                  <>
                    &nbsp;
                    <SpinIcon size="tiny" />
                  </>
                ) : !!testCase.testOut ||
                  verdict === ProblemVerdict.CE ||
                  verdict === ProblemVerdict.MLE ||
                  verdict === ProblemVerdict.TLE ||
                  verdict === ProblemVerdict.RE ? (
                  <>
                    &nbsp;
                    <ProblemVerdictTag verdict={verdict} small />
                  </>
                ) : (
                  <div
                    data-tooltip-id="jk-tooltip"
                    data-tooltip-content="success executed"
                    className="cr-io-lt"
                    style={{ lineHeight: 1, padding: '2px 4px' }}
                  >
                    <CheckIcon size="tiny" filledCircle />
                  </div>
                ))}
            </div>
          );
        })}
        {/*TODO: add character inside de buttons to distinguish the buttons*/}
        {enableAddSampleCases && editable && onChangeRef && (
          <div className={classNames('jk-row', { 'jk-pg-xsm-tb border-top-highlight-light': !horizontalCases })}>
            <AddCaseButton onChangeRef={onChangeRef} testCasesValues={testCasesValues} sample />
          </div>
        )}
        {enableAddCustomSampleCases && editable && onChangeRef && (
          <div className={classNames('jk-row', { 'jk-pg-xsm-tb border-top-highlight-light': !horizontalCases })}>
            <AddCaseButton onChangeRef={onChangeRef} testCasesValues={testCasesValues} />
          </div>
        )}
      </div>
      {!enableAddSampleCases && test?.hidden ? (
        <div className="jk-row center ht-100 flex-1">
          <T className="tt-se jk-tag bc-io-lt">test input hidden</T>
        </div>
      ) : (
        <SplitPane direction={direction === 'row' ? 'column' : 'row'} className="flex-1 ow-hn">
          <div className="jk-col extend stretch nowrap">
            <TabsInline tabs={inputTabs} selectedTabKey={inputTab} onChange={setInputTab} tabButtonsClassName="tx-t" />
            <div className="flex-1 wh-100 pn-re ow-hn">
              <TabsInlineBody tabs={inputTabs} selectedTabKey={inputTab} />
            </div>
          </div>
          <div className="jk-col stretch test-cases-output-stderr">
            <TabsInline
              tabs={outputTabs}
              selectedTabKey={outputTab}
              onChange={setOutputTab}
              tabButtonsClassName="tx-t"
              extraNodesPlacement="left"
              extraNodes={[
                <div key="info">
                  <Popover
                    popoverClassName="bc-sf-hi jk-br-ie elevation-1 jk-pg-xsm"
                    content={
                      <div className="pn-re">
                        {isLoadingState && (
                          <div className="jk-row" style={{ alignItems: 'baseline' }}>
                            <T className="tt-se">{SUBMISSION_RUN_STATUS[test?.status].label}</T>&nbsp;
                            <div className="dot-flashing" />
                          </div>
                        )}
                        {!!test && !isLoadingState && test.status !== SubmissionRunStatus.NONE ? (
                          <LogInfo testCase={test} timeLimit={timeLimit} memoryLimit={memoryLimit} />
                        ) : (
                          !!test &&
                          !isLoadingState && (
                            <T className="tt-se">{test.sample ? 'unexecuted sample case' : 'unexecuted test case'}</T>
                          )
                        )}
                      </div>
                    }
                  >
                    <div
                      className={classNames('jk-row jk-pg-xsm-l', { 'cr-er-lt': testWithError, 'cr-io-lt': !testWithError })}
                    >
                      <InfoIIcon filledCircle size="tiny" />
                    </div>
                  </Popover>
                </div>,
              ]}
            />
            <div className="flex-1 wh-100 pn-re ow-hn">
              <TabsInlineBody tabs={outputTabs} selectedTabKey={outputTab} />
            </div>
          </div>
        </SplitPane>
      )}
    </div>
  );
};

// memoized: it only depends on test cases / limits / flags, so keystrokes in the code editor must not re-render it
export const TestCases = memo(TestCasesCmp) as typeof TestCasesCmp;
