import { useState, useEffect } from 'react';
import { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { collection, query, orderBy, onSnapshot, addDoc, serverTimestamp, where, updateDoc, doc } from 'firebase/firestore';
import { GoogleGenAI } from '@google/genai';
import { Image as ImageIcon, Loader2, Download, Wand2 } from 'lucide-react';
import { cn } from '../lib/utils';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

type AspectRatio = '1:1' | '3:4' | '4:3' | '9:16' | '16:9';
type ImageSize = '512px' | '1K' | '2K' | '4K';

export default function ImageGenView({ user }: { user: User }) {
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [generations, setGenerations] = useState<any[]>([]);
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('1:1');
  const [size, setSize] = useState<ImageSize>('1K');
  const [model, setModel] = useState<'flash' | 'pro'>('flash');

  useEffect(() => {
    const q = query(
      collection(db, 'generations'),
      where('uid', '==', user.uid),
      where('type', '==', 'image'),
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
      // Save pending generation
      const genRef = await addDoc(collection(db, 'generations'), {
        uid: user.uid,
        type: 'image',
        prompt: currentPrompt,
        status: 'pending',
        createdAt: serverTimestamp(),
        metadata: { aspectRatio, size, model }
      });
      genRefId = genRef.id;

      const modelName = model === 'pro' ? 'gemini-3-pro-image-preview' : 'gemini-3.1-flash-image-preview';

      const response = await ai.models.generateContent({
        model: modelName,
        contents: {
          parts: [{ text: currentPrompt }],
        },
        config: {
          imageConfig: {
            aspectRatio,
            imageSize: size,
          },
        },
      });

      let imageUrl = '';
      for (const part of response.candidates?.[0]?.content?.parts || []) {
        if (part.inlineData) {
          imageUrl = `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
          break;
        }
      }

      if (imageUrl) {
        try {
           // Try to update the document with the image URL
           await updateDoc(doc(db, 'generations', genRefId), {
             url: imageUrl,
             status: 'completed',
           });
        } catch (e) {
           console.error("Image too large for Firestore", e);
           // If it fails, we update status to failed
           await updateDoc(doc(db, 'generations', genRefId), {
             status: 'failed',
             error: 'Image too large to save'
           });
        }
      } else {
        throw new Error("No image generated");
      }

    } catch (error) {
      console.error("Error generating image:", error);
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
          <ImageIcon className="w-5 h-5 text-blue-500" />
          Image Generation
        </h1>
      </header>

      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-4xl mx-auto space-y-8">
          {/* Controls */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-6 shadow-xl">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="space-y-2">
                <label className="text-sm font-medium text-zinc-400">Model</label>
                <select
                  value={model}
                  onChange={(e) => setModel(e.target.value as 'flash' | 'pro')}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="flash">Flash (Fast)</option>
                  <option value="pro">Pro (High Quality)</option>
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-zinc-400">Aspect Ratio</label>
                <select
                  value={aspectRatio}
                  onChange={(e) => setAspectRatio(e.target.value as AspectRatio)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="1:1">1:1 (Square)</option>
                  <option value="4:3">4:3 (Landscape)</option>
                  <option value="16:9">16:9 (Widescreen)</option>
                  <option value="3:4">3:4 (Portrait)</option>
                  <option value="9:16">9:16 (Vertical)</option>
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-zinc-400">Size</label>
                <select
                  value={size}
                  onChange={(e) => setSize(e.target.value as ImageSize)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="512px">512px</option>
                  <option value="1K">1K</option>
                  <option value="2K">2K</option>
                  <option value="4K">4K</option>
                </select>
              </div>
            </div>

            <div className="relative">
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Describe the image you want to generate..."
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
          </div>

          {/* Gallery */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {generations.map((gen) => (
              <div key={gen.id} className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden group">
                {gen.status === 'pending' ? (
                  <div className="aspect-square flex flex-col items-center justify-center bg-zinc-950/50 p-6 text-center">
                    <Loader2 className="w-8 h-8 animate-spin text-blue-500 mb-4" />
                    <p className="text-sm text-zinc-400">Generating image...</p>
                    <p className="text-xs text-zinc-600 mt-2 italic">"{gen.prompt}"</p>
                  </div>
                ) : gen.status === 'completed' && gen.url ? (
                  <div className="relative aspect-square bg-zinc-950">
                    <img
                      src={gen.url}
                      alt={gen.prompt}
                      className="w-full h-full object-contain"
                      referrerPolicy="no-referrer"
                    />
                    <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-between p-4">
                      <p className="text-sm text-white line-clamp-3">{gen.prompt}</p>
                      <div className="flex justify-end">
                        <a
                          href={gen.url}
                          download={`jarvis-image-${gen.id}.png`}
                          className="p-2 bg-white/10 hover:bg-white/20 rounded-lg backdrop-blur-sm text-white transition-colors"
                        >
                          <Download className="w-4 h-4" />
                        </a>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="aspect-square flex items-center justify-center bg-zinc-950/50 text-red-400 p-6 text-center">
                    <p>Failed to generate image</p>
                  </div>
                )}
                <div className="p-4 border-t border-zinc-800 bg-zinc-900">
                  <div className="flex items-center gap-2 text-xs text-zinc-500">
                    <span className="px-2 py-1 bg-zinc-800 rounded-md">{gen.metadata?.model || 'flash'}</span>
                    <span className="px-2 py-1 bg-zinc-800 rounded-md">{gen.metadata?.aspectRatio || '1:1'}</span>
                    <span className="px-2 py-1 bg-zinc-800 rounded-md">{gen.metadata?.size || '1K'}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
