export type CitySpace = {
  id: string
  name: string
  short: string
  kind: 'start' | 'city' | 'transport' | 'card' | 'special' | 'fee'
  price?: number
  set?: string
  fee?: number
}

export const CITY_SPACES: readonly CitySpace[] = [
  { id: 'start', name: 'Start', short: 'START', kind: 'start' },
  { id: 'shillong', name: 'Shillong', short: 'Shillong', kind: 'city', price: 5000, set: 'Hills' },
  { id: 'khabar-1', name: 'Khabar', short: 'Khabar', kind: 'card' },
  { id: 'shimla', name: 'Shimla', short: 'Shimla', kind: 'city', price: 7000, set: 'Hills' },
  { id: 'auto-stand', name: 'Auto Stand', short: 'Auto', kind: 'transport', price: 15000 },
  { id: 'varanasi', name: 'Varanasi', short: 'Varanasi', kind: 'city', price: 9000, set: 'Rivers' },
  { id: 'kolkata', name: 'Kolkata', short: 'Kolkata', kind: 'city', price: 11000, set: 'Rivers' },
  { id: 'monsoon-jam', name: 'Monsoon Jam', short: 'Monsoon', kind: 'special' },
  { id: 'mysuru', name: 'Mysuru', short: 'Mysuru', kind: 'city', price: 13000, set: 'Royal' },
  { id: 'udaipur', name: 'Udaipur', short: 'Udaipur', kind: 'city', price: 13000, set: 'Royal' },
  { id: 'khabar-2', name: 'Khabar', short: 'Khabar', kind: 'card' },
  { id: 'jaipur', name: 'Jaipur', short: 'Jaipur', kind: 'city', price: 15000, set: 'Royal' },
  { id: 'local-train', name: 'Local Train', short: 'Train', kind: 'transport', price: 15000 },
  { id: 'toll-plaza', name: 'Toll Plaza', short: 'Toll', kind: 'fee', fee: 10000 },
  { id: 'chai-break', name: 'Chai Break', short: 'Chai', kind: 'special' },
  { id: 'kochi', name: 'Kochi', short: 'Kochi', kind: 'city', price: 17000, set: 'Coast' },
  { id: 'goa', name: 'Goa', short: 'Goa', kind: 'city', price: 17000, set: 'Coast' },
  { id: 'khabar-3', name: 'Khabar', short: 'Khabar', kind: 'card' },
  { id: 'chennai', name: 'Chennai', short: 'Chennai', kind: 'city', price: 19000, set: 'Coast' },
  { id: 'ferry', name: 'Ferry', short: 'Ferry', kind: 'transport', price: 15000 },
  { id: 'electricity', name: 'Electricity Bill', short: 'Electric', kind: 'fee', fee: 15000 },
  { id: 'mela', name: 'Mela', short: 'Mela', kind: 'special' },
  { id: 'hyderabad', name: 'Hyderabad', short: 'Hyderabad', kind: 'city', price: 22000, set: 'Tech' },
  { id: 'bengaluru', name: 'Bengaluru', short: 'Bengaluru', kind: 'city', price: 24000, set: 'Tech' },
  { id: 'khabar-4', name: 'Khabar', short: 'Khabar', kind: 'card' },
  { id: 'airport', name: 'Airport', short: 'Airport', kind: 'transport', price: 15000 },
  { id: 'delhi', name: 'Delhi', short: 'Delhi', kind: 'city', price: 28000, set: 'Metro' },
  { id: 'mumbai', name: 'Mumbai', short: 'Mumbai', kind: 'city', price: 32000, set: 'Metro' },
]

export const CITY_SET_ORDER = ['Hills', 'Rivers', 'Royal', 'Coast', 'Tech', 'Metro'] as const
export const TRANSPORT_INDEXES = CITY_SPACES.map((space, index) => space.kind === 'transport' ? index : -1).filter((index) => index >= 0)

export function boardCell(index: number): { row: number; col: number } {
  if (index <= 9) return { row: 0, col: index }
  if (index <= 14) return { row: index - 9, col: 9 }
  if (index <= 22) return { row: 5, col: 23 - index }
  return { row: 28 - index, col: 0 }
}

export function moneyInr(value: number): string {
  return `₹${new Intl.NumberFormat('en-IN').format(Math.max(0, Math.round(value)))}`
}

export function shortMoney(value: number): string {
  if (value >= 100000) return `₹${(value / 100000).toFixed(value % 100000 ? 1 : 0)}L`
  if (value >= 1000) return `₹${Math.round(value / 1000)}K`
  return `₹${value}`
}

export function setSpaces(set: string): number[] {
  return CITY_SPACES.map((space, index) => space.set === set ? index : -1).filter((index) => index >= 0)
}
