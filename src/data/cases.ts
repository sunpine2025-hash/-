import type { CaseStudy } from '../types/case'

export const cases: CaseStudy[] = [
  {
    id: 'excluded-friend',
    number: '01',
    title: '사라진 친구',
    description: '단톡방에서 한 친구만 빠졌어요.',
    color: 'lavender',
    illustration: 'excluded',
    riskSignal: '집단 소외',
    chatMessages: [
      '새 모둠방 만들었어.',
      '이번에도 유진이는 초대 안 했어?',
      '응, 우리끼리만 하자.',
      '지난번에도 유진이만 공지를 못 봤잖아.',
    ],
  },
  {
    id: 'just-a-joke',
    number: '02',
    title: '장난이었는데?',
    description: '같은 놀림이 계속되고 있어요.',
    color: 'yellow',
    illustration: 'teasing',
    riskSignal: '반복적인 놀림',
    chatMessages: [
      '또 그 별명으로 부르는 거야?',
      '그렇게 부르지 말아 줘.',
      '그냥 장난인데 뭐 어때.',
      '어제도 그만해 달라고 했어.',
    ],
  },
  {
    id: 'shared-photo',
    number: '03',
    title: '퍼져버린 사진',
    description: '허락 없이 사진이 공유됐어요.',
    color: 'mint',
    illustration: 'photo',
    riskSignal: '동의 없는 공유',
    chatMessages: [
      '[사진이 올라왔어요 — 내용 가림]',
      '이거 다른 방에도 보낼까?',
      '내 사진인데 올려도 된다고 한 적 없어.',
      '벌써 옆 반에서도 봤대.',
    ],
  },
  {
    id: 'fear-of-retaliation',
    number: '04',
    title: '나까지 미움받으면?',
    description: '도와주고 싶지만 보복이 걱정돼요.',
    color: 'pink',
    illustration: 'shield',
    riskSignal: '보복 위험',
    chatMessages: [
      '지금 이 얘기 좀 불편해.',
      '이 일 다른 사람한테 말하지 마.',
      '말하면 너도 방에서 뺄 거야.',
      '[한 친구가 채팅방을 나갔어요]',
    ],
  },
]
