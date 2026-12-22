export interface FlightResult {
  id: string;
  airline: string;
  flightNumber: string;
  departureCity: string;
  arrivalCity: string;
  departureTime: string;
  arrivalTime: string;
  duration: string;
  stops: string;
  cabinClass: string;
  pricePerPassengerInr: number;
  totalPriceInr: number;
  provider: string;
  bookingUrl: string;
  baggage: string;
  isDemoData: true;
}

export interface HotelResult {
  id: string;
  name: string;
  destination: string;
  neighborhood: string;
  rating: number;
  reviewCount: number;
  pricePerNightInr: number;
  totalPriceInr: number;
  nights: number;
  facilities: string[];
  imageKey: string;
  provider: string;
  bookingUrl: string;
  roomType: string;
  isDemoData: true;
}

const CITY_CODES: Record<string, string> = {
  bengaluru: 'BLR',
  bangalore: 'BLR',
  mumbai: 'BOM',
  delhi: 'DEL',
  'new delhi': 'DEL',
  hyderabad: 'HYD',
  chennai: 'MAA',
  kolkata: 'CCU',
  pune: 'PNQ',
  ahmedabad: 'AMD',
  jaipur: 'JAI',
  goa: 'GOI',
  kochi: 'COK',
  cochin: 'COK',
  alleppey: 'COK',
  kerala: 'COK',
  leh: 'IXL',
  ladakh: 'IXL',
  srinagar: 'SXR',
  udaipur: 'UDR',
  varanasi: 'VNS',
  bali: 'DPS',
  singapore: 'SIN',
  dubai: 'DXB',
  tokyo: 'HND',
  bangkok: 'BKK',
  paris: 'CDG',
  london: 'LHR',
  maldives: 'MLE',
  portblair: 'IXZ',
  andaman: 'IXZ',
  manali: 'KUU',
};

