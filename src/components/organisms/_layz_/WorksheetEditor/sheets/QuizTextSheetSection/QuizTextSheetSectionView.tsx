import type { QuizTextSheet } from '@juki-team/commons';
import { Input, T, TextArea } from '../../../../../atoms';
import { MdMathViewer } from '../../../../MdMathViewer/MdMathViewer';

interface QuizTextSheetSectionViewProps {
  content: QuizTextSheet;
  response: string;
  setResponse: (response: string) => void;
  readOnly: boolean;
}

export const QuizTextSheetSectionView = ({ content, response, setResponse, readOnly }: QuizTextSheetSectionViewProps) => {
  return (
    <div className="bc-sf-md jk-br-ie jk-pg jk-col stretch gap wh-100">
      <MdMathViewer source={content.description} className="bc-ht-lt jk-pg-xsm jk-br-ie" />
      <T className="tt-se fw-bd cr-tx-ht">write your answer</T>
      {content.inputType === 'textarea' ? (
        <TextArea value={response} onChange={readOnly ? undefined : setResponse} disabled={readOnly} />
      ) : (
        <div className="jk-row left">
          <Input
            type={content.inputType === 'number' ? 'number' : 'text'}
            value={response}
            onChange={(value) => setResponse(`${value ?? ''}`)}
            disabled={readOnly}
          />
        </div>
      )}
      {/* the answer only reaches who can edit the worksheet */}
      {!!content.answer && (
        <div className="jk-row gap left tx-s cr-g3">
          <T className="tt-se">expected answer</T>: <code>{content.answer}</code>
        </div>
      )}
    </div>
  );
};
