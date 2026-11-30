import { rooms } from '../data/hotel.js';

export const limits = { minNights: 1, maxNights: 30, horizon: 365, guestsPerRoom: 3, guests: 6, blackout: [] };
export const emptyStay = { checkin: '', checkout: '', adults: 2, children: 0, ages: [], roomIds: [] };
export const bookingMode = 'demo';

export const demoRoomRates = {
  'sea-islands': 5400,
  'deluxe-sea': 6200,
  'double-city': 4100,
  'garden-twin': 4500,
  'garden-triple': 4600,
  'triple-city': 4800,
  'sea-attic': 6400,
  'small-attic': 3800,
  'mountain-attic': 4000,
};

export const demoRatePlans = [
  {
    id: 'flexible',
    multiplier: 1,
    directDiscount: 0.15,
    title: ['Esnek Plan · Kahvaltı Dahil', 'Flexible Rate · Breakfast Included', 'Flexibel · Inkl. Frühstück'],
    perk: [
      'Girişten 7 gün öncesine kadar ücretsiz değişiklik (Demo)',
      'Free date adjustment up to 7 days prior (Demo)',
      'Kostenlose Umbuchung bis 7 Tage vor Anreise (Demo)',
    ],
  },
  {
    id: 'early',
    multiplier: 0.92,
    directDiscount: 0.15,
    title: ['Ön Ödemeli Plan · Kahvaltı Dahil', 'Advance Plan · Breakfast Included', 'Frühbucher-Tarif · Inkl. Frühstück'],
    perk: [
      'Ek %8 erken planlama demo kur avantajı',
      'Extra 8% advance planning demo rate',
      'Zusätzlicher 8 % Frühbucher-Demo-Vorteil',
    ],
  },
];

const dayMs = 86400000;

