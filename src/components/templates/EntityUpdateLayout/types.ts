import type { HTTPMethod } from '@juki-team/commons';
import { type FC } from 'react';
import type { ApiRequest, UpsertComponentEntityProps } from '../../types';

interface EntityUpdateLayoutCommonProps<EntityUI, EntityUpsert, Tab> {
  Cmp: FC<UpsertComponentEntityProps<EntityUI, Tab>>,
  entity: EntityUI,
  entityKey: string,
  viewRoute: (entityKey: string) => string,
  /** The URL of the entity's GET (its SWR key), revalidated after the update. */
  viewApiURL: (entityKey: string) => string,
  toEntityUpsert: (entity: EntityUI) => EntityUpsert,
}

interface EntityUpdateLayoutApiProps<EntityUI, EntityUpsert, Tab> extends EntityUpdateLayoutCommonProps<EntityUI, EntityUpsert, Tab> {
  /** The update endpoint of jukiApiManager.API_V2, e.g. `(key, body) => jukiApiManager.API_V2.contest.update({ params: { key }, body })`. */
  updateApi: (entityKey: string, body: EntityUpsert) => ApiRequest<HTTPMethod.PUT>,
  updateApiURL?: never,
}

interface EntityUpdateLayoutUrlProps<EntityUI, EntityUpsert, Tab> extends EntityUpdateLayoutCommonProps<EntityUI, EntityUpsert, Tab> {
  updateApi?: never,
  /** @deprecated use `updateApi`, which takes the endpoint of jukiApiManager.API_V2 (PUT is assumed here). */
  updateApiURL: (entity: EntityUI) => (entityKey: string) => string,
}

export type EntityUpdateLayoutProps<EntityUI, EntityUpsert, Tab> =
  | EntityUpdateLayoutApiProps<EntityUI, EntityUpsert, Tab>
  | EntityUpdateLayoutUrlProps<EntityUI, EntityUpsert, Tab>;
