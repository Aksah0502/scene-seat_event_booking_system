const titlePosters = [
  [/coldplay/i, '/media/events/coldplay-music-of-the-spheres.jpg'],
  [/\bbts\b/i, '/media/events/bts-press-photo.jpg'],
  [/zakir khan/i, '/media/events/zakir-khan.jpg'],
  [/gaurav gupta|anubhav(?: singh)? bassi/i, '/media/events/comedy-performer.jpg'],
  [/amit tandon|harsh gujral/i, '/media/events/stage-microphone.jpg'],
  [/hot air balloon/i, '/media/events/hot-air-balloon.jpg'],
  [/rann utsav/i, '/media/events/rann-utsav-2026-27.webp'],
  [/humare ram/i, '/media/events/humare-ram.jpg'],
  [/india art fair/i, '/media/events/india-art-fair-2027.png'],
  [/himalayan adventure/i, '/media/events/himalayan-adventure.jpg'],
  [/nh7 weekender/i, '/media/events/nh7-weekender.jpg'],
  [/mughal-e-azam/i, '/media/events/mughal-e-azam-musical.jpg'],
  [/great indian musical|delhi theatre fest/i, '/media/events/theatre-audience.jpg'],
  [/phantom/i, '/media/events/theatre-seats.jpg'],
  [/rafting|river rafting/i, '/media/events/rafting-landscape.jpg'],
  [/camping|pawna/i, '/media/events/camping-lakeside.jpg'],
  [/balloon/i, '/media/events/balloon-landscape.jpg'],
  [/art|exhibition|biennale|gallery/i, '/media/events/art-gallery-wide.jpg'],
  [/theatre|musical|phantom|lion king/i, '/media/events/theatre-seats.jpg'],
  [/amusement|wonderla|imagicaa|adventure island|worlds of wonder/i, '/media/events/amusement-park-wide.jpg'],
  [/food festival|food market/i, '/media/events/food-market.jpg'],
  [/stand.?up|comedy|live comedy/i, '/media/events/stage-microphone.jpg'],
  [/kids|family|peppa|disney|masha/i, '/media/events/family-carnival.jpg'],
  [/festival|sunburn|concert|arijit|diljit/i, '/media/events/concert-wide.jpg'],
  [/hiking|aravalli|outdoor|adventure/i, '/media/events/hiking-group.jpg'],
];

const categoryPosters = {
  'Music & Concerts': '/media/events/concert-wide.jpg',
  'Adventure & Fun': '/media/events/hiking-group.jpg',
  'Theatre Events': '/media/events/theatre-seats.jpg',
  'Art & Exhibitions': '/media/events/art-gallery-wide.jpg',
  'Stand-up Comedy': '/media/events/stage-microphone.jpg',
  'Amusement Parks': '/media/events/amusement-park-wide.jpg',
  'Kids & Family': '/media/events/family-carnival.jpg',
  'Outdoor & Festivals': '/media/events/food-festival.jpg',
};

export function getLocalEventPoster(event) {
  const title = event?.name || '';
  return titlePosters.find(([pattern]) => pattern.test(title))?.[1]
    || categoryPosters[event?.category]
    || '/media/events/concert-crowd.jpg';
}

export function getEventPoster(event) {
  return event?.posterUrl || getLocalEventPoster(event);
}
