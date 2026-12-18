import type { AvatarVariant } from '../../types/case'

interface CharacterAvatarProps {
  name: string
  variant: AvatarVariant
}

const colors: Record<AvatarVariant, string> = {
  blue: '#DDEBFF',
  coral: '#FFE0D6',
  mint: '#D8F3E9',
  violet: '#E8E1FF',
  gold: '#FFF0C8',
  pink: '#FFE0EA',
}

const hairstyles: Record<AvatarVariant, string> = {
  blue: 'M9 19c0-7 3-11 8-11 6 0 9 4 9 11v2H9v-2Z',
  coral: 'M8 17c0-7 4-11 9-11 6 0 10 5 10 12l-3 5H9l-1-6Z',
  mint: 'M8 18c0-8 4-12 9-12s9 4 9 12l-3-3-2-5-5 4-6-1-2 5Z',
  violet: 'M8 18c0-7 4-11 9-11s9 4 9 11v6h-4v-8l-5-4-5 4v8H8v-6Z',
  gold: 'M8 17c0-8 4-12 9-12s9 4 9 12H8Zm-1 0h3v7H8v-7Zm16 0h3v7h-3v-7Z',
  pink: 'M8 18c0-7 4-11 9-11 6 0 9 4 9 11l-2 6H9l-1-6Z',
}

export function CharacterAvatar({ name, variant }: CharacterAvatarProps) {
  return (
    <svg
      className="character-avatar"
      viewBox="0 0 36 36"
      role="img"
      aria-label={`${name} 프로필`}
    >
      <circle cx="18" cy="18" r="18" fill={colors[variant]} />
      <path d="M7 36c1-7 5-10 11-10s10 3 11 10" fill="#FFFFFF" />
      <path
        d="M9 19c0-7 3-11 8-11 6 0 9 4 9 11v3H9v-3Z"
        fill="#302C3D"
        opacity={variant === 'gold' ? 0 : 1}
      />
      <path d={hairstyles[variant]} fill="#302C3D" />
      <ellipse cx="18" cy="19" rx="7" ry="8" fill="#F2C6A7" />
      <path d={hairstyles[variant]} fill="#302C3D" />
      <circle cx="15.5" cy="19" r=".8" fill="#191D32" />
      <circle cx="20.5" cy="19" r=".8" fill="#191D32" />
      <path d="M16.5 22q1.5 1.2 3 0" fill="none" stroke="#A76060" strokeWidth="1" strokeLinecap="round" />
    </svg>
  )
}
