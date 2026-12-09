import React, { useMemo, useState } from 'react';
import { Search, UserPlus, X, Check, Clock, Shield } from 'lucide-react';
import { StudentAccount } from '../types';

interface UserInvitePickerProps {
  allUsers: StudentAccount[];
  currentUsername: string;
  ownerUsername?: string;
  existingMemberUsernames: string[];
  pendingInviteUsernames?: string[];
  selectedUsers: StudentAccount[];
  onAddUser: (user: StudentAccount) => void;
  onRemoveUser: (username: string) => void;
  canKickMembers?: boolean;
  onKickMember?: (username: string) => void;
  label?: string;
}

export const UserInvitePicker: React.FC<UserInvitePickerProps> = ({
  allUsers,
  currentUsername,
  ownerUsername,
  existingMemberUsernames,
  pendingInviteUsernames = [],
  selectedUsers,
  onAddUser,
  onRemoveUser,
  canKickMembers = false,
  onKickMember,
  label = 'Invitar compañeros de clase',
}) => {
  const [query, setQuery] = useState('');
  const [isFocused, setIsFocused] = useState(false);

  const normalizedExisting = useMemo(
    () => new Set(existingMemberUsernames.map((u) => u.toLowerCase().trim())),
    [existingMemberUsernames]
  );
  const normalizedPending = useMemo(
    () => new Set(pendingInviteUsernames.map((u) => u.toLowerCase().trim())),
    [pendingInviteUsernames]
  );
  const normalizedSelected = useMemo(
    () => new Set(selectedUsers.map((u) => u.username.toLowerCase().trim())),
    [selectedUsers]
  );

  const uniqueRegisteredUsers = useMemo(() => {
    const map = new Map<string, StudentAccount>();
    for (const u of allUsers) {
      const key = u.username.toLowerCase().trim();
      if (!key) continue;
      const existing = map.get(key);
      if (!existing || (u.firebaseUid && !existing.firebaseUid)) {
        map.set(key, u);
      }
    }
    return Array.from(map.values());
  }, [allUsers]);

  const matchingUsers = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^@/, '');
    const currentLower = currentUsername.toLowerCase().trim();

    return uniqueRegisteredUsers
      .filter((u) => {
        const uname = u.username.toLowerCase().trim();
        if (uname === currentLower) return false;
        if (normalizedExisting.has(uname)) return false;
        if (normalizedPending.has(uname)) return false;
        if (normalizedSelected.has(uname)) return false;
        if (!q) return true;
        return (
          uname.includes(q) ||
          u.displayName.toLowerCase().includes(q) ||
          u.role.toLowerCase().includes(q)
        );
      })
      .slice(0, 6);
  }, [
    query,
    uniqueRegisteredUsers,
    currentUsername,
    normalizedExisting,
    normalizedPending,
    normalizedSelected,
  ]);

  const trimmedQuery = query.trim();

  return (
    <div className="space-y-2.5">
      <label className="block text-xs font-semibold text-[#141413]">{label}</label>

      <div className="relative">
        <Search className="w-4 h-4 text-[#87867F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={query}
          onFocus={() => setIsFocused(true)}
          onBlur={() => window.setTimeout(() => setIsFocused(false), 180)}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Busca por nombre o @usuario para enviarle invitación..."
          className="w-full h-10 pl-10 pr-3.5 rounded-lg bg-[#FAF9F5] border border-[#DEDAD0] text-sm text-[#141413] placeholder:text-[#87867F] focus:outline-none focus:border-[#D97757]"
        />

        {(isFocused || trimmedQuery.length > 0) && (
          <div className="absolute left-0 right-0 top-full mt-1.5 z-30 rounded-xl border border-[#DEDAD0] bg-white shadow-lg max-h-52 overflow-y-auto">
            {matchingUsers.length > 0 ? (
              <div className="divide-y divide-[#EFECE6]">
                {matchingUsers.map((u) => (
                  <button
                    key={u.username}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      onAddUser(u);
                      setQuery('');
                    }}
                    className="w-full px-3.5 py-2.5 text-left hover:bg-[#FAF9F5] flex items-center justify-between gap-3 cursor-pointer transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#141413] truncate">
                        {u.displayName}{' '}
                        <span className="font-mono text-[#D97757] font-normal">@{u.username}</span>
                      </p>
                      <p className="text-[11px] text-[#87867F] truncate">{u.role}</p>
                    </div>
                    <span className="px-2.5 py-1 rounded-md border border-[#D97757]/30 bg-[#FBEAE4] text-xs font-medium text-[#C6613F] inline-flex items-center gap-1 shrink-0">
                      <UserPlus className="w-3.5 h-3.5" />
                      Invitar
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="px-4 py-3 text-xs text-[#5E5D59]">
                {trimmedQuery
                  ? `No se encontró ningún alumno disponible con «${trimmedQuery}».`
                  : 'No hay más compañeros disponibles para invitar. Pídeles que entren con su cuenta de Google.'}
              </div>
            )}
          </div>
        )}
      </div>

      {selectedUsers.length > 0 && (
        <div className="space-y-1.5 pt-1">
          <span className="text-xs font-medium text-[#C6613F] block">
            Recibirán invitación al guardar ({selectedUsers.length}):
          </span>
          <div className="flex flex-wrap gap-1.5">
            {selectedUsers.map((u) => (
              <span
                key={u.username}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[#D97757]/40 bg-[#FBEAE4] font-mono text-xs text-[#141413]"
              >
                <Check className="w-3.5 h-3.5 text-[#C6613F]" />
                <span>@{u.username}</span>
                <button
                  type="button"
                  onClick={() => onRemoveUser(u.username)}
                  className="text-[#5E5D59] hover:text-[#141413] cursor-pointer"
                  aria-label={`Quitar a ${u.username}`}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </span>
            ))}
          </div>
        </div>
      )}

      {(existingMemberUsernames.length > 0 || pendingInviteUsernames.length > 0) && (
        <div className="space-y-1.5 pt-1">
          <span className="text-xs font-medium text-[#5E5D59] block">
            Compañeros en este proyecto ({existingMemberUsernames.length}):
          </span>
          <div className="flex flex-wrap gap-1.5">
            {existingMemberUsernames.map((uname) => {
              const isOwnerChip =
                ownerUsername && uname.toLowerCase().trim() === ownerUsername.toLowerCase().trim();
              return (
                <span
                  key={`member_${uname}`}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[#E6E4DD] bg-[#FAF9F5] font-mono text-xs text-[#141413]"
                >
                  <Shield className="w-3.5 h-3.5 text-[#2E6F40] shrink-0" />
                  <span>@{uname}</span>
                  {isOwnerChip && (
                    <span className="text-[10px] font-sans font-semibold text-[#C6613F]">
                      creador
                    </span>
                  )}
                  {canKickMembers && !isOwnerChip && onKickMember && (
                    <button
                      type="button"
                      onClick={() => onKickMember(uname)}
                      title={`Quitar a @${uname} del proyecto`}
                      aria-label={`Quitar a @${uname} del proyecto`}
                      className="ml-0.5 p-0.5 text-[#87867F] hover:text-[#B91C1C] transition-colors cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </span>
              );
            })}
            {pendingInviteUsernames.map((uname) => (
              <span
                key={`pending_${uname}`}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-amber-300 bg-amber-50 font-mono text-xs text-amber-800"
              >
                <Clock className="w-3.5 h-3.5" />@{uname} (invitación pendiente)
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
