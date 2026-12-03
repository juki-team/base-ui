import { BodyWorksheet, WorksheetType } from '@juki-team/commons';
import { SettingsIcon, SortIcon } from '../../../../atoms/server';
import { ButtonActionProps } from '../../../../molecules/FloatToolbar/types';
import { ButtonSizeType } from '../../../../types';
import { SetSheetType } from '../types';
import { LOGO_WORKSHEET_TYPE } from './logos';
import { upRemoveDownButtons } from './upRemoveDownActions';

interface getActionButtonsProps {
  type: WorksheetType;
  edit?: boolean;
  setModal: (modal: boolean) => void;
  index: number;
  sheetLength: number;
  setSheet?: SetSheetType<BodyWorksheet>;
  onSaveEdit?: () => void;
  onCancel?: () => void;
}

export const getActionButtons = (props: getActionButtonsProps): ButtonActionProps[] => {
  // editing is the block's own "edit" button (BlockEditControls): the toolbar keeps the type, reorder and settings
  const { type, index, sheetLength, setSheet, setModal } = props;

  return [
    {
      children: (
        <div className="bc-at-lt cr-at-it jk-pg-xsm jk-row gap nowrap jk-br-ie tx-t ws-np" style={{ opacity: 0.6 }}>
          {LOGO_WORKSHEET_TYPE('tiny')[type].icon}
          {LOGO_WORKSHEET_TYPE('tiny')[type].label}
        </div>
      ),
    },
    {
      icon: <SortIcon className="cr-we" up down />,
      size: 'tiny' as ButtonSizeType,
      buttons: upRemoveDownButtons<BodyWorksheet>({
        index,
        length: sheetLength,
        onChange: (callback) => setSheet?.((sheet) => callback(sheet)),
      }),
      placement: 'left-start',
    },
    {
      icon: <SettingsIcon />,
      onClick: () => setModal(true),
      size: 'tiny' as ButtonSizeType,
      ['data-tooltip-id']: 'jk-tooltip',
      ['data-tooltip-content']: 'view settings',
      ['data-tooltip-place']: 'left',
    } as ButtonActionProps,
  ];
};
