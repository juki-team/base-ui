import type { QuizTextSheet } from '@juki-team/commons';
import { Input, InputSelect, T, TextArea } from '../../../../../atoms';
import { MdMathEditor } from '../../../MdMathEditor';
import type { SetContentType } from '../../types';
import { BlockTitleField } from '../TitlePointsFields';

interface QuizTextSheetSectionEditorProps {
  content: QuizTextSheet;
  setContent: SetContentType<QuizTextSheet>;
  isSolvable: boolean;
}

const INPUT_TYPES: QuizTextSheet['inputType'][] = ['text', 'number', 'textarea'];

const INPUT_TYPE_LABEL: { [key in QuizTextSheet['inputType']]: string } = {
  text: 'short text',
  number: 'number',
  textarea: 'long text',
};

export const QuizTextSheetSectionEditor = ({ content, setContent, isSolvable }: QuizTextSheetSectionEditorProps) => {
  return (
    <div className="jk-col gap stretch left jk-pg-sm wh-100 br-ht jk-br-ie">
      <div className="jk-row-col gap tx-s left">
        <InputSelect
          label={<T className="tt-se">answer type</T>}
          labelPlacement="top"
          options={INPUT_TYPES.map((inputType) => ({
            value: inputType,
            label: <T className="tt-se">{INPUT_TYPE_LABEL[inputType]}</T>,
          }))}
          selectedOption={{ value: content.inputType }}
          onChange={({ value }) => setContent((prevState) => ({ ...prevState, inputType: value }))}
        />
        {isSolvable && (
          <div className="jk-row left" style={{ width: 64 }}>
            <Input
              label={<T className="tt-se">points</T>}
              labelPlacement="top"
              type="number"
              expand
              value={content.points}
              onChange={(points) => setContent((prevState) => ({ ...prevState, points }))}
            />
          </div>
        )}
      </div>
      <BlockTitleField value={content.title} onChange={(title) => setContent((prevState) => ({ ...prevState, title }))} />
      <div className="jk-col stretch">
        <T className="tt-se fw-bd">description</T>
        <MdMathEditor
          value={content.description}
          onChange={(description) => setContent((prevState) => ({ ...prevState, description }))}
          enableTextPlain
          enableIA
          enableImageUpload
        />
      </div>
      <div className="jk-col stretch left gap">
        <T className="tt-se fw-bd">expected answer</T>
        <T className="tt-se tx-s cr-tx-ht-lt">compared ignoring upper and lower case and the spaces at the ends</T>
        {content.inputType === 'textarea' ? (
          <TextArea value={content.answer} onChange={(answer) => setContent((prevState) => ({ ...prevState, answer }))} />
        ) : (
          <Input
            type={content.inputType === 'number' ? 'number' : 'text'}
            value={content.answer}
            onChange={(answer) => setContent((prevState) => ({ ...prevState, answer: `${answer ?? ''}` }))}
            expand
          />
        )}
      </div>
    </div>
  );
};
