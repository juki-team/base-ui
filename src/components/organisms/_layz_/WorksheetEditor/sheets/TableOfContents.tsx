import { useMemo } from 'react';
import { type BodyWorksheet, WorksheetType, type WorksheetsInPages } from '@juki-team/commons';
import { QueryParamKey } from '../../../../../enums';
import { Collapse } from '../../../../atoms';
import { classNames } from '../../../../helpers';
import { MdMath } from '../../MdMath';
import { headingId } from '../../MdMath/utils';
import { OnPageChange } from '../../WorksheetViewer/types';
import { LOGO_WORKSHEET_TYPE } from './logos';

export interface TableOfContentsProps {
  sheetsInPages: WorksheetsInPages;
  page: number;
  subPage: number;
  onPageChange: OnPageChange;
}

const MAX_HEADING_LEVEL = 3;

// inline markdown in a heading: it is not rendered as a plain string, so the heading gets no DOM id to focus
const INLINE_MARKDOWN = /[`*_[\]$<>~\\!]/;

type TableOfContentsItem = { label: string; focus: string; level: number; type: WorksheetType | null };

// the # / ## / ### lines of a markdown text, skipping the fenced code blocks (comments like "# ..." in bash or python)
const getMarkdownHeadings = (markdown: string) => {
  const headings: { text: string; level: number }[] = [];
  let fence = '';
  for (const rawLine of markdown.split('\n')) {
    const line = rawLine.trim();
    const fenceMatch = line.match(/^(`{3,}|~{3,})/);
    if (fenceMatch) {
      if (!fence) {
        fence = fenceMatch[1] ?? '';
      } else if (line.startsWith(fence) && !line.slice(fence.length).trim()) {
        fence = '';
      }
      continue;
    }
    if (fence) {
      continue;
    }
    const [, hashes, text] = line.match(/^(#{1,6})\s+(.+?)\s*#*\s*$/) ?? [];
    if (hashes && text && hashes.length <= MAX_HEADING_LEVEL) {
      headings.push({ text, level: hashes.length });
    }
  }
  return headings;
};

// the entries of a page: the headings of its markdown blocks and the titles of the other blocks
const getItems = (content: BodyWorksheet[]): TableOfContentsItem[] => {
  const items: TableOfContentsItem[] = [];
  for (const chunk of content) {
    if (chunk.type === WorksheetType.JK_MD) {
      const headings = getMarkdownHeadings(chunk.content);
      const minLevel = Math.min(...headings.map(({ level }) => level));
      for (const { text, level } of headings) {
        // "# [Label](#anchor)": the link renders with the id of its anchor
        const [, anchorLabel, anchor] = text.match(/^\[(.+)]\(#(.+)\)$/) ?? [];
        items.push({
          label: anchorLabel ?? text,
          // a heading with inline markdown has no id of its own: go to its block
          focus: anchor ? encodeURI(anchor) : INLINE_MARKDOWN.test(text) ? chunk.id : headingId(text),
          level: level - minLevel,
          type: null,
        });
      }
    } else if (chunk.title.trim()) {
      items.push({ label: chunk.title, focus: chunk.id, level: 0, type: chunk.type });
    }
  }
  return items;
};

export const TableOfContents = ({ sheetsInPages, onPageChange, page, subPage }: TableOfContentsProps) => {
  // parsing the markdown of every page for its headings only when the worksheet changes, not on every page / block change
  const itemsByPage = useMemo(() => sheetsInPages.map(({ content }) => getItems(content)), [ sheetsInPages ]);
  return (
    <div className="jk-col gap stretch wh-100 tx-s worksheet-table-of-contents">
      {sheetsInPages.map(({ header }, index) => {
        const items = itemsByPage[index] ?? [];
        const isHeaderSelected = !(page !== index + 1 || subPage !== 1);

        return (
          <div
            key={index}
            className={classNames('jk-col stretch worksheet-table-of-contents-page', { selected: page === index + 1 })}
          >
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
                    <span className="jk-col">{header.title}</span>
                  </div>
                  {!!items.length && (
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
              {!!items.length && (
                <div className="jk-col stretch worksheet-table-of-contents-items">
                  {items.map((item, subIndex) => {
                    const subTitleSelected = page === index + 1 && subPage === subIndex + 1;
                    return (
                      <div
                        className={classNames('jk-row nowrap gap left stretch jk-br-ie worksheet-table-of-contents-item', {
                          'fw-bd selected': subTitleSelected,
                          hoverable: !subTitleSelected && !!onPageChange,
                        })}
                        style={item.level ? { paddingLeft: 8 + item.level * 12 } : undefined}
                        key={`${item.focus}-${subIndex}`}
                        onClick={() =>
                          onPageChange?.(index + 1, subIndex + 1, {
                            name: QueryParamKey.PAGE_FOCUS,
                            value: item.focus,
                          })
                        }
                      >
                        {item.type ? LOGO_WORKSHEET_TYPE('small')[item.type]?.icon || null : null}
                        <MdMath source={item.label} flatView />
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
