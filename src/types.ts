export type Cls = 'prod' | 'unprod' | 'none'
export type Cat = 'wage' | 'health' | 'happy' | 'pleasure' | 'harm' | 'drop' | 'none'
export type Area = 'wage' | 'health' | 'happy'
export type KpiType = 'time' | 'daily' | 'count' | 'task'

export interface Kpi {
  type: KpiType
  /** time: 시간, daily: 하루 목표(0이면 했는지만), count: 총량 */
  target: number
  unit: string
  /** 월=0 … 일=6 */
  days: number[]
  from: string
  to: string
}

export interface Task {
  id: string
  name: string
  icon: string
  cls: Cls
  cat: Cat
  form?: string
  fav?: boolean
  hidden?: boolean
  builtin?: boolean
  mantras: string[]
  kpi?: Kpi
  goalId?: string
  /** todo: 한 번 하면 끝나는 목록, daily: 매일 초기화되는 목록 */
  list?: 'todo' | 'daily'
  listLabel?: string
}

export interface Entry {
  id: string
  date: string
  start: number
  end: number
  taskId: string
  wage: number
  rating?: number
  reasons?: string[]
  memo?: string
  name?: string
  chips?: string[]
  checks?: string[]
  emotion?: string
  trigger?: string
  triggers?: string[]
  fact?: string
  interp?: string
  truth?: string
  answers?: { q: string; a: string }[]
  value?: number
  done?: { id: string; title: string }[]
}

export interface Plan {
  id: string
  date: string
  start: number
  end: number
  taskId: string
  color: string
  memo?: string
  todos?: { id: string; title: string }[]
}

export interface Todo { id: string; taskId: string; title: string; order: number; done?: string; entryId?: string; wish?: boolean }
export interface Item { id: string; taskId: string; title: string; order: number }
export interface Check { id: string; itemId: string; taskId: string; date: string; entryId?: string }
export interface Log { id: string; taskId: string; date: string; value: number }
export interface Goal { id: string; name: string; year: number; quarter: number; amount: number }
export interface Income { id: string; goalId: string; date: string; amount: number; note: string }
export interface Template { id: string; name: string; items: Omit<Plan, 'id' | 'date'>[] }
export interface Settings { wage: number; income: number; hours: number; emojis: string[] }
