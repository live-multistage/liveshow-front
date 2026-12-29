import type { FaqCategory, FaqEntry } from '../types/faq.types';

export const FAQ_CATEGORIES: { id: FaqCategory; photo: string }[] = [
  { id: 'tickets', photo: '/institutional/festival-day.jpg' },
  { id: 'streaming', photo: '/institutional/hero-crowd.jpg' },
  { id: 'replays', photo: '/institutional/dj.jpg' },
  { id: 'account', photo: '/institutional/club.jpg' },
];

// A ordem aqui é a ordem na página, dentro de cada assunto.
export const FAQS: FaqEntry[] = [
  { id: 'findEvent', category: 'tickets' },
  { id: 'venueTicket', category: 'tickets' },
  { id: 'refund', category: 'tickets' },
  { id: 'streamDown', category: 'streaming' },
  { id: 'cameraAngles', category: 'streaming' },
  { id: 'replayWindow', category: 'replays' },
  { id: 'replayAngles', category: 'replays' },
  { id: 'devices', category: 'account' },
];
