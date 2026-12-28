import { MotionConfig } from 'motion/react';
import { type FC, type PropsWithChildren, useCallback, useEffect, useRef } from 'react';
import { Duration, QueryParamKey } from '../../../enums';
import { persistGlobalURLSearchParams } from '../../../settings/AppRoutes';
import { useRouterStore } from '../../../stores/router/useRouterStore';
import { useUIStore } from '../../../stores/ui/useUIStore';
import { useUserStore } from '../../../stores/user/useUserStore';
import { Tooltip } from '../../atoms';
import { classNames } from '../../helpers';
import { LoginModal, SignUpModal, SubmissionModal, UserPreviewModal, WelcomeModal } from '../../organisms';
import { LineLoader } from '../../server';
import { NotificationProvider } from '../NotificationProvider/NotificationProvider';
import { Image } from './Image';
import { Link } from './Link';
import type { JukiUIProviderProps, LinkCmpProps } from './types';

export const JukiUIProvider = ({
                                 children,
                                 components,
                                 multiOrganizations,
                                 onSeeMyProfile,
                               }: PropsWithChildren<JukiUIProviderProps>) => {
  
  const { Image: ImageCmp = Image, Link: LinkCMP = Link } = components || { Image, Link };
  const isLoadingRoute = useRouterStore(state => state.isLoadingRoute);
  const ref = useRef<HTMLDivElement>(null);
  const setProps = useUIStore(store => store.setProps);
  const isLoaded = useUIStore(store => store.components.loaded);
  const deleteSearchParams = useRouterStore(state => state.deleteSearchParams);
  const reloadRoute = useRouterStore(state => state.reloadRoute);
  const searchParams = useRouterStore(state => state.searchParams);
  const { isLogged } = useUserStore(state => state.user);
  const LinkCmp: FC<LinkCmpProps> = useCallback(({ href, ...restProps }) => {
    let pathname;
    let sp;
    if (typeof href === 'string') {
      const [ p, s ] = href.split('?');
      pathname = p;
      sp = new URLSearchParams(s);
    } else {
      pathname = href?.pathname ?? '';
      sp = new URLSearchParams('?' + (href?.query || ''));
    }
    
    const query = persistGlobalURLSearchParams(sp);
    
    return <LinkCMP href={{ pathname, query }} {...restProps} />;
  }, [ LinkCMP ]);
  
  useEffect(() => {
    setProps({ components: { Image: ImageCmp, Link: LinkCmp, loaded: true } });
  }, [ ImageCmp, LinkCmp, setProps ]);
  useEffect(() => {
    setProps({ jukiAppDivRef: ref });
  }, [ ref, setProps ]);
  
  useEffect(() => {
    if (isLogged && (searchParams.has(QueryParamKey.SIGN_IN) || searchParams.has(QueryParamKey.SIGN_UP))) {
      deleteSearchParams([ { name: QueryParamKey.SIGN_IN }, { name: QueryParamKey.SIGN_UP } ]);
      // removing these params doesn't navigate: the server has to render the page again with the new session
      void reloadRoute();
    }
  }, [ isLogged, searchParams, deleteSearchParams, reloadRoute ]);
  
  return (
    <MotionConfig transition={{ duration: Duration.NORMAL }}>
      <NotificationProvider>
        {isLoadingRoute && <div className="page-line-loader"><LineLoader delay={2} /></div>}
        <div id="juki-app" translate="no" className={classNames({ 'loading-route': isLoadingRoute })} ref={ref}>
          {/*<div className="loading-route-overlay" />*/}
          {isLoaded && (
            <>
              {children}
              <Tooltip />
              <SignUpModal />
              <LoginModal multiOrganizations={multiOrganizations} />
              <WelcomeModal onSeeMyProfile={onSeeMyProfile} />
              <UserPreviewModal />
              <SubmissionModal />
            </>
          )}
        </div>
      </NotificationProvider>
    </MotionConfig>
  );
};
