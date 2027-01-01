import { DOODLES } from './doodles'

/** 손그림 아이콘. 과제 아이콘은 이모지로 저장하고, 아는 이모지는 그림으로 바꿔 그린다. */
export function Doodle({ name, size = 24, weight }: { name: string; size?: number; weight?: number }) {
  const [box, d] = DOODLES[name]
  return <svg className="ticon" width={size} height={size} viewBox={`0 0 ${box} ${box}`} fill="none" stroke="currentColor" strokeWidth={(weight ?? (size > 40 ? 1.8 : 1.4)) * box / size} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
}
export function TaskIcon({ icon, size = 22 }: { icon: string; size?: number }) {
  return DOODLES[icon] ? <Doodle name={icon} size={size} /> : <span className="ticon emo" style={{ fontSize: size * .8, width: size }} aria-hidden>{icon}</span>
}
export const ICON_CHOICES = Object.keys(DOODLES).filter((k) => !/^[a-z]/.test(k) && k !== '▫️')
export const STAMPS: [group: string, icons: string[]][] = [
  ['기념', ['🎂', '🎁', '🎉', '❤️', '👑', '🏆', '⭐', '🎈', '🌸', '🍀', '🎓', '🤝']],
  ['일상', ['✅', '📌', '🛒', '📦', '💳', '💰', '🧹', '🏠', '💇', '👶', '🐶', '🐱', '📞', '⏰']],
  ['건강', ['💪', '🏊', '🧍', '🏥', '🩺', '💊', '🥗', '😴', '🛁', '🔥', '⚡']],
  ['즐거움', ['📖', '🎬', '🎵', '🎹', '🎨', '📷', '🎮', '🎫', '🍕', '🍺', '🍻', '☕', '🍽️', '🍎']],
  ['여행', ['✈️', '🧳', '🚗', '🚇', '⛺', '⛰️']],
  ['날씨', ['🌧️', '❄️', '☂️', '💭', '🌙', '🌱', '🐰', '🐦', '🐟']],
]
export const MENU: [id: string, name: string, icon: string][] = [
  ['log', '시간기록', 'log'], ['plan', '플래너', 'plan'], ['report', '진행상황', 'report'],
  ['wage', '시급상승', 'wage'], ['health', '건강', 'health'], ['happy', '행복', 'happy'],
]

/** 감정 얼굴: [눈, 입] */
const FACES: Record<string, [string, string]> = {
  행복: ['M13 17q3-4 6 0M29 17q3-4 6 0', 'M14 27q10 13 20 0z'],
  감사: ['M13 18q3 3 6 0M29 18q3 3 6 0', 'M17 29q7 6 14 0'],
  뿌듯함: ['M16 16v4M32 16v4', 'M15 28q9 9 18 0'],
  흥미: ['M16 15a2.5 3 0 1 0 .1 0M32 15a2.5 3 0 1 0 .1 0', 'M24 28a3.5 3.5 0 1 0 .1 0'],
  편안함: ['M13 18h6M29 18h6', 'M18 29q6 4 12 0'],
  '불안·걱정': ['M12 15l6-3M36 15l-6-3M16 19v2M32 19v2', 'M15 32l4-3 4 3 4-3 4 3'],
  '짜증·분노·질투': ['M12 13l7 4M36 13l-7 4M17 20v2M31 20v2', 'M16 33q8-7 16 0'],
  '슬픔·우울': ['M16 17v3M32 17v3M33 24q-3 5 0 6q3-1 0-6', 'M17 33q7-6 14 0'],
  '죄책감·수치': ['M13 20q3-3 6 0M29 20q3-3 6 0', 'M19 32h10'],
  무기력: ['M12 18h7M29 18h7', 'M17 31q7-2 14 1'],
}
export const Face = ({ name }: { name: string }) => <svg viewBox="0 0 48 48" width="38" height="38" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="24" cy="24" r="21" />{FACES[name]?.map((d) => <path key={d} d={d} />)}</svg>
