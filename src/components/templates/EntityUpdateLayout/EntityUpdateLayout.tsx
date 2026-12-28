import { cleanRequest, type ContentResponse, HTTPMethod, Status } from '@juki-team/commons';
import { useState } from 'react';
import { useRouterStore } from '../../../stores/router/useRouterStore';
import { authorizedRequest } from '../../helpers';
import { useJukiNotification } from '../../hooks/useJukiNotification';
import { useMatchMutate } from '../../hooks/useMatchMutate';
import { TabsInlineButton, TabsInlineButtonLoader } from '../../molecules';
import { CheckUnsavedChanges } from '../../organisms';
import { CloseIcon, SaveIcon } from '../../server';
import type { ApiRequest } from '../../types';
import type { EntityUpdateLayoutProps } from './types';

export function EntityUpdateLayout<T, U, V>(props: EntityUpdateLayoutProps<T, U, V>) {
  
  const { Cmp, entity: initialEntity, entityKey, viewRoute, updateApi, updateApiURL, viewApiURL, toEntityUpsert } = props;
  
  const pushRoute = useRouterStore(state => state.pushRoute);
  const { notifyResponse } = useJukiNotification();
  const mutate = useMatchMutate();
  const [ entity ] = useState(initialEntity);
  
  const tabButtons = ({ entityData, disableUpdateButton }: { entityData: T, disableUpdateButton?: boolean }) => [
    <CheckUnsavedChanges
      key="cancel"
      onClickContinue={() => pushRoute(viewRoute(entityKey))}
      value={entityData as object}
    >
      <TabsInlineButton
        type="secondary"
        icon={<CloseIcon />}
        label="cancel"
      />
    </CheckUnsavedChanges>,
    <TabsInlineButtonLoader
      key="save"
      disabled={disableUpdateButton}
      icon={<SaveIcon />}
      onClick={async (setLoaderStatus) => {
        setLoaderStatus(Status.LOADING);
        const { url, ...options }: ApiRequest<HTTPMethod.PUT> = updateApi
          ? updateApi(entityKey, toEntityUpsert(entityData))
          : { url: updateApiURL!(entityData)(entityKey), method: HTTPMethod.PUT, body: JSON.stringify(toEntityUpsert(entityData)) };
        const response = cleanRequest<ContentResponse<string>>(await authorizedRequest(url, options));
        if (notifyResponse(response, setLoaderStatus)) {
          setLoaderStatus(Status.LOADING);
          await mutate(viewApiURL(entityKey));
          pushRoute(viewRoute(entityKey));
        }
      }}
      label="update"
    />,
  ];
  
  return (
    <Cmp entity={entity} entityKey={entityKey} tabButtons={tabButtons} />
  );
}
