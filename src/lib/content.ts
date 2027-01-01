import type { SiteContent } from './types';

export const DEFAULT_SITE_CONTENT: SiteContent = {
  experience: {
    eyebrow: '02 — Experience',
    heading: 'One address.\nThree ways to night.',
    lead:
      'CLAW is a restaurant, a lounge and a club under a single sculpted roof. Start where you like — most nights, you’ll end up on the floor.',
    cards: [
      {
        img: '/images/club-cocktail.webp',
        alt: 'A red cocktail under the lights at CLAW',
        num: 'I · RESTAURANT',
        title: 'Restaurant',
        text: 'The night begins at the table. Settle in, eat well and let the music from upstairs pull you on.',
        cta: 'Request a table',
        href: '#reserve',
      },
      {
        img: '/images/club-red-lounge.webp',
        alt: "CLAW's red lounge with fairy lights and a neon ring",
        num: 'II · LOUNGE',
        title: 'Lounge',
        text: 'A room washed in red, under a ceiling of stars. Drinks, conversation and a view of the floor as it fills.',
        cta: 'Request the lounge',
        href: '#reserve',
      },
      {
        img: '/images/club-night-floor.webp',
        alt: "CLAW's club floor with beams, mirror balls and a neon arch",
        num: 'III · CLUB',
        title: 'Club',
        text: 'Beams, mirror balls and a sound system that carries the rhythm of the ocean. This is where Hiriketiya dances.',
        cta: 'Tickets & VIP',
        href: '#tickets',
      },
    ],
  },
  tickets: {
    eyebrow: '03 — Tickets & VIP',
    heading: 'Tickets for the night.\nA table for the whole evening.',
    lead:
      'Tickets are sold through our official ticketing partner today. Direct ticketing on CLAW is being prepared — until it arrives, every ticket link on this page takes you to the official listing.',
    phaseOneTitle: 'Tickets via mytickets.lk',
    phaseOneText: 'Tickets for CLAW nights are sold through our official ticketing partner',
    phaseTwoTitle: 'Ticketing on CLAW',
    phaseTwoText:
      'Direct ticketing with instant confirmation — the next step for CLAW. When it opens, tickets will be bought right here.',
    vipEyebrow: 'VIP — VIP tables',
    vipHeading: "Tell us the night. We’ll reply with options.",
    vipTiers: [
      { title: 'VIP table on the floor', text: 'A table in the middle of the room, steps from the dance floor.' },
      { title: 'Lounge table', text: 'The red lounge and its ceiling of stars — drinks with a view of the floor.' },
      { title: 'Dinner in the restaurant', text: 'Start the evening at a table before the music takes over.' },
    ],
    vipNote:
      'Options and availability are confirmed by our team on WhatsApp. No prices are listed here because they depend on the night.',
  },
  visit: {
    eyebrow: '06 — Reservations',
    heading: 'Request your night.',
    lead:
      "Tell us when you’re coming and where you’d like to be — the restaurant, the lounge or a table on the club floor. Your request opens in WhatsApp with everything filled in.",
    hoursText: 'Vary by event. Event times are shown on each flyer — for any other night, ask on WhatsApp.',
  },
  faq: [
    {
      q: 'Where exactly is CLAW?',
      a: 'CLAW is in Hiriketiya, on Sri Lanka’s south coast. The entrance is up the spiral staircase beneath the CLAW sign, inside the gold-lit wave-shaped building. Use the map link in the contact list.',
    },
    {
      q: 'How do I buy tickets?',
      a: 'Tickets for CLAW’s ticketed events are sold through our official ticketing partner, mytickets.lk. That page has the latest line-ups and door times.',
    },
    {
      q: 'Can I reserve a table?',
      a: 'You can send a reservation request or message us on WhatsApp with your date and group size. It is a request, not a confirmed booking — the team confirms by WhatsApp reply.',
    },
    {
      q: 'What time do you open?',
      a: 'Hours vary by event. The times for each event are printed on its flyer — for any other night, ask on WhatsApp.',
    },
    {
      q: 'How much are VIP tables?',
      a: 'Options depend on the night, so we quote each enquiry individually. Send a VIP enquiry on WhatsApp and the team will reply with what is available.',
    },
    {
      q: 'Do you host private celebrations?',
      a: 'For birthdays, group nights and other celebrations, send us the date, the occasion and your group size on WhatsApp and the team will let you know what is possible.',
    },
  ],
};
