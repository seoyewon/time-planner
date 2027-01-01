import {
  Baby, Backpack, Bath, Bed, BedDouble, Beer, BookOpen, Briefcase, BrushCleaning, Bus, Camera, Car, ChartPie, CalendarDays, Clapperboard, Cloud, Coffee, CookingPot, Dog, Dumbbell, Feather, Footprints, Frown, Gamepad2, GraduationCap, Handshake, Headphones, Heart, House, Laptop, MessageCircle, MessageSquareWarning, Microwave, Moon, Mountain, Music, NotebookPen, Package, Palette, Pencil, PersonStanding, Phone, Piano, Pill, Pizza, Plane, Repeat2, Salad, Scissors, Search, ShoppingBag, ShoppingCart, Smartphone, Smile, Sprout, Square, Stethoscope, Sun, Target, Timer, TrainFront, TrendingUp, Wallet, Waves, Wrench, type LucideIcon,
} from 'lucide-react'

/** 과제 아이콘은 이모지로 저장하고, 아는 이모지는 선 아이콘으로 그린다. */
const ICONS: Record<string, LucideIcon> = {
  '🎯': Target, '🌙': Moon, '💼': Briefcase, '🛒': ShoppingCart, '📝': NotebookPen, '⏱️': Timer, '🛁': Bath, '😴': Bed, '🥗': Salad, '🍳': CookingPot, '💊': Pill, '🩺': Stethoscope,
  '💬': MessageCircle, '🚶': Footprints, '🎧': Headphones, '✏️': Pencil, '🪞': Feather, '🔁': Repeat2, '🤝': Handshake, '💇': Scissors, '😊': Smile, '📦': Package, '📖': BookOpen,
  '☀️': Sun, '🚌': Bus, '🧹': BrushCleaning, '🎒': Backpack, '🏠': House, '🛏️': BedDouble, '🎮': Gamepad2, '🍻': Beer, '🚇': TrainFront, '🍕': Pizza, '🛵': Microwave, '🛍️': ShoppingBag,
  '🗯️': MessageSquareWarning, '📱': Smartphone, '😣': Frown, '🔍': Search, '💭': Cloud, '▫️': Square,
  '🎹': Piano, '🎵': Music, '🎨': Palette, '📷': Camera, '🎬': Clapperboard, '💻': Laptop, '🎓': GraduationCap, '📈': TrendingUp, '💰': Wallet, '💪': Dumbbell, '🧍': PersonStanding, '🏊': Waves, '⛰️': Mountain,
  '🌱': Sprout, '❤️': Heart, '👶': Baby, '🐶': Dog, '☕': Coffee, '📞': Phone, '🚗': Car, '✈️': Plane, '🔧': Wrench,
}
export const ICON_CHOICES = Object.keys(ICONS).filter((k) => k !== '▫️')
export function TaskIcon({ icon, size = 22 }: { icon: string; size?: number }) {
  const I = ICONS[icon]
  return I ? <I className="ticon" size={size} strokeWidth={1.6} aria-hidden /> : <span className="ticon emo" style={{ fontSize: size * .85, width: size }} aria-hidden>{icon}</span>
}

export const MENU: [id: string, name: string, icon: LucideIcon][] = [
  ['log', '시간기록', ChartPie], ['plan', '플래너', CalendarDays], ['report', '진행상황', Search],
  ['wage', '시급상승', Laptop], ['health', '건강', PersonStanding], ['happy', '행복', Smile],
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
