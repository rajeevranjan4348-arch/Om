import { useState, useEffect, useRef } from 'react';
import { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { collection, query, orderBy, onSnapshot, addDoc, serverTimestamp, where, updateDoc, doc } from 'firebase/firestore';
import { GoogleGenAI } from '@google/genai';
import { Video, Loader2, Wand2, Upload, Key, Scissors, Crop, Type, Save, X, Edit2, Plus, Trash2 } from 'lucide-react';
import { cn } from '../lib/utils';

declare global {
  interface Window {
    aistudio: {
      hasSelectedApiKey: () => Promise<boolean>;
      openSelectKey: () => Promise<void>;
    };
  }
}

const VideoPlayer = ({ src, edits, className }: { src: string, edits?: any, className?: string }) => {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !edits) return;

    const handleTimeUpdate = () => {
      if (edits.endTime && video.currentTime >= edits.endTime) {
        video.pause();
        video.currentTime = edits.startTime || 0;
      }
      if (edits.startTime && video.currentTime < edits.startTime) {
        video.currentTime = edits.startTime;
      }
    };

    video.addEventListener('timeupdate', handleTimeUpdate);
    return () => video.removeEventListener('timeupdate', handleTimeUpdate);
  }, [edits]);

  return (
    <div className={cn("relative overflow-hidden bg-black flex items-center justify-center", className)}>
      <div 
        className="relative w-full h-full flex items-center justify-center"
        style={{
          transform: `scale(${edits?.cropScale || 1}) translate(${edits?.cropX || 0}%, ${edits?.cropY || 0}%)`,
          transition: 'transform 0.2s ease-out'
        }}
      >
        <video
          ref={videoRef}
          src={src}
          controls
          className="w-full h-full object-contain"
          onLoadedMetadata={(e) => {
            if (edits?.startTime) {
              e.currentTarget.currentTime = edits.startTime;
            }
          }}
        />
      </div>
      {edits?.overlays?.map((overlay: any) => (
        <div
          key={overlay.id}
          className="absolute font-bold pointer-events-none drop-shadow-md"
          style={{
            left: `${overlay.x}%`,
            top: `${overlay.y}%`,
            color: overlay.color,
            fontSize: `${overlay.size}px`,
            transform: 'translate(-50%, -50%)',
            textShadow: '0px 2px 4px rgba(0,0,0,0.8)'
          }}
        >
          {overlay.text}
        </div>
      ))}
    </div>
  );
};

