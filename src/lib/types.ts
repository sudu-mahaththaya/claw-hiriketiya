export type Settings = {
  whatsapp_number: string;
  email: string;
  map_url: string;
  location_label: string;
  facebook_followers: string;
};

export type Artist = {
  id: number;
  name: string;
  flyer: string;
  bio: string;
  instagram: string;
  eventCount?: number;
  createdAt?: string;
  updatedAt?: string;
};

export type LineupArtist = Artist & { setTime: string; sortOrder: number };

export type Faq = { id: number; question: string; answer: string };

export type ArchiveFlyer = { id: number; src: string; caption: string };

export type GalleryItem = { src: string; caption: string; alt: string };

export type SiteGalleryItem = {
  id: number;
  src: string;
  caption: string;
  alt: string;
  sortOrder: number;
  createdAt?: string;
  updatedAt?: string;
};

export type TicketStatus = 'on_sale' | 'sold_out' | 'doors_only';
export type EventLifecycle = 'upcoming' | 'live' | 'archived';

export type EventItem = {
  id: number;
  slug: string;
  path: string;
  headline: string;
  announcement: string;
  startsAt: string;
  endsAt: string;
  date: string;
  doorsTime: string;
  endTime: string;
  doorsLabel: string;
  endLabel: string;
  day: string;
  month: string;
  year: string;
  monthShort: string;
  weekday: string;
  dateKey: string;
  shortDate: string;
  longDate: string;
  heroImage: string;
  ticketUrl: string;
  ticketNote: string;
  ticketStatus: TicketStatus;
  ticketsOnSale: boolean;
  doorNote: string;
  idRule: string;
  ageRule: string;
  entryRules: string[];
  artists: LineupArtist[];
  faqs: Faq[];
  archiveFlyers: ArchiveFlyer[];
  gallery: GalleryItem[];
  status: EventLifecycle;
  archived: boolean;
  isLive: boolean;
  campaign: string;
  createdAt: string;
  updatedAt: string;
};

export type MediaItem = {
  id: number;
  filename: string;
  originalName: string;
  mime: string;
  width: number;
  height: number;
  bytes: number;
  storage: 'seed' | 'upload';
  builtIn: boolean;
  url: string;
  createdAt: string;
};

export type PublicHome = {
  now: string;
  settings: Settings;
  gallery?: SiteGalleryItem[];
  primary: EventItem | null;
  upcoming: EventItem[];
  archive: EventItem[];
  mode: 'active' | 'archive' | 'empty';
};

export type PublicEventResponse = {
  now: string;
  settings: Settings;
  gallery?: SiteGalleryItem[];
  event: EventItem;
  upcoming: EventItem[];
  archive: EventItem[];
};

export type PublicEventsResponse = {
  now: string;
  settings: Settings;
  gallery?: SiteGalleryItem[];
  upcoming: EventItem[];
  archive: EventItem[];
};

export type StaffOverview = {
  now: string;
  settings: Settings;
  events: EventItem[];
  upcomingCount: number;
  archiveCount: number;
  artists: Artist[];
  media: MediaItem[];
  gallery: SiteGalleryItem[];
};

export type AnalyticsResponse = {
  days: number;
  totals: { ticket: number; whatsapp: number; map: number; vip: number; calendar: number; all: number };
  byPlacement: {
    placement: string;
    ticket: number;
    whatsapp: number;
    map: number;
    vip: number;
    calendar: number;
    total: number;
  }[];
  byDevice: { mobile: number; desktop: number };
  byEvent: {
    eventId: number | null;
    headline: string;
    slug: string | null;
    ticket: number;
    whatsapp: number;
    map: number;
    vip: number;
    calendar: number;
    total: number;
  }[];
  byDay: { date: string; ticket: number; whatsapp: number; map: number }[];
};