export const dateKey = date => date.toISOString().slice(0, 10);
export const asDate = key => new Date(key + 'T00:00:00Z');
export const shiftDay = (key, days) => dateKey(new Date(asDate(key).getTime() + days * dayMs));
export const nightsBetween = (start, end) => start && end ? (asDate(end) - asDate(start)) / dayMs : 0;
export const todayInKas = () => {
  const fields = new Intl.DateTimeFormat('en', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts();
  const part = type => fields.find(field => field.type === type).value;
  return part('year') + '-' + part('month') + '-' + part('day');
};
const validDate = key => /^\d{4}-\d{2}-\d{2}$/.test(key ?? '') && Number.isFinite(asDate(key).getTime()) && dateKey(asDate(key)) === key;

export function formatDay(key, locale, options = { day: 'numeric', month: 'short' }) {
  return new Intl.DateTimeFormat(locale, { timeZone: 'UTC', ...options }).format(asDate(key));
}

export function allowedDate(key, today = todayInKas()) {
  return validDate(key) && key >= today && key <= shiftDay(today, limits.horizon);
}

export function allowedRange(start, end, today = todayInKas()) {
  if (!allowedDate(start, today) || !allowedDate(end, today)) return false;
  const nights = nightsBetween(start, end);
  return nights >= limits.minNights && nights <= limits.maxNights && !limits.blackout.some(day => day >= start && day < end);
}

export function readStay(raw, today = todayInKas()) {
  const checkin = allowedDate(raw?.checkin, today) && !limits.blackout.includes(raw.checkin) ? raw.checkin : '';
  const checkout = checkin && allowedRange(checkin, raw?.checkout, today) ? raw.checkout : '';
  const adults = Number.isInteger(raw?.adults) && raw.adults >= 1 && raw.adults <= limits.guests ? raw.adults : emptyStay.adults;
  const children = Number.isInteger(raw?.children) && raw.children >= 0 && raw.children + adults <= limits.guests ? raw.children : 0;
  const ages = Array.from({ length: children }, (_, index) => Number.isInteger(raw?.ages?.[index]) && raw.ages[index] >= 0 && raw.ages[index] <= 17 ? raw.ages[index] : '');
  const selected = Array.isArray(raw?.roomIds) ? raw.roomIds : [raw?.roomId];
  const roomIds = selected.slice(0, roomCountFor({ adults, children })).map(id => rooms.some(room => room.id === id) ? id : '');
  return { checkin, checkout, adults, children, ages, roomIds };
}

export const roomCountFor = stay => Math.ceil((stay.adults + stay.children) / limits.guestsPerRoom);

export function roomSlotsFor(stay) {
  const count = roomCountFor(stay);
  const guests = stay.adults + stay.children;
  return Array.from({ length: count }, (_, index) => Math.floor(guests / count) + Number(index < guests % count));
}

export function roomOptionsFor(stay) {
  return roomSlotsFor(stay).map(guests => ({ guests, rooms: rooms.filter(room => room.maxGuests === null || room.maxGuests >= guests) }));
}

export function demoUnitsForDay(room, dateStr, today = todayInKas()) {
  if (!room || !allowedDate(dateStr, today)) return 0;
  const total = room.roomNumbers.length;
  const offset = Math.max(0, Math.round(nightsBetween(today, dateStr)));
  const index = rooms.findIndex(entry => entry.id === room.id);

  // Near-term dates stay reliably open for multi-room demos while keeping one attic sample sold out for realism.
  if (offset <= 5) {
    if (room.id === 'mountain-attic' && (offset === 2 || offset === 3)) return 0;
    if (total >= 3) return offset % 4 === 0 ? total : Math.max(2, total - 1);
    return 1;
  }

  // Keep core multi-unit categories open across demo dates so every stay remains bookable in preview.
  if (room.id === 'sea-islands' || room.id === 'deluxe-sea' || room.id === 'triple-city') {
    const busy = offset % 10 >= 8 || offset % 13 === 11;
    return busy ? Math.max(1, total - 2) : Math.max(2, total - ((offset + index) % 2));
  }

  const wave = (offset * 7 + index * 13) % 11;
  if (offset % 10 >= 8 && offset % 10 <= 9) {
    if (total === 1) return wave < 6 ? 0 : 1;
    return wave < 4 ? 0 : Math.max(1, total - (wave % total));
  }
  if (total === 1 && wave === 0) return 0;
  return Math.max(1, total - (wave % 2));
}

export function demoStayAvailability(room, checkin, checkout, today = todayInKas()) {
  const totalUnits = room.roomNumbers.length;
  const nights = Math.max(1, Math.round(nightsBetween(checkin, checkout)));
  if (!allowedRange(checkin, checkout, today)) {
    return {
      totalUnits,
      availableUnits: totalUnits,
      available: true,
      assignedRoomNumber: room.roomNumbers[0],
      nextAvailableStart: null,
    };
  }
  let availableUnits = totalUnits;
  for (let i = 0; i < nights; i++) {
    const units = demoUnitsForDay(room, shiftDay(checkin, i), today);
    if (units < availableUnits) availableUnits = units;
  }

  let nextAvailableStart = null;
  if (availableUnits <= 0) {
    for (let shift = 1; shift <= 14; shift++) {
      const candidate = shiftDay(checkin, shift);
      if (!allowedRange(candidate, shiftDay(candidate, nights), today)) continue;
      let ok = true;
      for (let i = 0; i < nights; i++) {
        if (demoUnitsForDay(room, shiftDay(candidate, i), today) <= 0) {
          ok = false;
          break;
        }
      }
      if (ok) {
        nextAvailableStart = candidate;
        break;
      }
    }
  }

  const shiftIdx = Math.max(0, totalUnits - Math.max(1, availableUnits));
  return {
    totalUnits,
    availableUnits,
    available: availableUnits > 0,
    assignedRoomNumber: room.roomNumbers[Math.min(shiftIdx, room.roomNumbers.length - 1)],
    nextAvailableStart,
  };
}

export function demoCalendarDayStatus(dateStr, today = todayInKas(), roomId = null) {
  if (!allowedDate(dateStr, today)) return 'past';
  if (roomId) {
    const room = rooms.find(entry => entry.id === roomId);
    if (!room) return 'open';
    const units = demoUnitsForDay(room, dateStr, today);
    if (units <= 0) return 'full';
    if (room.roomNumbers.length > 1 && units === 1) return 'limited';
    return 'open';
  }
  let totalOpen = 0;
  for (const room of rooms) {
    totalOpen += demoUnitsForDay(room, dateStr, today);
  }
  if (totalOpen <= 0) return 'full';
  return totalOpen <= 11 ? 'limited' : 'open';
}

export function demoRoomRate(roomId, ratePlanId = 'flexible') {
  const rackNightly = demoRoomRates[roomId] ?? 4500;
  const plan = demoRatePlans.find(entry => entry.id === ratePlanId) ?? demoRatePlans[0];
  const planNightly = Math.round(rackNightly * plan.multiplier);
  const directNightly = Math.round(planNightly * (1 - plan.directDiscount));
  return { rackNightly, planNightly, directNightly, plan };
}

export function demoQuoteFor(selectedRooms, nights, ratePlanId = 'flexible') {
  const safeNights = Math.max(1, nights || 1);
  const plan = demoRatePlans.find(entry => entry.id === ratePlanId) ?? demoRatePlans[0];
  const lines = selectedRooms.filter(Boolean).map(room => {
    const { rackNightly, planNightly, directNightly } = demoRoomRate(room.id, ratePlanId);
    return {
      room,
      rackTotal: rackNightly * safeNights,
      planTotal: planNightly * safeNights,
      directTotal: directNightly * safeNights,
      directNightly,
    };
  });
  const planSubtotal = lines.reduce((sum, line) => sum + line.planTotal, 0);
  const total = lines.reduce((sum, line) => sum + line.directTotal, 0);
  const directSavings = planSubtotal - total;
  return { plan, nights: safeNights, lines, planSubtotal, directSavings, total };
}

export function demoScenarioPresets(today = todayInKas()) {
  return [
    {
      id: 'open',
      label: ['Açık Sezon · 3 Gece', 'Open Season · 3 Nights', 'Offene Saison · 3 Nächte'],
      stay: { checkin: shiftDay(today, 1), checkout: shiftDay(today, 4), adults: 2, children: 0, ages: [], roomIds: [] },
    },
    {
      id: 'busy',
      label: ['Yoğun Hafta Sonu · Sınırlı Stok', 'Busy Weekend · Limited Stock', 'Beliebtes Wochenende · Begrenzt'],
      stay: { checkin: shiftDay(today, 9), checkout: shiftDay(today, 12), adults: 2, children: 0, ages: [], roomIds: [] },
    },
    {
      id: 'family',
      label: ['2 Oda · 4 Misafir', '2 Rooms · 4 Guests', '2 Zimmer · 4 Gäste'],
      stay: { checkin: shiftDay(today, 2), checkout: shiftDay(today, 5), adults: 4, children: 0, ages: [], roomIds: [] },
    },
  ];
}

export function officialBookingUrl(stay, locale) {
  const url = new URL(locale, 'https://lale-hotel.hmshotel.net/');
  url.search = new URLSearchParams({
    checkin: stay.checkin, checkout: stay.checkout, adult: String(stay.adults), child: String(stay.children),
  });
  if (stay.children && stay.ages.length === stay.children && stay.ages.every(age => Number.isInteger(age) && age <= 16)) {
    url.searchParams.set('childAges', stay.ages.join(','));
  }
  return url.href;
}