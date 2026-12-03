import { BasicWorksheet } from '@juki-team/commons';
import { MdMath } from '../../MdMath';

// the title of a block: a bold one-line heading (it was a plain markdown paragraph, indistinguishable from the text)
export const ChunkTitle = ({ content }: { content: BasicWorksheet }) => {
  return (
    !!content.title && (
      <div className="worksheet-chunk-title">
        <MdMath source={content.title} flatView />
      </div>
    )
  );
};
