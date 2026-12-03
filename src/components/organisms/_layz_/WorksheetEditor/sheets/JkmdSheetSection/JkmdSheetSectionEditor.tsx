import { JkmdSheet } from '@juki-team/commons';
import { MdMathEditor } from '../../../MdMathEditor';
import { SetContentType } from '../../types';
import { TitlePointsFields } from '../TitlePointsFields';

interface JkmdSheetSectionProps {
  content: JkmdSheet;
  setContent: SetContentType<JkmdSheet>;
  isSolvable: boolean;
}

export const JkmdSheetSectionEditor = ({ content, setContent, isSolvable }: JkmdSheetSectionProps) => {
  return (
    <div className="jk-col left gap wh-100 jk-pg-sm tx-s">
      <TitlePointsFields content={content} setContent={setContent} isSolvable={isSolvable} withTitle={false} />
      <div className="flex-1 jk-md-math-editor-expanded wh-100">
        <MdMathEditor
          informationButton
          value={content.content}
          onChange={(content) => setContent((prevState) => ({ ...prevState, content }))}
          enableTextPlain
          enableIA
          enableImageUpload
        />
      </div>
    </div>
  );
};
