import { GoogleGenAI } from '@google/genai';
import type { BudgetBreakdown, ChatMessageRecord, ItineraryDay } from './store.ts';

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured. Add it in Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export interface ChatAttachmentInput {
  name: string;
  mimeType: string;
  base64Data: string;
  kind: 'image' | 'document';
}

export interface ChatResponsePayload {
  reply: string;
  suggestedPlan?: ChatMessageRecord['suggestedPlan'];
  followUpSuggestions: string[];
}

export async function runTravelAssistantChat(params: {
  message: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  userPreferences?: {
    homeCity?: string;
    travelStyle?: string[];
    dietary?: string;
    preferredBudget?: string;
  };
  attachment?: ChatAttachmentInput;
}): Promise<ChatResponsePayload> {
  const ai = getClient();

  const prefLines = [
    params.userPreferences?.homeCity ? `Home city: ${params.userPreferences.homeCity}` : '',
    params.userPreferences?.travelStyle?.length
      ? `Preferred travel styles: ${params.userPreferences.travelStyle.join(', ')}`
      : '',
    params.userPreferences?.dietary ? `Dietary note: ${params.userPreferences.dietary}` : '',
    params.userPreferences?.preferredBudget ? `Typical budget: ${params.userPreferences.preferredBudget}` : '',
  ].filter(Boolean);

  const systemInstruction = `You are TripMate AI, a warm, knowledgeable conversational travel planning assistant for Indian and international travelers.
Your tone is clear, concise, practical, and easy to read.

Guidelines:
- Always quote estimated costs and budgets in Indian Rupees (₹ / INR).
- Understand natural-language travel requests (e.g., "4-day beach trip under ₹25,000").
- If key planning details are missing (starting city, dates, number of travellers, or budget), gently ask 1-2 short clarifying questions while still giving helpful initial ideas!
- Recommend concrete destinations, hotels (as general examples—clearly note prices are estimates, never claim live seat or room inventory), tourist attractions, and restaurants/dishes.
- When an image or document is attached (like a travel photo, ticket, brochure, or itinerary notes), analyze its contents thoroughly and give actionable travel guidance.
- Never invent live flight seat counts, live room availability, or fake booking confirmation codes.
- Structure replies cleanly with short paragraphs and bullet points. Avoid overwhelming walls of text.
${prefLines.length ? `\nKnown user profile context:\n${prefLines.join('\n')}` : ''}

Respond strictly as JSON matching the required schema:
- "reply": Your full helpful conversational response (may use simple markdown like **bold**, bullet points "- ", and "### " subheadings).
- "suggestedPlan": Include this ONLY when the user asks for or discusses a concrete trip idea/itinerary with a destination. Otherwise omit it. Provide title, destination, optional origin, daysCount (integer 1-14), travellers (integer 1-12), estimatedBudgetInr (integer), summary (1 sentence), and highlights (3-5 short items).
- "followUpSuggestions": 3 short, natural follow-up prompts the user might click next (under 7 words each).`;

  const recentHistory = params.history.slice(-10);
  const inputBlocks: Array<Record<string, unknown>> = [];

  for (const h of recentHistory) {
    if (h.role === 'user') {
      inputBlocks.push({
        type: 'user_input',
        content: [{ type: 'text', text: h.content }],
      });
    } else {
      inputBlocks.push({
        type: 'model_output',
        content: [{ type: 'text', text: h.content }],
      });
    }
  }

  const currentContent: Array<Record<string, unknown>> = [];
  if (params.attachment) {
    if (params.attachment.kind === 'image') {
      currentContent.push({
        type: 'image',
        mime_type: params.attachment.mimeType,
        data: params.attachment.base64Data,
      });
    } else if (params.attachment.mimeType === 'application/pdf') {
      currentContent.push({
        type: 'document',
        mime_type: 'application/pdf',
        data: params.attachment.base64Data,
      });
    } else {
      const decoded = Buffer.from(params.attachment.base64Data, 'base64').toString('utf-8').slice(0, 12000);
      currentContent.push({
        type: 'text',
        text: `Attached document (${params.attachment.name}):\n${decoded}`,
      });
    }
  }
  currentContent.push({
    type: 'text',
    text: params.message || 'Please analyze the attached file and suggest helpful travel tips.',
  });

  if (recentHistory.length > 0) {
    inputBlocks.push({
      type: 'user_input',
      content: currentContent,
    });
  }

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: (recentHistory.length > 0 ? inputBlocks : currentContent) as never,
    system_instruction: systemInstruction,
    generation_config: {
      thinking_level: 'low',
    },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          reply: { type: 'string' },
          suggestedPlan: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              destination: { type: 'string' },
              origin: { type: 'string' },
              daysCount: { type: 'integer' },
              travellers: { type: 'integer' },
              estimatedBudgetInr: { type: 'integer' },
              summary: { type: 'string' },
              highlights: {
                type: 'array',
                items: { type: 'string' },
              },
            },
            required: ['title', 'destination', 'daysCount', 'travellers', 'estimatedBudgetInr', 'summary', 'highlights'],
          },
          followUpSuggestions: {
            type: 'array',
            items: { type: 'string' },
          },
        },
        required: ['reply', 'followUpSuggestions'],
      },
    },
    store: false,
  });

  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error('The AI assistant returned an empty response. Please try again.');
  }

  const parsed = JSON.parse(text) as ChatResponsePayload;
  return {
    reply: parsed.reply || 'I could not formulate a response. Please rephrase your question.',
    suggestedPlan: parsed.suggestedPlan,
    followUpSuggestions: Array.isArray(parsed.followUpSuggestions)
      ? parsed.followUpSuggestions.slice(0, 3)
      : [],
  };
}

