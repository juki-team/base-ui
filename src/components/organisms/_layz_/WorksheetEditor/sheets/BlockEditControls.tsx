import { WorksheetType } from '@juki-team/commons';
import { Button, T } from '../../../../atoms';
import { CloseIcon, EditIcon, SaveIcon } from '../../../../atoms/server';
import { LOGO_WORKSHEET_TYPE } from './logos';

interface BlockEditControlsProps {
  type: WorksheetType;
  edit: boolean;
  onEdit: () => void;
  onSave: () => void;
  onCancel: () => void;
}

/**
 * How every block of the worksheet editor is edited: an explicit "edit" button, shown on hover at the top right of the
 * block (it was a double click, which nothing hinted at), and while editing a header with the block type and save /
 * cancel. Only the block being edited mounts its editors.
 */
export const BlockEditControls = ({ type, edit, onEdit, onSave, onCancel }: BlockEditControlsProps) => {
  if (!edit) {
    return (
      <div className="worksheet-block-edit-button">
        <Button size="small" type="secondary" icon={<EditIcon />} onClick={onEdit}>
          <T className="tt-se">edit</T>
        </Button>
      </div>
    );
  }
  const logo = LOGO_WORKSHEET_TYPE('small')[type];
  return (
    <div className="jk-row gap nowrap space-between wh-100 worksheet-block-edit-header">
      <div className="jk-row gap nowrap tx-s fw-bd cr-g3">
        {logo?.icon}
        <T className="tt-se">{logo?.label ?? ''}</T>
      </div>
      <div className="jk-row gap nowrap">
        <Button size="small" type="ghost" icon={<CloseIcon />} onClick={onCancel}>
          <T className="tt-se">cancel</T>
        </Button>
        <Button size="small" icon={<SaveIcon />} onClick={onSave}>
          <T className="tt-se">save</T>
        </Button>
      </div>
    </div>
  );
};
