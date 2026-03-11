/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { 
  MessageSquare, 
  MapPin, 
  Phone, 
  AlertCircle, 
  HeartPulse, 
  Navigation, 
  ChevronRight,
  ShieldAlert,
  Info,
  Loader2,
  Send,
  User,
  Stethoscope,
  Activity
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import ReactMarkdown from 'react-markdown';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { analyzeSymptoms, findNearbyFacilities, EmergencyAnalysis } from './services/gemini';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

interface Facility {
  uri: string;
  title: string;
}

export default function App() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      role: 'assistant',
      content: "Hello, I'm MediSafe AI. I'm here to help you during this medical situation. Please stay calm. What symptoms are you or the patient experiencing?",
      timestamp: new Date()
    }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [analysis, setAnalysis] = useState<EmergencyAnalysis | null>(null);
  const [nearbyFacilities, setNearbyFacilities] = useState<{
    hospitals: Facility[];
    doctors: Facility[];
    ambulances: Facility[];
  }>({ hospitals: [], doctors: [], ambulances: [] });
  const [locationError, setLocationError] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setLocation({
            lat: position.coords.latitude,
            lng: position.coords.longitude
          });
        },
        (error) => {
          console.error("Error getting location:", error);
          setLocationError("Location access denied. I won't be able to find nearby hospitals automatically.");
        }
      );
    }
  }, []);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: input,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      // Get analysis from Gemini
      const result = await analyzeSymptoms([...messages, userMessage].map(m => ({
        role: m.role,
        content: m.content
      })));
      
      setAnalysis(result);

      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: `I've analyzed your symptoms. Based on what you've told me, this seems to be a **${result.emergencyLevel}** situation. 

**Possible Condition:** ${result.possibleCondition}

**Immediate Steps:**
${result.immediateSteps.map(step => `- ${step}`).join('\n')}

**Precautions:**
${result.medicinesPrecautions}

**Recommended Specialist:** ${result.recommendedSpecialist}

*Disclaimer: This is not a substitute for professional medical diagnosis. If this is a life-threatening emergency, call emergency services immediately.*`,
        timestamp: new Date()
      };

      setMessages(prev => [...prev, assistantMessage]);

      // If location is available, find nearby facilities based on specialist
      if (location) {
        const [hospitalsRes, doctorsRes, ambulancesRes] = await Promise.all([
          findNearbyFacilities(location, "emergency hospitals"),
          findNearbyFacilities(location, `${result.recommendedSpecialist} doctors`),
          findNearbyFacilities(location, "ambulance services")
        ]);

        setNearbyFacilities({
          hospitals: hospitalsRes.places as Facility[],
          doctors: doctorsRes.places as Facility[],
          ambulances: ambulancesRes.places as Facility[]
        });
      }

    } catch (error) {
      console.error("Error analyzing symptoms:", error);
      setMessages(prev => [...prev, {
        id: Date.now().toString(),
        role: 'assistant',
        content: "I'm sorry, I encountered an error while analyzing your symptoms. Please try to describe them again, or if it's urgent, seek medical help immediately.",
        timestamp: new Date()
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-screen bg-slate-50 font-sans">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <div className="bg-emerald-500 p-2 rounded-xl shadow-sm">
            <HeartPulse className="text-white w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">MediSafe AI</h1>
            <p className="text-xs text-slate-500 font-medium uppercase tracking-wider">Emergency Assistant</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          {location ? (
            <div className="flex items-center gap-2 text-emerald-600 bg-emerald-50 px-3 py-1.5 rounded-full text-xs font-semibold">
              <MapPin className="w-3.5 h-3.5" />
              <span>Location Active</span>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-amber-600 bg-amber-50 px-3 py-1.5 rounded-full text-xs font-semibold">
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>Location Disabled</span>
            </div>
          )}
        </div>
      </header>

      <main className="flex-1 flex flex-col md:flex-row overflow-hidden">
        {/* Chat Section */}
        <section className="flex-1 flex flex-col bg-white border-r border-slate-200 relative">
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            <AnimatePresence initial={false}>
              {messages.map((msg) => (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={cn(
                    "flex gap-4 max-w-[85%]",
                    msg.role === 'user' ? "ml-auto flex-row-reverse" : "mr-auto"
                  )}
                >
                  <div className={cn(
                    "w-8 h-8 rounded-full flex items-center justify-center shrink-0 shadow-sm",
                    msg.role === 'user' ? "bg-slate-900" : "bg-emerald-500"
                  )}>
                    {msg.role === 'user' ? <User className="w-4 h-4 text-white" /> : <Stethoscope className="w-4 h-4 text-white" />}
                  </div>
                  <div className={cn(
                    "p-4 rounded-2xl text-sm leading-relaxed shadow-sm",
                    msg.role === 'user' 
                      ? "bg-slate-900 text-white rounded-tr-none" 
                      : "bg-slate-50 text-slate-800 border border-slate-100 rounded-tl-none"
                  )}>
                    <div className="markdown-body">
                      <ReactMarkdown>{msg.content}</ReactMarkdown>
                    </div>
                    <p className={cn(
                      "text-[10px] mt-2 opacity-50",
                      msg.role === 'user' ? "text-right" : "text-left"
                    )}>
                      {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
            {isLoading && (
              <div className="flex gap-4 max-w-[85%] mr-auto">
                <div className="w-8 h-8 rounded-full bg-emerald-500 flex items-center justify-center shrink-0 shadow-sm">
                  <Loader2 className="w-4 h-4 text-white animate-spin" />
                </div>
                <div className="p-4 rounded-2xl bg-slate-50 text-slate-500 text-sm italic border border-slate-100 rounded-tl-none">
                  Analyzing symptoms and finding help...
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Area */}
          <div className="p-4 border-t border-slate-100 bg-white">
            <div className="max-w-3xl mx-auto relative">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && handleSend()}
                placeholder="Describe symptoms (e.g., 'I have sharp chest pain')"
                className="w-full pl-6 pr-14 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all text-sm"
              />
              <button
                onClick={handleSend}
                disabled={!input.trim() || isLoading}
                className="absolute right-2 top-2 bottom-2 px-4 bg-emerald-500 hover:bg-emerald-600 disabled:bg-slate-300 text-white rounded-xl transition-colors flex items-center justify-center"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[10px] text-center text-slate-400 mt-3 flex items-center justify-center gap-1">
              <Info className="w-3 h-3" />
              Not a substitute for professional medical diagnosis. In emergencies, call 911/112.
            </p>
          </div>
        </section>

        {/* Sidebar / Analysis Section */}
        <aside className="w-full md:w-96 bg-slate-50 overflow-y-auto border-l border-slate-200">
          <div className="p-6 space-y-8">
            {/* Triage Status */}
            {analysis && (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className={cn(
                  "p-5 rounded-3xl border shadow-sm",
                  analysis.emergencyLevel === 'Critical' ? "bg-red-50 border-red-100 text-red-900" :
                  analysis.emergencyLevel === 'Urgent' ? "bg-orange-50 border-orange-100 text-orange-900" :
                  "bg-emerald-50 border-emerald-100 text-emerald-900"
                )}
              >
                <div className="flex items-center gap-3 mb-3">
                  <AlertCircle className="w-5 h-5" />
                  <h2 className="font-bold text-lg">Triage: {analysis.emergencyLevel}</h2>
                </div>
                <p className="text-sm opacity-80 leading-relaxed">
                  {analysis.triageReasoning}
                </p>
                {analysis.emergencyLevel === 'Critical' && (
                  <button className="w-full mt-4 py-3 bg-red-600 text-white rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-red-700 transition-colors shadow-lg shadow-red-200">
                    <Phone className="w-4 h-4" />
                    CALL AMBULANCE NOW
                  </button>
                )}
              </motion.div>
            )}

            {/* Nearby Facilities */}
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-slate-900 flex items-center gap-2">
                  <Navigation className="w-4 h-4 text-emerald-500" />
                  Nearby Medical Help
                </h3>
                {locationError && (
                  <span className="text-[10px] text-amber-600 font-medium">Location Error</span>
                )}
              </div>

              {/* Hospitals */}
              <div className="space-y-3">
                <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Emergency Hospitals</h4>
                {nearbyFacilities.hospitals.length > 0 ? (
                  nearbyFacilities.hospitals.map((h, i) => (
                    <a
                      key={i}
                      href={h.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block p-3 bg-white border border-slate-100 rounded-2xl hover:border-emerald-200 hover:shadow-md transition-all group"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-slate-800">{h.title}</span>
                        <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-emerald-500 transition-colors" />
                      </div>
                    </a>
                  ))
                ) : (
                  <div className="p-4 bg-slate-100 rounded-2xl text-xs text-slate-400 text-center border border-dashed border-slate-200">
                    {isLoading ? "Searching..." : "No hospitals found yet. Describe symptoms to search."}
                  </div>
                )}
              </div>

              {/* Doctors */}
              <div className="space-y-3">
                <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Recommended Specialists</h4>
                {nearbyFacilities.doctors.length > 0 ? (
                  nearbyFacilities.doctors.map((d, i) => (
                    <a
                      key={i}
                      href={d.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block p-3 bg-white border border-slate-100 rounded-2xl hover:border-emerald-200 hover:shadow-md transition-all group"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-slate-800">{d.title}</span>
                        <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-emerald-500 transition-colors" />
                      </div>
                    </a>
                  ))
                ) : (
                  <div className="p-4 bg-slate-100 rounded-2xl text-xs text-slate-400 text-center border border-dashed border-slate-200">
                    {isLoading ? "Searching..." : "No specialists found yet."}
                  </div>
                )}
              </div>

              {/* Ambulance */}
              <div className="space-y-3">
                <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Ambulance Services</h4>
                {nearbyFacilities.ambulances.length > 0 ? (
                  nearbyFacilities.ambulances.map((a, i) => (
                    <a
                      key={i}
                      href={a.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block p-3 bg-white border border-slate-100 rounded-2xl hover:border-emerald-200 hover:shadow-md transition-all group"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-slate-800">{a.title}</span>
                        <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-emerald-500 transition-colors" />
                      </div>
                    </a>
                  ))
                ) : (
                  <div className="p-4 bg-slate-100 rounded-2xl text-xs text-slate-400 text-center border border-dashed border-slate-200">
                    {isLoading ? "Searching..." : "No ambulance services found yet."}
                  </div>
                )}
              </div>
            </div>

            {/* Vital Signs (Mock for UI) */}
            <div className="p-5 bg-slate-900 rounded-3xl text-white space-y-4 shadow-xl">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm flex items-center gap-2">
                  <Activity className="w-4 h-4 text-emerald-400" />
                  Health Monitoring
                </h3>
                <span className="text-[10px] bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded-full font-bold">LIVE</span>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <p className="text-[10px] text-slate-400 uppercase font-bold">Heart Rate</p>
                  <p className="text-xl font-mono">72 <span className="text-xs text-slate-500">BPM</span></p>
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] text-slate-400 uppercase font-bold">SpO2</p>
                  <p className="text-xl font-mono">98 <span className="text-xs text-slate-500">%</span></p>
                </div>
              </div>
              <div className="pt-2 border-t border-white/10">
                <p className="text-[10px] text-slate-500 italic">Connect wearable device for real-time tracking.</p>
              </div>
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
}
