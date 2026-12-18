import type { AvatarVariant } from '../types/case'

export interface LabCharacterRole {
  name: string
  avatar: AvatarVariant
  role: string
}

export const labRoles: Record<string, LabCharacterRole> = {
  'excluded-friend': {
    name: '지훈',
    avatar: 'coral',
    role: '모임에서 수현이를 빼고 싶다고 말한 친구예요. 처음에는 목격자의 문제 제기를 피하거나 방어적으로 반응할 수 있어요.',
  },
  'just-a-joke': {
    name: '민호',
    avatar: 'blue',
    role: '반복된 놀림을 장난이라고 말한 친구예요. 상대가 불편하다고 해도 바로 심각하게 받아들이지 않을 수 있어요.',
  },
  'shared-photo': {
    name: '태민',
    avatar: 'blue',
    role: '친구 사진을 허락 없이 공유한 친구예요. 사진이 더 전달됐을 가능성을 걱정하며 상황을 축소할 수 있어요.',
  },
  'fear-of-retaliation': {
    name: '준호',
    avatar: 'coral',
    role: '다은이를 모둠에서 빼자고 한 친구예요. 목격자가 직접 나서지 못하도록 또래 압력을 줄 수 있어요.',
  },
}
