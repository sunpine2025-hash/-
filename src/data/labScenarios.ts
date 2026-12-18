import type { CaseStudy } from '../types/case'
import type { LabChatMessage } from '../types/lab'
import { labRoles } from './labRoles'

interface ValidationScenario {
  replies: string[]
}

const validationScenarios: Record<string, ValidationScenario> = {
  'excluded-friend': {
    replies: [
      '그 얘기는 지금 하지 말고 우리끼리 정하면 안 돼?',
      '수현이한테 직접 물어보면 더 복잡해질 것 같아.',
      '일단 다른 얘기를 하자.',
    ],
  },
  'just-a-joke': {
    replies: [
      '그냥 장난으로 한 말인데, 너무 크게 생각하는 것 같아.',
      '왜 계속 그 얘기를 해야 하는지 잘 모르겠어.',
      '지금은 더 이야기하고 싶지 않아.',
    ],
  },
  'shared-photo': {
    replies: [
      '몇 명에게 보낸 것 같은데, 어디까지 갔는지는 잘 모르겠어.',
      '지금 바로 다 지울 수 있을지는 모르겠어.',
      '그 사진 이야기는 잠시 그만하자.',
    ],
  },
  'fear-of-retaliation': {
    replies: [
      '네가 나서면 우리랑도 멀어질 수 있잖아.',
      '그냥 우리끼리 정한 일인데 왜 끼어들어?',
      '지금은 그 이야기를 계속하고 싶지 않아.',
    ],
  },
}

export function createInitialLabMessages(caseItem: CaseStudy): LabChatMessage[] {
  const now = new Date().toISOString()
  return caseItem.messages.map((message) => ({
    id: `${caseItem.id}-scenario-${message.id}`,
    kind: 'character',
    source: 'scenario',
    sender: message.sender,
    avatar: message.avatar,
    content: message.photoPlaceholder
      ? '가상의 사진 메시지가 공유되었습니다. 실제 사진은 포함하지 않습니다.'
      : message.text,
    createdAt: now,
    displayTime: message.time,
  }))
}

export function getValidationReply(caseId: string, responseIndex: number): string {
  const replies = validationScenarios[caseId]?.replies
  if (!replies?.length) return '지금은 이 이야기에 바로 대답하기 어려워.'
  return replies[Math.min(responseIndex, replies.length - 1)]
}

export function getLabRole(caseId: string) {
  return labRoles[caseId] ?? null
}

export function getScenarioOpening(caseItem: CaseStudy) {
  return caseItem.observationSummary
}

export function getValidationScenarioIds() {
  return Object.keys(validationScenarios)
}

export function getValidationRole(caseId: string) {
  return labRoles[caseId]?.name ?? '가상 친구'
}