const VideoEditor = ({ gen, onSave, onClose }: { gen: any, onSave: (id: string, edits: any) => void, onClose: () => void }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [duration, setDuration] = useState(0);
  const [startTime, setStartTime] = useState(gen.edits?.startTime || 0);
  const [endTime, setEndTime] = useState(gen.edits?.endTime || 0);
  const [cropScale, setCropScale] = useState(gen.edits?.cropScale || 1);
  const [cropX, setCropX] = useState(gen.edits?.cropX || 0);
  const [cropY, setCropY] = useState(gen.edits?.cropY || 0);
  const [overlays, setOverlays] = useState<any[]>(gen.edits?.overlays || []);
  const [activeTab, setActiveTab] = useState<'trim' | 'crop' | 'text'>('trim');
  
  const [newOverlayText, setNewOverlayText] = useState('');
  const [newOverlayColor, setNewOverlayColor] = useState('#ffffff');
  const [newOverlaySize, setNewOverlaySize] = useState(24);

  const handleLoadedMetadata = () => {
    if (videoRef.current) {
      const d = videoRef.current.duration;
      setDuration(d);
      if (!gen.edits?.endTime) {
        setEndTime(d);
      }
    }
  };

  const handleTimeUpdate = () => {
    if (videoRef.current) {
      if (endTime > 0 && videoRef.current.currentTime >= endTime) {
        videoRef.current.pause();
        videoRef.current.currentTime = startTime;
      } else if (videoRef.current.currentTime < startTime) {
        videoRef.current.currentTime = startTime;
      }
    }
  };

  const addOverlay = () => {
    if (!newOverlayText.trim()) return;
    setOverlays([...overlays, {
      id: Date.now().toString(),
      text: newOverlayText,
      x: 50,
      y: 50,
      color: newOverlayColor,
      size: newOverlaySize
    }]);
    setNewOverlayText('');
  };

  const updateOverlay = (id: string, updates: any) => {
    setOverlays(overlays.map(o => o.id === id ? { ...o, ...updates } : o));
  };

  const removeOverlay = (id: string) => {
    setOverlays(overlays.filter(o => o.id !== id));
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between p-4 border-b border-zinc-800">
          <h2 className="text-lg font-semibold text-zinc-100 flex items-center gap-2">
            <Edit2 className="w-5 h-5 text-blue-500" />
            Edit Video
          </h2>
          <button onClick={onClose} className="p-2 text-zinc-400 hover:text-zinc-100 rounded-lg hover:bg-zinc-800 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>
        
        <div className="flex-1 overflow-hidden flex flex-col md:flex-row">
          {/* Video Preview */}
          <div className="flex-1 bg-black relative flex items-center justify-center overflow-hidden border-b md:border-b-0 md:border-r border-zinc-800 p-4">
            <div 
              className="relative w-full h-full flex items-center justify-center"
              style={{
                transform: `scale(${cropScale}) translate(${cropX}%, ${cropY}%)`,
                transition: 'transform 0.2s ease-out'
              }}
            >
              <video
                ref={videoRef}
                src={gen.url}
                controls
                className="w-full h-full object-contain"
                onLoadedMetadata={handleLoadedMetadata}
                onTimeUpdate={handleTimeUpdate}
              />
            </div>
            {overlays.map((overlay) => (
              <div
                key={overlay.id}
                className="absolute font-bold drop-shadow-md pointer-events-none"
                style={{
                  left: `${overlay.x}%`,
                  top: `${overlay.y}%`,
                  color: overlay.color,
                  fontSize: `${overlay.size}px`,
                  transform: 'translate(-50%, -50%)',
                  textShadow: '0px 2px 4px rgba(0,0,0,0.8)'
                }}
              >
                {overlay.text}
              </div>
            ))}
          </div>
          
          {/* Controls */}
          <div className="w-full md:w-80 bg-zinc-900 flex flex-col h-full overflow-y-auto">
            <div className="flex border-b border-zinc-800">
              <button 
                onClick={() => setActiveTab('trim')}
                className={cn("flex-1 py-3 text-sm font-medium flex items-center justify-center gap-2 border-b-2 transition-colors", activeTab === 'trim' ? "border-blue-500 text-blue-500" : "border-transparent text-zinc-400 hover:text-zinc-200")}
              >
                <Scissors className="w-4 h-4" /> Trim
              </button>
              <button 
                onClick={() => setActiveTab('crop')}
                className={cn("flex-1 py-3 text-sm font-medium flex items-center justify-center gap-2 border-b-2 transition-colors", activeTab === 'crop' ? "border-blue-500 text-blue-500" : "border-transparent text-zinc-400 hover:text-zinc-200")}
              >
                <Crop className="w-4 h-4" /> Crop
              </button>
              <button 
                onClick={() => setActiveTab('text')}
                className={cn("flex-1 py-3 text-sm font-medium flex items-center justify-center gap-2 border-b-2 transition-colors", activeTab === 'text' ? "border-blue-500 text-blue-500" : "border-transparent text-zinc-400 hover:text-zinc-200")}
              >
                <Type className="w-4 h-4" /> Text
              </button>
            </div>
            
            <div className="p-4 flex-1 space-y-6">
              {activeTab === 'trim' && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-zinc-300 flex justify-between">
                      <span>Start Time</span>
                      <span className="text-zinc-500">{startTime.toFixed(1)}s</span>
                    </label>
                    <input 
                      type="range" 
                      min={0} 
                      max={duration || 100} 
                      step={0.1} 
                      value={startTime} 
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        if (val < endTime || endTime === 0) {
                          setStartTime(val);
                          if (videoRef.current) videoRef.current.currentTime = val;
                        }
                      }}
                      className="w-full accent-blue-500"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-zinc-300 flex justify-between">
                      <span>End Time</span>
                      <span className="text-zinc-500">{endTime.toFixed(1)}s</span>
                    </label>
                    <input 
                      type="range" 
                      min={0} 
                      max={duration || 100} 
                      step={0.1} 
                      value={endTime} 
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        if (val > startTime) {
                          setEndTime(val);
                          if (videoRef.current) videoRef.current.currentTime = val;
                        }
                      }}
                      className="w-full accent-blue-500"
                    />
                  </div>
                </div>
              )}
              
              {activeTab === 'crop' && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-zinc-300 flex justify-between">
                      <span>Zoom (Scale)</span>
                      <span className="text-zinc-500">{cropScale.toFixed(2)}x</span>
                    </label>
                    <input 
                      type="range" 
                      min={1} 
                      max={3} 
                      step={0.1} 
                      value={cropScale} 
                      onChange={(e) => setCropScale(parseFloat(e.target.value))}
                      className="w-full accent-blue-500"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-zinc-300 flex justify-between">
                      <span>Pan X</span>
                      <span className="text-zinc-500">{cropX}%</span>
                    </label>
                    <input 
                      type="range" 
                      min={-50} 
                      max={50} 
                      step={1} 
                      value={cropX} 
                      onChange={(e) => setCropX(parseInt(e.target.value))}
                      className="w-full accent-blue-500"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-zinc-300 flex justify-between">
                      <span>Pan Y</span>
                      <span className="text-zinc-500">{cropY}%</span>
                    </label>
                    <input 
                      type="range" 
                      min={-50} 
                      max={50} 
                      step={1} 
                      value={cropY} 
                      onChange={(e) => setCropY(parseInt(e.target.value))}
                      className="w-full accent-blue-500"
                    />
                  </div>
                  <button 
                    onClick={() => { setCropScale(1); setCropX(0); setCropY(0); }}
                    className="w-full py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-lg text-sm transition-colors"
                  >
                    Reset Crop
                  </button>
                </div>
              )}
              
              {activeTab === 'text' && (
                <div className="space-y-6">
                  <div className="space-y-3">
                    <input 
                      type="text" 
                      value={newOverlayText}
                      onChange={(e) => setNewOverlayText(e.target.value)}
                      placeholder="Enter text overlay..."
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <div className="flex gap-2">
                      <input 
                        type="color" 
                        value={newOverlayColor}
                        onChange={(e) => setNewOverlayColor(e.target.value)}
                        className="w-10 h-10 rounded cursor-pointer bg-transparent border-0 p-0"
                      />
                      <input 
                        type="number" 
                        value={newOverlaySize}
                        onChange={(e) => setNewOverlaySize(parseInt(e.target.value))}
                        className="flex-1 bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder="Size (px)"
                      />
                      <button 
                        onClick={addOverlay}
                        disabled={!newOverlayText.trim()}
                        className="p-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
                      >
                        <Plus className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                  
                  <div className="space-y-3">
                    <h3 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">Active Overlays</h3>
                    {overlays.length === 0 ? (
                      <p className="text-sm text-zinc-600 italic">No text overlays added.</p>
                    ) : (
                      <div className="space-y-3">
                        {overlays.map(overlay => (
                          <div key={overlay.id} className="bg-zinc-950 border border-zinc-800 rounded-lg p-3 space-y-3">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-medium text-zinc-200 truncate flex-1" style={{ color: overlay.color }}>{overlay.text}</span>
                              <button onClick={() => removeOverlay(overlay.id)} className="text-zinc-500 hover:text-red-400 transition-colors">
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                            <div className="space-y-2">
                              <div className="flex items-center gap-2">
                                <span className="text-xs text-zinc-500 w-4">X:</span>
                                <input 
                                  type="range" min={0} max={100} value={overlay.x} 
                                  onChange={(e) => updateOverlay(overlay.id, { x: parseInt(e.target.value) })}
                                  className="flex-1 accent-blue-500"
                                />
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="text-xs text-zinc-500 w-4">Y:</span>
                                <input 
                                  type="range" min={0} max={100} value={overlay.y} 
                                  onChange={(e) => updateOverlay(overlay.id, { y: parseInt(e.target.value) })}
                                  className="flex-1 accent-blue-500"
                                />
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
            
            <div className="p-4 border-t border-zinc-800 bg-zinc-950">
              <button 
                onClick={() => onSave(gen.id, { startTime, endTime, cropScale, cropX, cropY, overlays })}
                className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-medium transition-colors flex items-center justify-center gap-2"
              >
                <Save className="w-4 h-4" />
                Apply Edits
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default function VideoGenView({ user }: { user: User }) {
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [generations, setGenerations] = useState<any[]>([]);
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16'>('16:9');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [hasApiKey, setHasApiKey] = useState<boolean | null>(null);
  const [editingVideoId, setEditingVideoId] = useState<string | null>(null);

  useEffect(() => {
    const checkApiKey = async () => {
      if (window.aistudio && window.aistudio.hasSelectedApiKey) {
        const hasKey = await window.aistudio.hasSelectedApiKey();
        setHasApiKey(hasKey);
      } else {
        // Fallback if aistudio is not available
        setHasApiKey(true);
      }
    };
    checkApiKey();
  }, []);

  useEffect(() => {
    const q = query(
      collection(db, 'generations'),
      where('uid', '==', user.uid),
      where('type', '==', 'video'),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      setGenerations(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'generations');
    });

    return () => unsubscribe();
  }, [user.uid]);

  const handleSelectKey = async () => {
    if (window.aistudio && window.aistudio.openSelectKey) {
      await window.aistudio.openSelectKey();
      // Assume success to mitigate race condition
      setHasApiKey(true);
    }
  };

  const handleGenerate = async () => {
    if ((!prompt.trim() && !imageFile) || loading) return;

    setLoading(true);
    const currentPrompt = prompt;
    setPrompt('');

    let genRefId = '';

    try {
      const genRef = await addDoc(collection(db, 'generations'), {
        uid: user.uid,
        type: 'video',
        prompt: currentPrompt || 'Image to video',
        status: 'pending',
        createdAt: serverTimestamp(),
        metadata: { aspectRatio }
      });
      genRefId = genRef.id;

      let imageBytes = '';
      let mimeType = '';

      if (imageFile) {
        const buffer = await imageFile.arrayBuffer();
        imageBytes = btoa(new Uint8Array(buffer).reduce((data, byte) => data + String.fromCharCode(byte), ''));
        mimeType = imageFile.type;
      }

      const config: any = {
        numberOfVideos: 1,
        resolution: '720p',
        aspectRatio,
      };

      const request: any = {
        model: 'veo-3.1-fast-generate-preview',
        config,
      };

      if (currentPrompt) request.prompt = currentPrompt;
      if (imageBytes) {
        request.image = {
          imageBytes,
          mimeType,
        };
      }

      // Create a new GoogleGenAI instance right before making an API call
      const apiKey = process.env.API_KEY || process.env.GEMINI_API_KEY;
      const ai = new GoogleGenAI({ apiKey });

      let operation = await ai.models.generateVideos(request);

      // Poll for completion
      while (!operation.done) {
        await new Promise(resolve => setTimeout(resolve, 10000));
        operation = await ai.operations.getVideosOperation({ operation });
      }

      const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;

      if (downloadLink) {
        const response = await fetch(downloadLink, {
          method: 'GET',
          headers: {
            'x-goog-api-key': apiKey as string,
          },
        });
        const blob = await response.blob();
        const objectUrl = URL.createObjectURL(blob);

        await updateDoc(doc(db, 'generations', genRefId), {
          url: objectUrl,
          status: 'completed',
        });
      } else {
        throw new Error("No video generated");
      }

    } catch (error: any) {
      console.error("Error generating video:", error);
      
      // If the request fails with "Requested entity was not found", reset key selection
      if (error?.message?.includes('Requested entity was not found')) {
        setHasApiKey(false);
      }

      if (genRefId) {
        await updateDoc(doc(db, 'generations', genRefId), {
          status: 'failed',
        });
      }
    } finally {
      setLoading(false);
      setImageFile(null);
    }
  };

  const handleSaveEdits = async (id: string, edits: any) => {
    try {
      await updateDoc(doc(db, 'generations', id), {
        edits
      });
      setEditingVideoId(null);
    } catch (error) {
      console.error("Error saving edits:", error);
    }
  };

  if (hasApiKey === false) {
    return (
      <div className="flex flex-col h-full bg-zinc-950 items-center justify-center p-6">
        <div className="max-w-md w-full bg-zinc-900 border border-zinc-800 rounded-2xl p-8 text-center space-y-6 shadow-xl">
          <div className="w-16 h-16 bg-blue-500/10 rounded-full flex items-center justify-center mx-auto">
            <Key className="w-8 h-8 text-blue-500" />
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl font-semibold text-zinc-100">API Key Required</h2>
            <p className="text-zinc-400 text-sm leading-relaxed">
              Video generation requires a paid Gemini API key from a Google Cloud project with billing enabled.
            </p>
          </div>
          <div className="pt-4 space-y-4">
            <button
              onClick={handleSelectKey}
              className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-medium transition-colors"
            >
              Select API Key
            </button>
            <a 
              href="https://ai.google.dev/gemini-api/docs/billing" 
              target="_blank" 
              rel="noopener noreferrer"
              className="block text-xs text-blue-400 hover:text-blue-300 transition-colors"
            >
              Learn more about billing requirements
            </a>
          </div>
        </div>
      </div>
    );
  }

  const editingVideo = generations.find(g => g.id === editingVideoId);

  return (
    <div className="flex flex-col h-full bg-zinc-950">
      {editingVideo && (
        <VideoEditor 
          gen={editingVideo} 
          onSave={handleSaveEdits} 
          onClose={() => setEditingVideoId(null)} 
        />
      )}
      
      <header className="px-6 py-4 border-b border-zinc-800 bg-zinc-900/50 backdrop-blur-sm">
        <h1 className="text-xl font-semibold text-zinc-100 flex items-center gap-2">
          <Video className="w-5 h-5 text-blue-500" />
          Video Generation
        </h1>
      </header>

      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-4xl mx-auto space-y-8">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-6 shadow-xl">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-sm font-medium text-zinc-400">Aspect Ratio</label>
                <select
                  value={aspectRatio}
                  onChange={(e) => setAspectRatio(e.target.value as '16:9' | '9:16')}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="16:9">16:9 (Landscape)</option>
                  <option value="9:16">9:16 (Portrait)</option>
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-zinc-400">Starting Image (Optional)</label>
                <div className="flex items-center gap-4">
                  <label className="flex-1 flex items-center justify-center gap-2 bg-zinc-950 border border-zinc-800 border-dashed rounded-lg px-3 py-2 text-zinc-400 hover:text-zinc-100 hover:border-zinc-600 cursor-pointer transition-colors">
                    <Upload className="w-4 h-4" />
                    <span className="text-sm truncate">{imageFile ? imageFile.name : 'Upload Image'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                    />
                  </label>
                  {imageFile && (
                    <button
                      onClick={() => setImageFile(null)}
                      className="text-xs text-red-400 hover:text-red-300"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="relative">
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Describe the video you want to generate..."
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl pl-4 pr-12 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none min-h-[100px] text-zinc-100 placeholder:text-zinc-600"
              />
              <button
                onClick={handleGenerate}
                disabled={(!prompt.trim() && !imageFile) || loading}
                className="absolute right-3 bottom-3 p-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:hover:bg-blue-600 transition-colors flex items-center gap-2"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
                <span className="text-sm font-medium pr-1">Generate</span>
              </button>
            </div>
            <p className="text-xs text-zinc-500 text-center">Video generation takes a few minutes. Please be patient.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {generations.map((gen) => (
              <div key={gen.id} className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden group flex flex-col">
                {gen.status === 'pending' ? (
                  <div className="aspect-video flex flex-col items-center justify-center bg-zinc-950/50 p-6 text-center">
                    <Loader2 className="w-8 h-8 animate-spin text-blue-500 mb-4" />
                    <p className="text-sm text-zinc-400">Generating video...</p>
                    <p className="text-xs text-zinc-600 mt-2 italic">"{gen.prompt}"</p>
                  </div>
                ) : gen.status === 'completed' && gen.url ? (
                  <VideoPlayer src={gen.url} edits={gen.edits} className="aspect-video" />
                ) : (
                  <div className="aspect-video flex items-center justify-center bg-zinc-950/50 text-red-400 p-6 text-center">
                    <p>Failed to generate video</p>
                  </div>
                )}
                <div className="p-4 border-t border-zinc-800 bg-zinc-900 flex-1 flex flex-col justify-between">
                  <div>
                    <p className="text-sm text-zinc-300 line-clamp-2 mb-3">{gen.prompt}</p>
                    <div className="flex items-center gap-2 text-xs text-zinc-500 mb-4">
                      <span className="px-2 py-1 bg-zinc-800 rounded-md">veo-3.1-fast</span>
                      <span className="px-2 py-1 bg-zinc-800 rounded-md">{gen.metadata?.aspectRatio || '16:9'}</span>
                    </div>
                  </div>
                  {gen.status === 'completed' && (
                    <button 
                      onClick={() => setEditingVideoId(gen.id)}
                      className="w-full py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2"
                    >
                      <Edit2 className="w-4 h-4" />
                      Edit Video
                    </button>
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
