// Security Rules Test Cases mapped to security_spec.md (Dirty Dozen T1-T12)
// Reference specification for manual/emulator verification with @firebase/rules-unit-testing.

export interface RulesTestCase {
  id: string;
  description: string;
  actorUid: string | null;
  actorEmailVerified?: boolean;
  path: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'allow' | 'deny';
}

export const DIRTY_DOZEN_RULES_TESTS: RulesTestCase[] = [
  {
    id: 'T1',
    description: 'Unauthenticated user cannot read or write character slots',
    actorUid: null,
    path: '/users/user_a/characters/slot_1',
    operation: 'create',
    expected: 'deny',
  },
  {
    id: 'T2',
    description: 'User B cannot read or mutate User A character slot',
    actorUid: 'user_b',
    path: '/users/user_a/characters/slot_1',
    operation: 'update',
    expected: 'deny',
  },
  {
    id: 'T3',
    description: 'User A cannot create a 5th character slot (slot_5)',
    actorUid: 'user_a',
    path: '/users/user_a/characters/slot_5',
    operation: 'create',
    expected: 'deny',
  },
  {
    id: 'T4',
    description: 'User A cannot create character with unsupported characterClass',
    actorUid: 'user_a',
    path: '/users/user_a/characters/slot_1',
    operation: 'create',
    expected: 'deny',
  },
  {
    id: 'T5',
    description: 'User A cannot create character with empty or >48 char displayName',
    actorUid: 'user_a',
    path: '/users/user_a/characters/slot_1',
    operation: 'create',
    expected: 'deny',
  },
  {
    id: 'T6',
    description: 'User A cannot alter immutable slotId or characterClass during update',
    actorUid: 'user_a',
    path: '/users/user_a/characters/slot_1',
    operation: 'update',
    expected: 'deny',
  },
  {
    id: 'T7',
    description: 'User A cannot forge updatedAt with non-server timestamp',
    actorUid: 'user_a',
    path: '/users/user_a/characters/slot_1',
    operation: 'update',
    expected: 'deny',
  },
  {
    id: 'T8',
    description: 'User A cannot exceed bounds (level > 60, gold > 10M, learnedSkills > 64)',
    actorUid: 'user_a',
    path: '/users/user_a/characters/slot_1',
    operation: 'update',
    expected: 'deny',
  },
  {
    id: 'T9',
    description: 'Non-admin cannot write /worldMaps/{mapId}',
    actorUid: 'user_a',
    path: '/worldMaps/village_stamina_v1',
    operation: 'update',
    expected: 'deny',
  },
  {
    id: 'T10',
    description: 'Unverified admin account cannot write /worldMaps/{mapId}',
    actorUid: 'admin_uid',
    actorEmailVerified: false,
    path: '/worldMaps/village_stamina_v1',
    operation: 'update',
    expected: 'deny',
  },
  {
    id: 'T11',
    description: 'Regular user cannot self-grant admin role in /admins/{uid}',
    actorUid: 'user_a',
    path: '/admins/user_a',
    operation: 'create',
    expected: 'deny',
  },
  {
    id: 'T12',
    description: 'Valid owner create/read/update/delete on slot_1..slot_4 succeeds',
    actorUid: 'user_a',
    path: '/users/user_a/characters/slot_1',
    operation: 'create',
    expected: 'allow',
  },
  {
    id: 'T13',
    description: 'User B cannot overwrite or hijack an existing character name lock in /characterNames/{nameKey}',
    actorUid: 'user_b',
    path: '/characterNames/n_616574686572',
    operation: 'update',
    expected: 'deny',
  },
];
