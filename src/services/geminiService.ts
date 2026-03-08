import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export interface StoryPart {
  partNumber: number;
  title: string;
  text: string;
  estimatedDuration: number;
  hook: string;
}

export async function splitStoryIntoShorts(story: string): Promise<StoryPart[]> {
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: [
      {
        role: "user",
        parts: [
          {
            text: `Aşağıdaki hikayeyi viral shorts videoları (TikTok, Reels, YouTube Shorts) için 40-50 saniyelik parçalara böl. 
            
            Kurallar:
            1. Her parça yaklaşık 90-120 kelime arasında olmalı (40-50 saniye okuma süresi).
            2. Her parça için dikkat çekici bir 'hook' (başlangıç cümlesi) oluştur.
            3. Hikayeyi sürükleyici ve viral olmaya uygun bir dille yeniden düzenle.
            4. Hikayenin akışını bozma ama her parçanın kendi içinde bir merak unsuru barındırmasını sağla.
            5. Çıktıyı JSON formatında ver.

            Hikaye:
            ${story}`
          }
        ]
      }
    ],
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            partNumber: { type: Type.INTEGER },
            title: { type: Type.STRING },
            text: { type: Type.STRING },
            estimatedDuration: { type: Type.INTEGER, description: "Saniye cinsinden tahmini süre" },
            hook: { type: Type.STRING, description: "Videonun ilk 3 saniyesinde söylenecek dikkat çekici cümle" }
          },
          required: ["partNumber", "title", "text", "estimatedDuration", "hook"]
        }
      }
    }
  });

  try {
    return JSON.parse(response.text || "[]");
  } catch (error) {
    console.error("Failed to parse Gemini response:", error);
    return [];
  }
}
