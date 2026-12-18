import type { CaseIllustration } from '../../types/case'

interface IllustrationProps {
  className?: string
}

const outline = '#191D32'

function PlusMark({ x, y }: { x: number; y: number }) {
  return (
    <path
      d={`M${x - 6} ${y}h12M${x} ${y - 6}v12`}
      fill="none"
      stroke={outline}
      strokeWidth="3"
      strokeLinecap="round"
    />
  )
}

export function ExcludedIllustration({ className }: IllustrationProps) {
  return (
    <svg className={className} viewBox="0 0 210 170" role="img" aria-label="슬픈 보라색 말풍선 캐릭터">
      <ellipse cx="104" cy="153" rx="66" ry="7" fill={outline} opacity=".1" />
      <PlusMark x={39} y={36} />
      <PlusMark x={178} y={125} />
      <path d="M39 87c0-34 27-58 61-58s61 24 61 58c0 27-19 46-45 54v15l-29-17C58 135 39 115 39 87Z" fill="#8A78F6" stroke={outline} strokeWidth="4" strokeLinejoin="round" />
      <ellipse cx="82" cy="83" rx="4" ry="7" fill={outline} />
      <ellipse cx="111" cy="83" rx="4" ry="7" fill={outline} />
      <path d="M88 103q9-9 18 0" fill="none" stroke={outline} strokeWidth="4" strokeLinecap="round" />
      <path d="M126 45c0-16 13-27 29-27s29 11 29 27c0 13-9 22-21 25v12l-17-12c-12-3-20-12-20-25Z" fill="white" stroke={outline} strokeWidth="4" strokeLinejoin="round" />
      <path d="M144 45h22" stroke={outline} strokeWidth="4" strokeLinecap="round" />
    </svg>
  )
}

export function TeasingIllustration({ className }: IllustrationProps) {
  return (
    <svg className={className} viewBox="0 0 210 170" role="img" aria-label="당황한 주황색 말풍선 캐릭터">
      <ellipse cx="109" cy="153" rx="65" ry="7" fill={outline} opacity=".1" />
      <PlusMark x={42} y={38} />
      <PlusMark x={180} y={129} />
      <path d="M44 69c0-19 15-33 35-33h63c20 0 33 14 33 33v35c0 19-13 31-33 31h-15l-26 18 3-18H79c-20 0-35-12-35-31V69Z" transform="rotate(7 109 88)" fill="#FFAD38" stroke={outline} strokeWidth="4" strokeLinejoin="round" />
      <ellipse cx="87" cy="84" rx="4" ry="7" fill={outline} />
      <ellipse cx="119" cy="84" rx="4" ry="7" fill={outline} />
      <path d="M93 105q9-9 18 0" fill="none" stroke={outline} strokeWidth="4" strokeLinecap="round" />
      <path d="m160 17 8 15 16 2-12 11 3 16-15-8-14 8 3-16-12-11 16-2 7-15Z" fill="white" stroke={outline} strokeWidth="4" strokeLinejoin="round" />
    </svg>
  )
}

export function PhotoIllustration({ className }: IllustrationProps) {
  return (
    <svg className={className} viewBox="0 0 210 170" role="img" aria-label="잠금 표시가 있는 산과 태양 사진">
      <ellipse cx="105" cy="155" rx="65" ry="7" fill={outline} opacity=".1" />
      <g transform="rotate(-10 101 82)">
        <rect x="48" y="21" width="104" height="126" rx="13" fill="white" stroke={outline} strokeWidth="4" />
        <rect x="58" y="32" width="84" height="103" rx="6" fill="#62CFB6" stroke={outline} strokeWidth="4" />
        <circle cx="82" cy="59" r="10" fill="#FFD958" stroke={outline} strokeWidth="4" />
        <path d="m61 113 24-28 18 15 17-28 20 23v40H61v-22Z" fill="#299C89" stroke={outline} strokeWidth="4" strokeLinejoin="round" />
      </g>
      <rect x="130" y="103" width="55" height="43" rx="10" fill="#FFD958" stroke={outline} strokeWidth="4" />
      <path d="M141 103V91c0-11 7-18 17-18s17 7 17 18v12" fill="none" stroke={outline} strokeWidth="4" strokeLinecap="round" />
      <path d="M157 116v12" stroke={outline} strokeWidth="4" strokeLinecap="round" />
    </svg>
  )
}

export function ShieldIllustration({ className }: IllustrationProps) {
  return (
    <svg className={className} viewBox="0 0 210 170" role="img" aria-label="하트를 품은 분홍색 방패">
      <ellipse cx="105" cy="155" rx="65" ry="7" fill={outline} opacity=".1" />
      <PlusMark x={42} y={38} />
      <PlusMark x={179} y={132} />
      <path d="M105 23c22 16 43 20 63 22l-5 50c-3 29-25 49-58 66-33-17-55-37-58-66l-5-50c20-2 41-6 63-22Z" fill="#F582A6" stroke={outline} strokeWidth="4" strokeLinejoin="round" />
      <path d="M105 111 80 88c-17-16-2-38 15-29 5 2 8 6 10 10 3-4 6-8 11-10 17-9 32 13 15 29l-26 23Z" fill="white" stroke={outline} strokeWidth="4" strokeLinejoin="round" />
    </svg>
  )
}

export function CaseIllustrationView({
  type,
  className,
}: IllustrationProps & { type: CaseIllustration }) {
  switch (type) {
    case 'excluded':
      return <ExcludedIllustration className={className} />
    case 'teasing':
      return <TeasingIllustration className={className} />
    case 'photo':
      return <PhotoIllustration className={className} />
    case 'shield':
      return <ShieldIllustration className={className} />
  }
}
