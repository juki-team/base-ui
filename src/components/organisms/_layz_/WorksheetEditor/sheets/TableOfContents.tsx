import type { WorksheetsInPages } from '@juki-team/commons';
import { QueryParamKey } from '../../../../../enums';
import { Collapse } from '../../../../atoms';
import { classNames } from '../../../../helpers';
import { MdMath } from '../../MdMath';
import { OnPageChange } from '../../WorksheetViewer/types';
import { LOGO_WORKSHEET_TYPE } from './logos';

export interface TableOfContentsProps {
  sheetsInPages: WorksheetsInPages;
  page: number;
  subPage: number;
  onPageChange: OnPageChange;
}

export const TableOfContents = ({ sheetsInPages, onPageChange, page, subPage }: TableOfContentsProps) => {
  return (
    <div className="jk-col gap stretch wh-100 tx-s worksheet-table-of-contents">
      {sheetsInPages.map(({ header, content }, index) => {
        const subTitles = content.filter((chunk) => !!chunk.title.trim());
        const isHeaderSelected = !(page !== index + 1 || subPage !== 1);

        return (
          <div key={index} className={classNames('jk-col stretch worksheet-table-of-contents-page', { selected: page === index + 1 })}>
            <Collapse
              header={({ toggle, Icon }) => (
                <div
                  className={classNames('jk-row gap nowrap space-between stretch jk-br-ie ', {
                    hoverable: !!onPageChange && page !== index + 1,
                    'cr-pr': !isHeaderSelected,
                  })}
                  style={{ padding: '2px 8px' }}
                  key={index}
                  onClick={
                    !isHeaderSelected
                      ? () =>
                          onPageChange?.(index + 1, 1, {
                            name: QueryParamKey.PAGE_FOCUS,
                            value: 'jk-worksheet-viewer-container',
                          })
                      : undefined
                  }
                >
                  <div className="jk-row gap nowrap left fw-bd">
                    <span className="worksheet-table-of-contents-index">{index + 1}</span>
                    <MdMath source={header.title} flatView className="jk-col" />
                  </div>
                  {!!subTitles.length && (
                    <div
                      onClick={(event) => {
                        event.stopPropagation();
                        toggle();
                      }}
                      className="jk-row"
                    >
                      <Icon size="small" />
                    </div>
                  )}
                </div>
              )}
              startsShowing
            >
              {!!subTitles.length && (
                <div className="jk-col stretch worksheet-table-of-contents-items">
                  {subTitles.map((chunk, subIndex) => {
                    const subTitleSelected = page === index + 1 && subPage === subIndex + 1;
                    return (
                      <div
                        className={classNames('jk-row nowrap gap left stretch jk-br-ie worksheet-table-of-contents-item', {
                          'fw-bd selected': subTitleSelected,
                          hoverable: !subTitleSelected && !!onPageChange,
                        })}
                        key={`${chunk.title}-${subIndex}`}
                        onClick={() =>
                          onPageChange?.(index + 1, subIndex + 1, {
                            name: QueryParamKey.PAGE_FOCUS,
                            value: chunk.id,
                          })
                        }
                      >
                        {LOGO_WORKSHEET_TYPE('small')[chunk?.type]?.icon || null}
                        <MdMath source={chunk.title} flatView />
                      </div>
                    );
                  })}
                </div>
              )}
            </Collapse>
          </div>
        );
      })}
    </div>
  );
};
