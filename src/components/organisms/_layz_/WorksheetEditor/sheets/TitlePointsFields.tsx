import type { BodyWorksheet, NewPageSheet } from '@juki-team/commons';
import { Input, T } from '../../../../atoms';
import type { SetContentType } from '../types';

/**
 * Title and points of a block in the worksheet editor: one row, the title taking the width and the points narrow, with
 * the same labels in every kind of block (each editor had its own stacked layout).
 */
export const TitlePointsFields = <S extends Exclude<BodyWorksheet, NewPageSheet>>({
  content,
  setContent,
  isSolvable,
  withTitle = true,
}: {
  content: S;
  setContent: SetContentType<S>;
  isSolvable: boolean;
  // markdown blocks have no title: their headings are the table of contents
  withTitle?: boolean;
}) =>
  (withTitle || isSolvable) && (
    <div className="jk-row gap nowrap stretch wh-100 worksheet-editor-title-points">
      {withTitle && (
        <div className="flex-1" style={{ minWidth: 0 }}>
          <Input
            label={<T className="tt-se">title</T>}
            labelPlacement="top"
            value={content.title}
            onChange={(title) => setContent((prevState) => ({ ...prevState, title }))}
            expand
          />
        </div>
      )}
      {isSolvable && (
        <div style={{ width: 96 }}>
          <Input
            type="number"
            label={<T className="tt-se">points</T>}
            labelPlacement="top"
            value={content.points}
            onChange={(points) => setContent((prevState) => ({ ...prevState, points }))}
            expand
          />
        </div>
      )}
    </div>
  );
