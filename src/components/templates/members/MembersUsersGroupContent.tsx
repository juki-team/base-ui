import { getUserKey, MemberType, type UserSummaryListResponseDto } from '@juki-team/commons';
import { useUserStore } from '../../../stores/user/useUserStore';
import { Popover, T } from '../../atoms';
import { UsersSelector } from '../../organisms';
import { InfoIIcon } from '../../server';
import { PrintUsers } from './DocumentCustomMembersContent';
import type { MembersUsersGroupContentProps } from './types';

// a group of users with the same look as the groups of DocumentCustomMembersContent, for the groups of a document that
// are not in its EntityMembers (e.g. the staff of a contest)
export function MembersUsersGroupContent({ name, description, users, setUsers, renderMember }: MembersUsersGroupContentProps) {
  const organizationKey = useUserStore((state) => state.organization.key);

  return (
    <div>
      <div className="jk-row left gap">
        <T className="tt-se fw-bd">{name}</T>
        {!!description && (
          <Popover popoverClassName="bc-sf-hi jk-br-ie elevation-1" content={description}>
            <div className="jk-row">
              <InfoIIcon circle size="small" />
            </div>
          </Popover>
        )}
      </div>
      {setUsers ? (
        <UsersSelector
          selectedUsers={Object.keys(users ?? {})}
          onChangeSelectedUsers={(selectedUsers: UserSummaryListResponseDto[]) => {
            const newUsers: MembersUsersGroupContentProps['users'] = {};
            for (const user of selectedUsers) {
              newUsers[getUserKey(user.nickname, user.organization.key)] = {
                imageUrl: user.imageUrl,
                nickname: user.nickname,
                organization: { key: user.organization.key },
                type: MemberType.USER,
              };
            }
            setUsers(newUsers);
          }}
          organizationKey={organizationKey}
        />
      ) : (
        <PrintUsers members={users} renderMember={renderMember} />
      )}
    </div>
  );
}
