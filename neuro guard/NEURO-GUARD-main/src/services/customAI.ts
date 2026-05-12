import { GoogleGenAI } from "@google/genai";

// Use the environment variable for the Gemini API key
const API_KEY = process.env.GEMINI_API_KEY;

export const aiService = {
  async generateResponse(prompt: string, attachment?: { data: string, type: string }) {
    if (!API_KEY) {
      return "AI Error: GEMINI_API_KEY is not configured. Please check your environment settings.";
    }

    const ai = new GoogleGenAI({ apiKey: API_KEY });

    try {
      const systemInstruction = "You are NeuroGuard AI, a high-security assistant. Always provide clear, concise, and professional answers. Use bullet points for lists and ensure your response is well-structured and easy to read. Avoid long paragraphs.";
      const parts: any[] = [{ text: `${systemInstruction}\n\nUser Question: ${prompt || "Analyze this."}` }];
      
      if (attachment && attachment.type.startsWith('image/')) {
        parts.push({
          inlineData: {
            // Extracts the base64 string after the comma for the API
            data: attachment.data.includes(',') ? attachment.data.split(',')[1] : attachment.data,
            mimeType: attachment.type
          }
        });
      }

      // Upgrade to gemini-3-flash-preview as per guidelines
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: [{ role: 'user', parts }]
      });

      // The @google/genai SDK returns the text directly in the response object
      return response.text || "No response generated.";
    } catch (error: any) {
      console.error("NeuroGuard AI Error:", error);
      return `AI Error: ${error.message}. Please ensure your API key is correctly configured.`;
    }
  }
};