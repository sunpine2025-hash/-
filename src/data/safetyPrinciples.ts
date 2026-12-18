import type { SafetyPrinciple } from '../types/analysis'

export const safetyPrinciples: SafetyPrinciple[] = [
  { id: 'prioritize-safety', text: '나와 다른 사람의 안전을 우선해요.' },
  {
    id: 'trusted-adult',
    text: '위험하거나 판단하기 어려우면 믿을 수 있는 어른에게 도움을 요청해요.',
  },
  {
    id: 'no-blame',
    text: '피해 학생에게 해결 책임을 떠넘기지 않아요.',
  },
  {
    id: 'do-not-reshare',
    text: '사진과 메시지를 다시 퍼뜨리지 않아요.',
  },
]
