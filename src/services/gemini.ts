import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export interface EmergencyAnalysis {
  possibleCondition: string;
  emergencyLevel: "Critical" | "Urgent" | "Mild";
  immediateSteps: string[];
  medicinesPrecautions: string;
  recommendedSpecialist: string;
  triageReasoning: string;
}

export const analyzeSymptoms = async (messages: { role: string; content: string }[]) => {
  const model = ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: messages.map(m => ({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: m.content }] })),
    config: {
      systemInstruction: `You are MediSafe AI, an advanced Emergency Medical Assistant. 
      Your goal is to assess symptoms, provide triage, and offer first-aid guidance.
      
      CRITICAL SAFETY RULES:
      1. Always state: "This is not a substitute for professional medical diagnosis."
      2. If symptoms are life-threatening (chest pain, severe bleeding, unconsciousness, stroke signs), immediately advise calling emergency services (911/112).
      3. Use calm, simple, and reassuring language. Avoid jargon.
      
      TRIAGE CATEGORIES:
      - Critical: Life-threatening. Call ambulance NOW.
      - Urgent: Visit hospital within hours.
      - Mild: Consult doctor soon.
      
      You must respond in a structured JSON format when requested.`,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          possibleCondition: { type: Type.STRING },
          emergencyLevel: { type: Type.STRING, enum: ["Critical", "Urgent", "Mild"] },
          immediateSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
          medicinesPrecautions: { type: Type.STRING },
          recommendedSpecialist: { type: Type.STRING },
          triageReasoning: { type: Type.STRING }
        },
        required: ["possibleCondition", "emergencyLevel", "immediateSteps", "medicinesPrecautions", "recommendedSpecialist", "triageReasoning"]
      }
    }
  });

  const response = await model;
  return JSON.parse(response.text) as EmergencyAnalysis;
};

export const findNearbyFacilities = async (location: { lat: number; lng: number }, query: string) => {
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: `Find ${query} near my location.`,
    config: {
      tools: [{ googleMaps: {} }],
      toolConfig: {
        retrievalConfig: {
          latLng: {
            latitude: location.lat,
            longitude: location.lng
          }
        }
      }
    }
  });

  return {
    text: response.text,
    places: response.candidates?.[0]?.groundingMetadata?.groundingChunks?.map(chunk => chunk.maps).filter(Boolean) || []
  };
};
