export type PageId =
  | 'home'
  | 'dashboard'
  | 'assistant'
  | 'explore'
  | 'planner'
  | 'flights'
  | 'hotels'
  | 'itinerary'
  | 'budget'
  | 'map'
  | 'trips'
  | 'profile'
  | 'auth';

export interface UserPreferences {
  travelStyle: string[];
  dietary: string;
  preferredBudget: string;
  currency: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  avatarUrl: string;
  homeCity: string;
  preferences: UserPreferences;
  createdAt: string;
  updatedAt: string;
}

export interface BudgetBreakdown {
  transportation: number;
  hotel: number;
  food: number;
  activities: number;
  other: number;
}

export interface TripRecord {
  id: string;
  userId: string;
  title: string;
  origin: string;
  destination: string;
  startDate: string;
  endDate: string;
  travellers: number;
  preferences: string[];
  budgetInr: number;
  budgetBreakdown: BudgetBreakdown;
  notes: string;
  status: 'Planning' | 'Confirmed' | 'Completed';
  createdAt: string;
  updatedAt: string;
}

export interface ItinerarySlot {
  title: string;
  description: string;
  location: string;
  costInr: number;
  foodTip?: string;
}

export interface ItineraryDay {
  day: number;
  date?: string;
  theme: string;
  morning: ItinerarySlot;
  afternoon: ItinerarySlot;
  evening: ItinerarySlot;
  foodRecommendations: string[];
  estimatedDailyCostInr: number;
}

export interface ItineraryRecord {
  id: string;
  userId: string;
  tripId?: string;
  title: string;
  destination: string;
  daysCount: number;
  travellers: number;
  budgetInr: number;
  summary: string;
  days: ItineraryDay[];
  budgetBreakdown: BudgetBreakdown;
  travelTips: string[];
  createdAt: string;
}

export interface SavedDestinationRecord {
  id: string;
  userId: string;
  destinationId: string;
  name: string;
  country: string;
  category: string;
  estimatedCostInr: number;
  bestTime: string;
  imageKey: string;
  notes: string;
  savedAt: string;
}

export interface SuggestedPlan {
  title: string;
  destination: string;
  origin?: string;
  daysCount: number;
  travellers: number;
  estimatedBudgetInr: number;
  summary: string;
  highlights: string[];
}

export interface ChatAttachment {
  name: string;
  mimeType: string;
  url: string;
  kind: 'image' | 'document';
}

export interface ChatMessageRecord {
  id: string;
  userId: string;
  role: 'user' | 'assistant';
  content: string;
  attachment?: ChatAttachment;
  suggestedPlan?: SuggestedPlan;
  createdAt: string;
}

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

export interface DashboardPayload {
  user: UserProfile;
  stats: {
    tripCount: number;
    savedCount: number;
    itineraryCount: number;
    chatCount: number;
    totalEstimatedBudgetInr: number;
  };
  upcomingTrips: TripRecord[];
  savedDestinations: SavedDestinationRecord[];
  recentItineraries: ItineraryRecord[];
}

export interface DestinationItem {
  id: string;
  name: string;
  region: string;
  country: string;
  category: 'Beaches' | 'Mountains' | 'Heritage' | 'Islands' | 'Nature' | 'Cities';
  description: string;
  attractions: string[];
  bestTime: string;
  recommendedDays: number;
  estimatedCostInr: number;
  imageKey: string;
  imageUrl?: string;
  lat: number;
  lng: number;
  accentGradient: string;
  coordinatesLabel: string;
  popular: boolean;
}
