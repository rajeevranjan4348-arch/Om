import { GoogleGenAI } from '@google/genai';
import fs from 'fs';
import path from 'path';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

async function generate() {
  try {
    console.log('Generating image...');
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [
          { text: "A futuristic, AI-themed avatar for a code assistant named 'Ethereal AI'. Visually distinct, glowing ethereal colors (cyan, purple, deep blue), holographic, sleek, modern, minimalist, high quality, 1:1 aspect ratio, clean background." }
        ]
      }
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        const base64Data = part.inlineData.data;
        const publicDir = path.join(process.cwd(), 'public');
        if (!fs.existsSync(publicDir)) {
          fs.mkdirSync(publicDir, { recursive: true });
        }
        fs.writeFileSync(path.join(publicDir, 'ethereal-avatar.png'), Buffer.from(base64Data, 'base64'));
        console.log('Image saved to public/ethereal-avatar.png');
        return;
      }
    }
    console.log('No image data found in response.');
  } catch (error) {
    console.error('Error generating image:', error);
  }
}

generate();