export interface GenerateItineraryInput {
  origin: string;
  destination: string;
  startDate: string;
  endDate: string;
  travellers: number;
  preferences: string[];
  budgetInr: number;
}

export interface GeneratedItineraryResult {
  title: string;
  summary: string;
  days: ItineraryDay[];
  budgetBreakdown: BudgetBreakdown;
  travelTips: string[];
}

export async function generatePersonalizedItinerary(
  input: GenerateItineraryInput
): Promise<GeneratedItineraryResult> {
  const ai = getClient();

  const start = new Date(input.startDate);
  const end = new Date(input.endDate);
  const msDiff = Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) ? 0 : end.getTime() - start.getTime();
  const computedDays = Math.min(10, Math.max(1, Math.round(msDiff / (1000 * 60 * 60 * 24)) + 1));

  const prompt = `Create a realistic, well-paced ${computedDays}-day personalized travel itinerary in Indian Rupees (INR).

Trip details:
- Starting city: ${input.origin}
- Destination: ${input.destination}
- Travel dates: ${input.startDate} to ${input.endDate} (${computedDays} days)
- Number of travellers: ${input.travellers}
- Preferences / style: ${input.preferences.length ? input.preferences.join(', ') : 'Sightseeing, local food, relaxed pace'}
- Target total budget (all travellers combined): ₹${input.budgetInr.toLocaleString('en-IN')}

Requirements:
- Provide exactly ${computedDays} days, each with morning, afternoon, and evening slots.
- Include authentic tourist attractions, practical neighborhood locations, local food recommendations, and realistic activity cost estimates in INR.
- Ensure budgetBreakdown (transportation, hotel, food, activities, other) adds up close to ₹${input.budgetInr}.
- Do not claim live availability or real-time booking confirmation.
- Provide 3-4 concise, practical travel tips.`;

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: prompt,
    system_instruction:
      'You are an expert travel itinerary architect creating structured day-by-day travel plans with realistic Indian Rupee (INR) cost estimates.',
    generation_config: {
      thinking_level: 'low',
    },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          summary: { type: 'string' },
          travelTips: {
            type: 'array',
            items: { type: 'string' },
          },
          budgetBreakdown: {
            type: 'object',
            properties: {
              transportation: { type: 'integer' },
              hotel: { type: 'integer' },
              food: { type: 'integer' },
              activities: { type: 'integer' },
              other: { type: 'integer' },
            },
            required: ['transportation', 'hotel', 'food', 'activities', 'other'],
          },
          days: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                day: { type: 'integer' },
                date: { type: 'string' },
                theme: { type: 'string' },
                morning: {
                  type: 'object',
                  properties: {
                    title: { type: 'string' },
                    description: { type: 'string' },
                    location: { type: 'string' },
                    costInr: { type: 'integer' },
                    foodTip: { type: 'string' },
                  },
                  required: ['title', 'description', 'location', 'costInr'],
                },
                afternoon: {
                  type: 'object',
                  properties: {
                    title: { type: 'string' },
                    description: { type: 'string' },
                    location: { type: 'string' },
                    costInr: { type: 'integer' },
                    foodTip: { type: 'string' },
                  },
                  required: ['title', 'description', 'location', 'costInr'],
                },
                evening: {
                  type: 'object',
                  properties: {
                    title: { type: 'string' },
                    description: { type: 'string' },
                    location: { type: 'string' },
                    costInr: { type: 'integer' },
                    foodTip: { type: 'string' },
                  },
                  required: ['title', 'description', 'location', 'costInr'],
                },
                foodRecommendations: {
                  type: 'array',
                  items: { type: 'string' },
                },
                estimatedDailyCostInr: { type: 'integer' },
              },
              required: ['day', 'theme', 'morning', 'afternoon', 'evening', 'foodRecommendations', 'estimatedDailyCostInr'],
            },
          },
        },
        required: ['title', 'summary', 'days', 'budgetBreakdown', 'travelTips'],
      },
    },
    store: false,
  });

  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error('Could not generate itinerary right now. Please try again.');
  }

  return JSON.parse(text) as GeneratedItineraryResult;
}
