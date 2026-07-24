import { GoogleGenAI } from "@google/genai";

const apiKey = import.meta.env.VITE_GEMINI_API_KEY;

let ai: GoogleGenAI | null = null;

function getClient(): GoogleGenAI | null {
  if (!apiKey) return null;
  if (!ai) {
    ai = new GoogleGenAI({ apiKey });
  }
  return ai;
}

export async function suggestScore(
  participantName: string,
  criteriaName: string,
  criteriaDescription: string | undefined,
  maxScore: number,
  categoryName: string,
  eventName: string
): Promise<number | null> {
  const client = getClient();
  if (!client) return null;

  const prompt = `Kamu adalah asisten penilai lomba. Berikan skor untuk:
- Event: ${eventName}
- Kategori: ${categoryName}
- Peserta: ${participantName}
- Kriteria: ${criteriaName}
- Deskripsi Kriteria: ${criteriaDescription || "-"}
- Skor Maksimal: ${maxScore}

Berikan skor berupa angka antara 0 dan ${maxScore} (bisa desimal).
Hanya balas dengan angka saja, tanpa teks lain.`;

  try {
    const response = await client.models.generateContent({
      model: "gemini-2.0-flash",
      contents: prompt,
    });

    const text = response.text?.trim();
    if (!text) return null;

    const num = parseFloat(text);
    if (isNaN(num) || num < 0 || num > maxScore) return null;

    return Math.round(num * 10) / 10;
  } catch {
    return null;
  }
}
