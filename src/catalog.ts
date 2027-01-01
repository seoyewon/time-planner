import type { Cat, Cls, Kpi, Settings, Task } from './types'

export const CAT_NAME: Record<Cat, string> = {
  wage: '시급 상승', health: '건강', happy: '행복',
  pleasure: '쾌락', harm: '건강 악화', drop: '시급 저하', none: '그 외',
}
export const CATS: Record<Cls, Cat[]> = {
  prod: ['wage', 'happy', 'health'], unprod: ['pleasure', 'harm', 'drop'], none: ['none'],
}
export const CLS_NAME: Record<Cls, string> = { prod: '생산적', unprod: '비생산적', none: '그 외' }
export const DEFAULT_SETTINGS: Settings = { wage: 0, income: 0, hours: 160, emojis: ['✔️', '🎵', '💧', '⭐', '👍'], font: 'hand', first: 'dash' }
/** 기록 분류 색. 이름이나 수치를 늘 함께 적는다 */
export const TONE = { prod: '#dd6f6c', unprod: '#5f8fe0', work: '#c9922e', sleep: '#4fa070', none: '#dededc' }
export const SOFT: Record<Cls, string> = { prod: '#f3cfcb', unprod: '#c8d8f4', none: '#e3e3e1' }
/** 일정 형광펜 */
export const MARKS: [string, string][] = [['', '없음'], ['#e0c3c0', '분홍'], ['#e0dca6', '노랑'], ['#b9c7d9', '파랑'], ['#b9cfbf', '초록'], ['#cbc4d6', '보라'], ['#dedede', '회색']]
export const COLORS = ['#c4e3ef', '#d3e8c8', '#f2f7d5', '#a9bede', '#cbc0e2', '#f9e29c', '#f5c9c0', '#dddddd']

const everyday: Kpi = { type: 'daily', target: 0, unit: '', days: [0, 1, 2, 3, 4, 5, 6], from: '', to: '' }
const list: Kpi = { type: 'task', target: 0, unit: '', days: [], from: '', to: '' }
const t = (id: string, name: string, icon: string, cls: Cls, cat: Cat, more: Partial<Task> = {}): Task =>
  ({ id, name, icon, cls, cat, builtin: true, mantras: [], ...more })

