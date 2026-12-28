import {
  DocumentMemberResponseDto,
  EntityAccess,
  type EntityMembersDto,
  EntityMembersResponseDto,
  type HTTPMethod,
  UserOrganizationBasicInfoResponseDto,
} from '@juki-team/commons';
import { Dispatch, ReactNode, SetStateAction } from 'react';
import { type ApiRequest, ButtonSizeType } from '../../types';

type MemberObj = {
  name?: string;
  description?: ReactNode;
  closeable?: boolean;
  readOnly?: boolean;
  renderMember?: (member: DocumentMemberResponseDto) => ReactNode;
};

export interface DocumentCustomMembersContentProps {
  members: EntityMembersResponseDto;
  setMembers?: Dispatch<SetStateAction<EntityMembersResponseDto>>;
  documentOwner: UserOrganizationBasicInfoResponseDto;
  administrators?: MemberObj;
  managers?: Omit<MemberObj, 'closeable'>;
  participants?: MemberObj;
  guests?: MemberObj;
  spectators?: Omit<MemberObj, 'closeable'>;
  entityAccess?: {
    [EntityAccess.PRIVATE]?: { name?: string; description?: string };
    [EntityAccess.RESTRICTED]?: { name?: string; description?: string };
    [EntityAccess.PUBLIC]?: { name?: string; description?: string };
    [EntityAccess.EXPOSED]?: { name?: string; description?: string };
  };
}

interface DocCommon extends Pick<
  DocumentCustomMembersContentProps,
  'entityAccess' | 'documentOwner' | 'members' | 'administrators' | 'managers' | 'participants' | 'guests' | 'spectators'
> {
  isAdministrator: boolean;
  documentName: ReactNode;
  copyLink?: () => string;
  buttonSize?: ButtonSizeType;
}

export interface DocumentMembersButton1Props extends DocCommon {
  onSave: (members: EntityMembersResponseDto, close: () => void) => Promise<void>;
  saveApi?: never;
  saveUrl?: never;
  reloadDocument?: never;
}

export interface DocumentMembersButton2Props extends DocCommon {
  onSave?: never;
  saveApi?: never;
  /** @deprecated use `saveApi`, which takes the endpoint of jukiApiManager.API_V2 (PUT is assumed here). */
  saveUrl: string;
  reloadDocument?: () => Promise<void | string>;
}

export interface DocumentMembersButton3Props extends DocCommon {
  onSave?: never;
  /** The updateMembers endpoint of jukiApiManager.API_V2, e.g. `(body) => jukiApiManager.API_V2.contest.updateMembers({ params: { key }, body })`. */
  saveApi: (body: { members: EntityMembersDto }) => ApiRequest<HTTPMethod.PUT>;
  saveUrl?: never;
  reloadDocument?: () => Promise<void | string>;
}

export type DocumentMembersButtonProps = DocumentMembersButton1Props | DocumentMembersButton2Props | DocumentMembersButton3Props;

export interface DocumentMembersContentProps extends DocumentCustomMembersContentProps {
  // members: EntityMembersResponseDto,
  // setMembers?: Dispatch<SetStateAction<EntityMembersResponseDto>>,
  // documentOwner: UserOrganizationBasicInfoResponseDto,
  // administrators?: { name?: string, description?: ReactNode, closeable?: boolean, readOnly?: boolean },
  // managers?: { name?: string, description?: ReactNode, closeable?: boolean, readOnly?: boolean },
  // participants?: { name?: string, description?: ReactNode, closeable?: boolean, readOnly?: boolean },
  // guests?: { name?: string, description?: ReactNode, closeable?: boolean, readOnly?: boolean },
  // spectators?: { name?: string, description?: ReactNode, closeable?: boolean, readOnly?: boolean },
}

// a group of users of a document outside its EntityMembers, e.g. the staff of a contest
export interface MembersUsersGroupContentProps {
  name: string;
  description?: ReactNode;
  users: { [key: string]: DocumentMemberResponseDto };
  // without it the group is read only
  setUsers?: (users: { [key: string]: DocumentMemberResponseDto }) => void;
  renderMember?: (member: DocumentMemberResponseDto) => ReactNode;
}
