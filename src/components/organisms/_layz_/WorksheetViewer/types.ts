import type { WorksheetDataResponseDto } from '@juki-team/commons';
import type { ReactNode } from 'react';
import { SetSearchParamsType } from '../../../types';

export type OnPageChange = (newPage: number, newSubPage: number, entries: Parameters<SetSearchParamsType>[0]) => void;

export interface WorksheetViewerProps {
  worksheet: Pick<WorksheetDataResponseDto, 'content' | 'user' | 'key' | 'quiz'>,
  resultsUserKey?: string,
  page?: number,
  subPage?: number,
  onPageChangeRef?: OnPageChange,
  lastPageChildren?: ReactNode,
  // replaces the "next page" button at the end of every page but the last one (return null to hide it)
  renderNextPage?: (props: { nextPage: number, goToNextPage: () => void }) => ReactNode,
  readOnly?: boolean,
  withoutTableOfContents?: boolean,
}