function getCode(city: string): string {
  const key = city.trim().toLowerCase();
  for (const [k, v] of Object.entries(CITY_CODES)) {
    if (key.includes(k)) return v;
  }
  return city.trim().slice(0, 3).toUpperCase() || 'DEL';
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function getDemoFlights(params: {
  origin: string;
  destination: string;
  date: string;
  passengers: number;
}): FlightResult[] {
  const originCode = getCode(params.origin);
  const destCode = getCode(params.destination);
  const international = ['DPS', 'SIN', 'DXB', 'HND', 'BKK', 'CDG', 'LHR', 'MLE'].includes(destCode);
  const seed = hashSeed(`${originCode}-${destCode}-${params.date}`);

  const baseFare = international ? 14800 + (seed % 9000) : 3400 + (seed % 2600);
  const encodedQuery = encodeURIComponent(`flights from ${params.origin} to ${params.destination} on ${params.date}`);
  const googleFlightsUrl = `https://www.google.com/travel/flights?q=${encodedQuery}`;

  const airlines = international
    ? [
        { airline: 'IndiGo', code: '6E', provider: 'IndiGo Direct (Demo)', stops: '1 Stop (SIN/BKK)', duration: '7h 45m', factor: 1.0, baggage: '20 kg check-in' },
        { airline: 'Air India', code: 'AI', provider: 'MakeMyTrip (Demo)', stops: 'Non-stop', duration: '5h 20m', factor: 1.24, baggage: '25 kg check-in' },
        { airline: 'Singapore Airlines', code: 'SQ', provider: 'Cleartrip (Demo)', stops: '1 Stop (Changi)', duration: '8h 15m', factor: 1.48, baggage: '30 kg check-in' },
        { airline: 'Emirates / Partner', code: 'EK', provider: 'Skyscanner (Demo)', stops: '1 Stop', duration: '9h 05m', factor: 1.62, baggage: '30 kg check-in' },
        { airline: 'Vistara / Air India Express', code: 'IX', provider: 'Ixigo (Demo)', stops: '1 Stop', duration: '8h 40m', factor: 0.94, baggage: '20 kg check-in' },
      ]
    : [
        { airline: 'IndiGo', code: '6E', provider: 'IndiGo Direct (Demo)', stops: 'Non-stop', duration: '1h 55m', factor: 1.0, baggage: '15 kg check-in' },
        { airline: 'Air India Express', code: 'IX', provider: 'Ixigo (Demo)', stops: 'Non-stop', duration: '2h 05m', factor: 0.92, baggage: '15 kg check-in' },
        { airline: 'Akasa Air', code: 'QP', provider: 'MakeMyTrip (Demo)', stops: 'Non-stop', duration: '2h 10m', factor: 0.97, baggage: '15 kg check-in' },
        { airline: 'Air India', code: 'AI', provider: 'Cleartrip (Demo)', stops: 'Non-stop', duration: '1h 50m', factor: 1.18, baggage: '20 kg check-in' },
        { airline: 'SpiceJet', code: 'SG', provider: 'Goibibo (Demo)', stops: '1 Stop', duration: '4h 15m', factor: 0.86, baggage: '15 kg check-in' },
      ];

  const depTimes = ['06:15', '08:40', '11:25', '15:10', '19:45'];
  const arrTimes = international
    ? ['16:30', '16:30', '22:10', '02:45+1', '06:55+1']
    : ['08:10', '10:45', '13:35', '17:00', '23:55'];

  return airlines.map((item, idx) => {
    const perPax = Math.round((baseFare * item.factor + idx * 140) / 100) * 100;
    return {
      id: `demo-flight-${idx}-${seed}`,
      airline: item.airline,
      flightNumber: `${item.code}-${204 + ((seed + idx * 37) % 690)}`,
      departureCity: `${params.origin} (${originCode})`,
      arrivalCity: `${params.destination} (${destCode})`,
      departureTime: depTimes[idx],
      arrivalTime: arrTimes[idx],
      duration: item.duration,
      stops: item.stops,
      cabinClass: 'Economy',
      pricePerPassengerInr: perPax,
      totalPriceInr: perPax * Math.max(1, params.passengers),
      provider: item.provider,
      bookingUrl: googleFlightsUrl,
      baggage: item.baggage,
      isDemoData: true,
    };
  });
}

export function getDemoHotels(params: {
  destination: string;
  checkIn: string;
  checkOut: string;
  guests: number;
}): HotelResult[] {
  const destLower = params.destination.toLowerCase();
  const seed = hashSeed(`${destLower}-${params.checkIn}-${params.checkOut}`);

  const d1 = new Date(params.checkIn);
  const d2 = new Date(params.checkOut);
  const nights =
    !Number.isNaN(d1.getTime()) && !Number.isNaN(d2.getTime()) && d2 > d1
      ? Math.max(1, Math.round((d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24)))
      : 2;

  let imageKey = 'hero';
  if (destLower.includes('kerala') || destLower.includes('alleppey') || destLower.includes('kochi') || destLower.includes('munnar')) {
    imageKey = 'kerala';
  } else if (destLower.includes('jaipur') || destLower.includes('udaipur') || destLower.includes('rajasthan')) {
    imageKey = 'jaipur';
  } else if (destLower.includes('ladakh') || destLower.includes('leh') || destLower.includes('manali')) {
    imageKey = 'ladakh';
  } else if (destLower.includes('goa')) {
    imageKey = 'goa';
  } else if (destLower.includes('bali') || destLower.includes('andaman') || destLower.includes('maldives')) {
    imageKey = 'bali';
  }

  const extraRooms = Math.max(1, Math.ceil(params.guests / 2));
  const queryUrl = `https://www.google.com/travel/hotels/${encodeURIComponent(params.destination)}`;

  const templates = [
    {
      name: `Azure Courtyard Suites`,
      neighborhood: 'Central District',
      rating: 4.7,
      reviewCount: 418,
      baseNight: 6200,
      roomType: 'Deluxe King Room · Breakfast Included',
      facilities: ['Free Wi-Fi', 'Breakfast', 'Pool', 'Airport Shuttle'],
      provider: 'Booking.com (Demo)',
      photoKey: imageKey === 'ladakh' ? 'hotel_mountain' : imageKey === 'jaipur' ? 'hotel_heritage' : imageKey === 'kerala' ? 'hotel_backwater' : 'hotel_azure',
    },
    {
      name: `Harbourview Boutique Retreat`,
      neighborhood: 'Scenic Promenade',
      rating: 4.8,
      reviewCount: 289,
      baseNight: 9400,
      roomType: 'Horizon Terrace Suite',
      facilities: ['Sea / Valley View', 'Spa', 'Restaurant', 'Free Wi-Fi'],
      provider: 'MakeMyTrip (Demo)',
      photoKey: 'hotel_azure',
    },
    {
      name: `Palm & Stone Residency`,
      neighborhood: 'Old Quarter',
      rating: 4.4,
      reviewCount: 612,
      baseNight: 3600,
      roomType: 'Standard Twin Room',
      facilities: ['Free Wi-Fi', 'Air Conditioning', '24h Desk', 'Cafe'],
      provider: 'Agoda (Demo)',
      photoKey: 'hotel_heritage',
    },
    {
      name: `Turquoise Horizon Resort`,
      neighborhood: 'Quiet Waterfront',
      rating: 4.9,
      reviewCount: 194,
      baseNight: 12800,
      roomType: 'Private Plunge Villa',
      facilities: ['Infinity Pool', 'Breakfast', 'Spa', 'Yoga Deck', 'Parking'],
      provider: 'Expedia (Demo)',
      photoKey: 'hotel_backwater',
    },
    {
      name: `Cedar Peak Lodge`,
      neighborhood: 'Scenic Overlook',
      rating: 4.6,
      reviewCount: 147,
      baseNight: 4400,
      roomType: 'Valley Balcony Suite',
      facilities: ['Free Wi-Fi', 'Mountain View', 'Cafe', 'Bicycle Rental'],
      provider: 'Goibibo (Demo)',
      photoKey: 'hotel_mountain',
    },
    {
      name: `Grand Meridian Heritage`,
      neighborhood: 'Heritage Square',
      rating: 4.5,
      reviewCount: 530,
      baseNight: 5100,
      roomType: 'Superior Queen Room',
      facilities: ['Courtyard Dining', 'Free Wi-Fi', 'Gym', 'Concierge'],
      provider: 'Cleartrip (Demo)',
      photoKey: 'hotel_heritage',
    },
  ];

  return templates.map((t, idx) => {
    const perNight = Math.round((t.baseNight + ((seed + idx * 311) % 900)) / 100) * 100;
    return {
      id: `demo-hotel-${idx}-${seed}`,
      name: `${t.name}, ${params.destination.split(',')[0].trim()}`,
      destination: params.destination,
      neighborhood: t.neighborhood,
      rating: t.rating,
      reviewCount: t.reviewCount,
      pricePerNightInr: perNight,
      totalPriceInr: perNight * nights * extraRooms,
      nights,
      facilities: t.facilities,
      imageKey: t.photoKey,
      provider: t.provider,
      bookingUrl: queryUrl,
      roomType: t.roomType,
      isDemoData: true,
    };
  });
}
