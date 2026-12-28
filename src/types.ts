export const roles = ["tank", "damage", "support"] as const;
export type Role = (typeof roles)[number];
export type Format = 5 | 6;
export type Style = "Poke" | "Dive" | "Brawl";
export type Team = "allies" | "enemies";
export interface Hero {
  id: string;
  name: string;
  role: Role;
  style: Style;
  range: number;
  traits: string[];
  plan: string;
  source: string;
}
export interface Kit {
  abilities: string[];
  reserve: string;
  ultimate: string;
}
export interface Arena {
  id: string;
  name: string;
  mode: string;
  height: number;
  distance: number;
  open: number;
  indoors: number;
  choke: number;
  cover: number;
  flank: number;
  highground: number;
  rotation: number;
  styles: Record<Style, number>;
  source: string;
}
export interface Stat {
  win: number;
  sample?: number;
}
export interface Stats {
  date: string;
  format: Format;
  maps: Record<string, { source: string; values: Record<string, Stat> }>;
}
export type Weights = [number, number, number];
export interface Preferences {
  pool: Record<Role, string[]>;
  main: Record<Role, string>;
  mastery: Record<string, number>;
  priority: boolean;
  influence: number;
  weights: Record<Role, Record<Format, Weights>>;
  compact: boolean;
  role: Role;
  format: Format;
}
export interface Match {
  current: string;
  charge: number;
  map: string;
  side: string;
  section: string;
  allies: Record<string, string>;
  enemies: Record<string, string>;
  banned: string[];
  unavailable: string[];
}
export interface Pair {
  slot?: number;
  specific?: boolean;
  hero: Hero;
  score: number;
  reason: string;
  weight: number;
}
export interface Result {
  tactical: number | null;
  context: { points: number; reason: string }[];
  hero: Hero;
  score: number;
  counter: number | null;
  map: number | null;
  synergy: number | null;
  mastery: number;
  confidence: string;
  opponents: Pair[];
  partners: Pair[];
  stat?: Stat;
  explanation: string;
  pros: string;
  cons: string;
}
