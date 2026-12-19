import { PropsWithChildren } from 'react';
import { classNames } from '../../../../../helpers';
import type { IconProps } from '../../types';
import Balloon from './Balloon';

// a dark and a light outline: the white and black balloons stay visible on the light and dark themes
const BALLOON_OUTLINE_FILTER = 'drop-shadow(0 0 1px rgba(0, 0, 0, 0.7)) drop-shadow(0 0 1px rgba(255, 255, 255, 0.7))';

export const BalloonIcon = ({
                              size = 'regular',
                              className = '',
                              percent = 100,
                              outline = false,
                              children,
                              style,
                              ...props
                            }: PropsWithChildren<IconProps & { percent?: number, outline?: boolean }>) => {
  return (
    <span
      {...props}
      className={classNames(className, 'jk-icon', size)}
      style={{ ...style, position: 'relative', ...(outline ? { filter: BALLOON_OUTLINE_FILTER } : {}) }}
    >
      <Balloon percent={Math.min(Math.max(1, percent), 100)} />
      {children}
    </span>
  );
};