export const BUILTIN: Task[] = [
  t('sleep', '수면하기', '🌙', 'none', 'none', { form: 'sleep' }),
  t('work', '근무하기', '💼', 'none', 'none', { form: 'plain' }),

  t('buy-good', '생산적 소비', '🛒', 'prod', 'wage', { form: 'buy', list: 'todo', listLabel: '살 것' }),
  t('book-note', '독서 노트 쓰기', '📝', 'prod', 'wage', { form: 'time' }),
  t('time-care', '시간 관리', '⏱️', 'prod', 'wage', { form: 'time' }),

  t('hygiene', '개인 위생', '🛁', 'prod', 'health', { form: 'hygiene' }),
  t('nap', '낮잠', '😴', 'prod', 'health', { form: 'nap' }),
  t('eat-good', '건강한 섭취', '🥗', 'prod', 'health', { form: 'eat' }),
  t('cook-good', '건강한 섭취 준비', '🍳', 'prod', 'health', { form: 'time' }),
  t('supplement', '보충제 섭취', '💊', 'prod', 'health', { form: 'plain', list: 'daily', listLabel: '보충제', kpi: everyday }),
  t('checkup', '건강검진', '🩺', 'prod', 'health', { form: 'time', list: 'todo', listLabel: '검진', kpi: list }),

  t('talk-good', '생산적 대화', '💬', 'prod', 'happy', { form: 'talkGood' }),
  t('out-good', '생산적 외출', '🚶', 'prod', 'happy', { form: 'out' }),
  t('media-good', '의식적 콘텐츠 소비', '🎧', 'prod', 'happy', { form: 'mediaGood' }),
  t('journal', '기록하기', '✏️', 'prod', 'happy', { form: 'time' }),
  t('reflect', '성찰 일기 쓰기', '🪞', 'prod', 'happy', {
    form: 'plain',
    mantras: ['오늘 아쉬웠던 행동은?', '다음에는 어떻게 바꿔 볼까?', '지금 내게 가장 필요한 행동은?', '내가 바꿀 수 있는 것과 없는 것은?', '오늘 고마웠던 것은?'],
  }),
  t('kpt', 'KPT 회고하기', '🔁', 'prod', 'happy', { form: 'plain', mantras: ['Keep · 이어 갈 것', 'Problem · 아쉬운 것', 'Try · 다음에 해 볼 것'] }),
  t('expect', '기대 관리하기', '🤝', 'prod', 'happy', {
    form: 'plain',
    mantras: ['상대에게 바란 행동은 구체적으로 무엇인가?', '상대에게 그럴 만한 사정은 없었을까?', '내 뜻대로 움직이길 바란 건 아닐까?', '서운함을 말로 차분히 전한다면?'],
  }),
  t('groom', '외모 관리', '💇', 'prod', 'happy', { form: 'groom' }),
  t('feel-good', '감정 기록 (긍정)', '😊', 'prod', 'happy', { form: 'feelGood' }),
  t('chores', '잡무 처리하기', '📦', 'prod', 'happy', { form: 'time', list: 'todo', listLabel: '할 일', kpi: list }),
  t('read', '독서하기', '📖', 'prod', 'happy', { form: 'read', list: 'todo', listLabel: '읽을 책', kpi: list }),
  t('r-morning', '모닝 루틴', '☕', 'prod', 'happy', { form: 'time', list: 'daily', listLabel: '아침에 할 일', kpi: everyday }),
  t('r-move', '이동 루틴', '🚌', 'prod', 'happy', { form: 'time', list: 'daily', listLabel: '이동하며 할 일', kpi: everyday }),
  t('r-tidy', '정리 루틴', '🧹', 'prod', 'happy', { form: 'time', list: 'daily', listLabel: '정리할 공간', kpi: everyday }),
  t('r-before', '외출 준비 루틴', '🎒', 'prod', 'happy', { form: 'time', list: 'daily', listLabel: '외출 전 할 일', kpi: everyday }),
  t('r-after', '외출 후 루틴', '👕', 'prod', 'happy', { form: 'time', list: 'daily', listLabel: '외출 후 할 일', kpi: everyday }),
  t('r-night', '취침 루틴', '🛏️', 'prod', 'happy', { form: 'time', list: 'daily', listLabel: '자기 전 할 일', kpi: everyday }),

  t('game', '게임', '🎮', 'unprod', 'pleasure', { form: 'time' }),
  t('out-bad', '비생산적 외출', '🍻', 'unprod', 'pleasure', { form: 'out' }),
  t('move', '단순 이동', '🚇', 'unprod', 'pleasure', { form: 'plain' }),
  t('eat-bad', '건강하지 않은 섭취', '🍕', 'unprod', 'harm', { form: 'eat' }),
  t('cook-bad', '건강하지 않은 섭취 준비', '🛵', 'unprod', 'harm', { form: 'time' }),
  t('buy-bad', '비생산적 소비', '🛍️', 'unprod', 'drop', { form: 'buy' }),
  t('talk-bad', '비생산적 대화', '🗯️', 'unprod', 'drop', { form: 'talkBad' }),
  t('media-bad', '무의식적 콘텐츠 소비', '📱', 'unprod', 'drop', { form: 'mediaBad' }),
  t('feel-bad', '감정 기록 (부정)', '😣', 'unprod', 'drop', { form: 'feelBad' }),
  t('find', '물건 찾기', '🔍', 'unprod', 'drop', { form: 'find' }),
  t('ponder', '잡생각하기', '💭', 'unprod', 'drop', { form: 'time' }),
]

export interface FormDef {
  /** time·content 별점만 금액에 영향을 준다 */
  rating?: 'time' | 'content' | 'taste' | 'book' | 'sleep'
  name?: { label: string; hint: string; required?: boolean }
  chips?: { label: string; options: string[]; required?: boolean; single?: boolean }
  checks?: { label: string; options: string[] }
  good?: string[]
  bad?: string[]
  reasonsRequired?: boolean
  memo?: { label: string; hint: string }
  feel?: 'good' | 'bad'
}

export const RATING_NAME = { time: '이 시간 평가', content: '콘텐츠 평가', taste: '맛 평가', book: '도서 별점', sleep: '수면 평가' }

