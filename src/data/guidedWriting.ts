import type { DesignBlockType } from '../types/design'

export type ConditionTopicId =
  | 'friend-safety'
  | 'exclusion'
  | 'teasing'
  | 'photo-sharing'
  | 'victim-wishes'
  | 'peer-reaction'
  | 'help-availability'
  | 'intervention-safety'
  | 'other'

export interface ConditionTopic {
  id: ConditionTopicId
  label: string
  suggestions: string[]
}

export const conditionTopics: ConditionTopic[] = [
  {
    id: 'friend-safety',
    label: '친구의 안전',
    suggestions: [
      '친구가 지금 안전한 상태인가?',
      '누군가 다치거나 위협받을 위험이 있는가?',
      '친구가 안전한 곳으로 이동할 수 있는가?',
    ],
  },
  {
    id: 'exclusion',
    label: '소외 행동',
    suggestions: [
      '특정 친구만 제외되고 있는가?',
      '소외 행동이 반복되고 있는가?',
      '소외 행동이 멈추었는가?',
    ],
  },
  {
    id: 'teasing',
    label: '반복적인 놀림',
    suggestions: [
      '같은 친구를 계속 놀리고 있는가?',
      '중단 요청 이후에도 계속되고 있는가?',
      '여러 친구가 함께 놀리고 있는가?',
    ],
  },
  {
    id: 'photo-sharing',
    label: '사진 공유',
    suggestions: [
      '사진을 공유하기 전에 허락을 받았는가?',
      '사진이 다른 채팅방으로 퍼지고 있는가?',
      '삭제 요청 이후에도 공유되고 있는가?',
    ],
  },
  {
    id: 'victim-wishes',
    label: '피해 친구의 의사',
    suggestions: [
      '친구가 불편하다고 표현했는가?',
      '친구가 도움을 요청했는가?',
      '친구가 개인적인 대화를 원한다고 표현했는가?',
    ],
  },
  {
    id: 'peer-reaction',
    label: '주변 친구들의 반응',
    suggestions: [
      '주변 친구들이 놀림에 동참하고 있는가?',
      '상황을 멈추거나 도와주려는 친구가 있는가?',
      '주변의 반응으로 상황이 더 커지고 있는가?',
    ],
  },
  {
    id: 'help-availability',
    label: '도움 요청 가능 여부',
    suggestions: [
      '믿을 수 있는 어른에게 연락할 수 있는가?',
      '선생님에게 상황을 알릴 수 있는가?',
      '친구와 함께 도움을 요청할 수 있는가?',
    ],
  },
  {
    id: 'intervention-safety',
    label: '직접 개입의 안전성',
    suggestions: [
      '직접 의견을 말하면 보복할 위험이 있는가?',
      '여러 사람이 한 친구를 공격하고 있는가?',
      '혼자 대응하기 어려운 상황인가?',
    ],
  },
  { id: 'other', label: '기타 직접 작성', suggestions: [] },
]

export const guidedBlockContent: Partial<
  Record<DesignBlockType, { label: string; hint: string; example: string; suggestions: string[] }>
> = {
  decision: {
    label: '판단 조건',
    hint: '확인해야 하는 질문이에요. 예, 아니오, 판단 어려움으로 답할 수 있게 만들어 보세요.',
    example: '놀리는 행동이 계속되고 있는가?',
    suggestions: [],
  },
  action: {
    label: '실행할 행동',
    hint: '이 상황에서 내가 할 행동이에요.',
    example: '친구의 의견을 먼저 물어본다.',
    suggestions: [
      '상황을 조금 더 관찰하기',
      '소외 행동 중단 요청하기',
      '놀리는 행동 중단 요청하기',
      '사진 공유 중단 요청하기',
      '친구의 의견 물어보기',
      '안전한 범위에서 상황 기록하기',
      '공개적인 대화에서 벗어나기',
      '다른 친구에게 협조 요청하기',
    ],
  },
  help: {
    label: '도움을 요청할 대상과 행동',
    hint: '혼자 해결하기 어려울 때 누구에게 도움을 요청할까요? 교육용 계획만 작성하며 실제 신고나 메시지 전송은 하지 않아요.',
    example: '담임 선생님에게 상황을 알린다.',
    suggestions: [
      '담임 선생님에게 상황을 알리기',
      '상담 선생님에게 도움 요청하기',
      '보호자에게 상황을 알리기',
      '믿을 수 있는 어른과 함께 이야기하기',
      '학교폭력 관련 신고·상담 기관에 도움 요청하기',
    ],
  },
  support: {
    label: '지원 행동',
    hint: '피해 친구의 마음과 안전을 고려하는 행동이에요.',
    example: '친구가 원하는 도움을 먼저 물어본다.',
    suggestions: [
      '개인적으로 괜찮은지 물어보기',
      '친구의 이야기를 들어주기',
      '친구의 잘못이 아님을 알려주기',
      '함께 선생님을 찾아가겠다고 제안하기',
      '친구의 의사와 거절을 존중하기',
    ],
  },
  repeat: {
    label: '다시 확인할 행동',
    hint: '상황을 다시 확인하는 과정이에요. 무한 반복이나 계속 설득하기가 아니라, 정해 둔 횟수 안에서 확인해요.',
    example: '상황이 달라졌는지 다시 확인한다.',
    suggestions: [
      '상황 변화 다시 확인하기',
      '소외 행동이 멈췄는지 확인하기',
      '도움 요청 결과 확인하기',
    ],
  },
  end: {
    label: '종료 이유',
    hint: '어떤 상태에서 이 알고리즘을 마칠지 적어 보세요.',
    example: '안전을 확인하고 활동을 마친다.',
    suggestions: [
      '안전 확인 후 종료',
      '어른에게 도움을 요청한 후 종료',
      '피해 친구의 의사를 존중하며 종료',
    ],
  },
}

export const repeatConditionSuggestions = [
  '상황에 변화가 있는가?',
  '소외 행동이 멈추었는가?',
  '도움 요청 결과를 확인했는가?',
]

export const repeatExitSuggestions = [
  '정해 둔 최대 횟수에 도달하면 멈춘다.',
  '위험하거나 안전이 불확실하면 멈추고 어른에게 알린다.',
  '상황이 나아지지 않으면 직접 개입을 반복하지 않고 도움을 요청한다.',
]
