import { useState, useEffect } from 'react';
import { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { collection, query, orderBy, onSnapshot, addDoc, serverTimestamp, where, updateDoc, doc } from 'firebase/firestore';
import { GoogleGenAI, Modality } from '@google/genai';
import { Music, Loader2, Download, Wand2 } from 'lucide-react';
import { cn } from '../lib/utils';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export default function MusicGenView({ user }: { user: User }) {
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [generations, setGenerations] = useState<any[]>([]);
  const [model, setModel] = useState<'clip' | 'pro'>('clip');

  useEffect(() => {
    const q = query(
      collection(db, 'generations'),
      where('uid', '==', user.uid),
      where('type', '==', 'music'),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      setGenerations(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'generations');
    });

    return () => unsubscribe();
  }, [user.uid]);

  const handleGenerate = async () => {
    if (!prompt.trim() || loading) return;

    setLoading(true);
    const currentPrompt = prompt;
    setPrompt('');

    let genRefId = '';

    try {
      const genRef = await addDoc(collection(db, 'generations'), {
        uid: user.uid,
        type: 'music',
        prompt: currentPrompt,
        status: 'pending',
        createdAt: serverTimestamp(),
        metadata: { model }
      });
      genRefId = genRef.id;

      const modelName = model === 'pro' ? 'lyria-3-pro-preview' : 'lyria-3-clip-preview';

      const response = await ai.models.generateContentStream({
        model: modelName,
        contents: currentPrompt,
      });

      let audioBase64 = "";
      let lyrics = "";
      let mimeType = "audio/wav";

      for await (const chunk of response) {
        const parts = chunk.candidates?.[0]?.content?.parts;
        if (!parts) continue;
        for (const part of parts) {
          if (part.inlineData?.data) {
            if (!audioBase64 && part.inlineData.mimeType) {
              mimeType = part.inlineData.mimeType;
            }
            audioBase64 += part.inlineData.data;
          }
          if (part.text && !lyrics) {
            lyrics = part.text;
          }
        }
      }

      if (audioBase64) {
        const binary = atob(audioBase64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
          bytes[i] = binary.charCodeAt(i);
        }
        const blob = new Blob([bytes], { type: mimeType });
        const objectUrl = URL.createObjectURL(blob);

        await updateDoc(doc(db, 'generations', genRefId), {
          url: objectUrl,
          status: 'completed',
          metadata: { model, lyrics }
        });
      } else {
        throw new Error("No music generated");
      }

    } catch (error) {
      console.error("Error generating music:", error);
      if (genRefId) {
        await updateDoc(doc(db, 'generations', genRefId), {
          status: 'failed',
        });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-zinc-950">
      <header className="px-6 py-4 border-b border-zinc-800 bg-zinc-900/50 backdrop-blur-sm">
        <h1 className="text-xl font-semibold text-zinc-100 flex items-center gap-2">
          <Music className="w-5 h-5 text-blue-500" />
          Music Generation
        </h1>
      </header>

      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-4xl mx-auto space-y-8">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-6 shadow-xl">
            <div className="space-y-2">
              <label className="text-sm font-medium text-zinc-400">Model</label>
              <select
                value={model}
                onChange={(e) => setModel(e.target.value as 'clip' | 'pro')}
                className="w-full md:w-1/3 bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="clip">Clip (30s)</option>
                <option value="pro">Pro (Full-length)</option>
              </select>
            </div>

            <div className="relative">
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Describe the music you want to generate (e.g., 'A 30-second cinematic orchestral track')..."
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl pl-4 pr-12 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none min-h-[100px] text-zinc-100 placeholder:text-zinc-600"
              />
              <button
                onClick={handleGenerate}
                disabled={!prompt.trim() || loading}
                className="absolute right-3 bottom-3 p-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:hover:bg-blue-600 transition-colors flex items-center gap-2"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
                <span className="text-sm font-medium pr-1">Generate</span>
              </button>
            </div>
            <p className="text-xs text-zinc-500 text-center">Music generation may take a moment. Please be patient.</p>
          </div>

          <div className="grid grid-cols-1 gap-6">
            {generations.map((gen) => (
              <div key={gen.id} className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden flex flex-col md:flex-row">
                <div className="p-6 flex-1 flex flex-col justify-center">
                  <p className="text-sm text-zinc-300 mb-4">"{gen.prompt}"</p>
                  {gen.status === 'pending' ? (
                    <div className="flex items-center gap-3 text-blue-500">
                      <Loader2 className="w-5 h-5 animate-spin" />
                      <span className="text-sm font-medium">Generating music...</span>
                    </div>
                  ) : gen.status === 'completed' && gen.url ? (
                    <div className="space-y-4">
                      <audio controls src={gen.url} className="w-full" />
                      {gen.metadata?.lyrics && (
                        <div className="mt-4 p-4 bg-zinc-950 rounded-lg">
                          <h4 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-2">Lyrics</h4>
                          <p className="text-sm text-zinc-300 whitespace-pre-wrap">{gen.metadata.lyrics}</p>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="text-red-400 text-sm">Failed to generate music</div>
                  )}
                </div>
                <div className="p-4 border-t md:border-t-0 md:border-l border-zinc-800 bg-zinc-950 md:w-48 flex flex-col justify-between">
                  <div className="flex flex-col gap-2">
                    <span className="text-xs text-zinc-500 uppercase tracking-wider">Model</span>
                    <span className="text-sm font-medium text-zinc-100">{gen.metadata?.model === 'pro' ? 'Lyria Pro' : 'Lyria Clip'}</span>
                  </div>
                  {gen.status === 'completed' && gen.url && (
                    <a
                      href={gen.url}
                      download={`jarvis-music-${gen.id}.wav`}
                      className="mt-4 flex items-center justify-center gap-2 w-full px-3 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-100 rounded-lg transition-colors text-sm font-medium"
                    >
                      <Download className="w-4 h-4" />
                      Download
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