const media = ['지식 영상', '예능 영상', '릴스·피드', '쇼츠', '뉴스', 'OTT', '영화', '블로그', '온라인 강좌', 'AI']
export const FORMS: Record<string, FormDef> = {
  plain: {},
  time: { rating: 'time' },
  nap: {},
  sleep: {
    rating: 'sleep', reasonsRequired: true,
    good: ['카페인 줄임', '충분한 길이', '가벼운 저녁', '안대', '귀마개', '술 안 마심', '폰 안 봄', '일정한 취침 시각', '독서', '음악', '알맞은 온도', '운동'],
    bad: ['카페인', '늦은 식사', '빛', '소음', '술', '자기 전 폰', '불규칙한 시각', '온도', '걱정·긴장'],
  },
  buy: { memo: { label: '구매 후기', hint: '무엇을 얼마에 샀나요? 좋은 시간이었나요?' } },
  hygiene: { chips: { label: '한 일', options: ['구강 관리', '샤워', '목욕', '체모 정리', '손발톱 정리'] } },
  groom: { chips: { label: '한 일', options: ['스킨케어', '화장', '헤어', '옷 고르기', '네일', '시술', '마사지'] } },
  eat: {
    rating: 'taste', name: { label: '먹은 것', hint: '예: 두부 샐러드', required: true },
    memo: { label: '메모', hint: '맛과 먹은 뒤 느낌' },
  },
  talkGood: {
    name: { label: '대화', hint: '누구와 어떤 이야기를 했나요?' },
    checks: { label: '잘 지킨 것', options: ['끝까지 듣기', '내 얘기만 하지 않기', '할 말 미리 준비하지 않기', '묻지 않은 조언 참기', '없는 사람 얘기 안 하기', '휴대폰 내려놓기'] },
  },
  talkBad: {
    name: { label: '대화', hint: '누구와 어떤 이야기를 했나요?' },
    chips: { label: '대화 종류', options: ['논쟁', '훈수', '불평', '자랑', '변명', '비교', '험담', '억측', '빈말', '기타'], required: true },
  },
  out: { name: { label: '외출', hint: '어디에 다녀왔나요?' } },
  mediaGood: {
    rating: 'content', chips: { label: '콘텐츠 종류', options: media, required: true },
    good: ['새로운 정보', '분명한 근거', '관점 변화', '전문성', '완성도', '동기부여', '마음 회복'],
    memo: { label: '메모', hint: '무엇이 남았나요?' },
  },
  mediaBad: {
    rating: 'content', chips: { label: '콘텐츠 종류', options: media, required: true },
    good: ['스트레스 해소', '기분전환', '휴식'], bad: ['후회', '시간 낭비', '습관처럼 켬', '공허함', '피로'],
    memo: { label: '메모', hint: '보게 된 계기나 느낌' },
  },
  read: { rating: 'book', name: { label: '목록에 없는 책', hint: '책 제목' }, memo: { label: '후기', hint: '읽으며 느낀 점' } },
  find: { memo: { label: '찾은 곳, 둔 곳', hint: '다음에 바로 찾을 수 있게 적어 두세요' } },
  feelGood: { feel: 'good' },
  feelBad: { feel: 'bad' },
}

/** 별점 이유 목록이 따로 없는 과제가 쓰는 기본값 */
export const REASONS = {
  focusGood: ['공복', '카페인', '알맞은 난이도', '계획해 둔 시간', '명확한 할 일', '준비물 갖춤', '기기 치움', '앱 잠금', '좋아하는 일', '분명한 목표', '시간대', '조명', '온도', '소리', '운동', '잘 잠', '좋은 컨디션', '장소'],
  focusBad: ['시간 초과', '너무 어려움', '준비 부족', '결과 불만족', '졸림', '배고픔', '생리 현상', '주의 산만', '의욕 저하', '디지털 기기', '멀티태스킹', '환경'],
  unprodGood: ['스트레스 해소', '기분전환', '머리 비움', '재충전', '관계에 도움', '정한 시간 지킴', '스스로 조절함'],
  unprodBad: ['후회', '시간 낭비', '도움 안 됨', '자제 못 함', '자기 실망', '공허함', '피로', '문제 미룸', '무의미', '회피'],
}
export const FEEL_GOOD = ['행복', '감사', '뿌듯함', '흥미', '편안함']
export const FEEL_BAD = ['불안·걱정', '짜증·분노·질투', '슬픔·우울', '죄책감·수치', '무기력']
export const TRIGGERS: Record<string, string[]> = {
  사람: ['무시당함', '비난·지적', '기대와 다른 태도', '부탁·요구', '오해', '이기적 행동', '가치관 충돌', '위협'],
  일: ['과한 업무', '마감', '실수', '막힘', '불공정', '성과 불안'],
  '나 자신': ['자책', '비교', '미룸', '후회', '불확실함'],
  몸: ['피로', '수면 부족', '배고픔', '통증', '호르몬'],
  '외부 상황': ['돈', '소음', '날씨', '교통', '갑작스런 변화', '뉴스'],
}
