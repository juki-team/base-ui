import type { HTTPMethod } from '@juki-team/commons';
import { type FC } from 'react';
import type { ApiRequest, UpsertComponentEntityProps } from '../../types';

interface EntityCreateLayoutCommonProps<EntityUI, EntityUpsert, Tab> {
  Cmp: FC<UpsertComponentEntityProps<EntityUI, Tab>>,
  newEntity: () => EntityUI,
  listRoute: () => string,
  viewRoute: (entityKey: string) => string,
  toEntityUpsert: (entity: EntityUI) => EntityUpsert,
}

interface EntityCreateLayoutApiProps<EntityUI, EntityUpsert, Tab> extends EntityCreateLayoutCommonProps<EntityUI, EntityUpsert, Tab> {
  /** The create endpoint of jukiApiManager.API_V2, e.g. `(body) => jukiApiManager.API_V2.contest.create({ body })`. */
  createApi: (body: EntityUpsert) => ApiRequest<HTTPMethod.POST>,
  createApiURL?: never,
}

interface EntityCreateLayoutUrlProps<EntityUI, EntityUpsert, Tab> extends EntityCreateLayoutCommonProps<EntityUI, EntityUpsert, Tab> {
  createApi?: never,
  /** @deprecated use `createApi`, which takes the endpoint of jukiApiManager.API_V2 (POST is assumed here). */
  createApiURL: () => string,
}

export type EntityCreateLayoutProps<EntityUI, EntityUpsert, Tab> =
  | EntityCreateLayoutApiProps<EntityUI, EntityUpsert, Tab>
  | EntityCreateLayoutUrlProps<EntityUI, EntityUpsert, Tab>;
