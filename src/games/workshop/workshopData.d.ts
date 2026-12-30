// اعلان نوع برای دادهٔ خالص کارگاه (پیاده‌سازی در workshopData.js)

export interface WorkshopLayer {
  id: string;
  fa: string;
  en: string;
  color: string;
  span: [number, number];
  desc: string;
  fact: string;
}

export interface WorkshopBody {
  id: string;
  fa: string;
  en: string;
  type: string;
  color: string;
  color2?: string;
  dark?: string;
  glow?: boolean;
  tagline: string;
  summary: string;
  layers: WorkshopLayer[];
}

export const WORKSHOP_BODIES: WorkshopBody[];
export const WORKSHOP_BY_ID: Record<string, WorkshopBody>;
export const WORKSHOP_QUIZ: { q: string; options: string[]; answer: number; explain: string }[];
export function totalWorkshopLayers(): number;
