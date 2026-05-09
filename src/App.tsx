/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Rocket, 
  Brain, 
  Keyboard, 
  LayoutGrid, 
  Gamepad2, 
  ChevronRight,
  ArrowLeft,
  Users,
  Copy,
  Check,
  LogOut,
  Play
} from 'lucide-react';
import { initializeApp } from 'firebase/app';
import { 
  getFirestore, 
  doc, 
  setDoc, 
  onSnapshot, 
  collection, 
  updateDoc, 
  serverTimestamp,
  query,
  where,
  getDocs,
  getDocFromServer
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { GAMES } from './constants';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
  }
}

const app = initializeApp(firebaseConfig);
const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

const handleFirestoreError = (error: unknown, operationType: OperationType, path: string | null) => {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: null, // No auth in this app
      email: null,
      emailVerified: null,
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
};

// Test connection
const testConnection = async () => {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if(error instanceof Error && error.message.includes('the client is offline')) {
      console.error("Please check your Firebase configuration.");
    }
  }
};
testConnection();

const IconMap: Record<string, any> = {
  Rocket,
  Brain,
  Keyboard,
  LayoutGrid
};

const CLIENT_ID = Math.random().toString(36).substring(2, 15);

export default function App() {
  const [roomCode, setRoomCode] = useState("");
  const [playerName, setPlayerName] = useState("");
  const [currentRoomId, setCurrentRoomId] = useState<string | null>(null);
  const [roomData, setRoomData] = useState<any>(null);
  const [players, setPlayers] = useState<any[]>([]);
  const [isHost, setIsHost] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!currentRoomId) return;

    const roomRef = doc(db, 'rooms', currentRoomId);
    const unsubscribeRoom = onSnapshot(roomRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data();
        setRoomData(data);
        setIsHost(data.hostId === CLIENT_ID);
      } else {
        handleLeave();
      }
    }, (err) => handleFirestoreError(err, OperationType.GET, `rooms/${currentRoomId}`));

    const playersRef = collection(db, 'rooms', currentRoomId, 'players');
    const unsubscribePlayers = onSnapshot(playersRef, (snapshot) => {
      const pList = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      setPlayers(pList);
    }, (err) => handleFirestoreError(err, OperationType.LIST, `rooms/${currentRoomId}/players`));

    return () => {
      unsubscribeRoom();
      unsubscribePlayers();
    };
  }, [currentRoomId]);

  const handleCreateRoom = async () => {
    if (!playerName.trim()) {
      setError("Please enter your name first");
      return;
    }
    setError("");
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const roomId = code;
    
    try {
      // Create Room
      await setDoc(doc(db, 'rooms', roomId), {
        hostId: CLIENT_ID,
        activeGameId: GAMES[0].id,
        status: 'waiting',
        createdAt: serverTimestamp(),
      });

      // Add Self as Player using CLIENT_ID as doc name
      await setDoc(doc(db, 'rooms', roomId, 'players', CLIENT_ID), {
        name: playerName.toUpperCase().substring(0, 12),
        joinedAt: serverTimestamp(),
      });

      setCurrentRoomId(roomId);
    } catch (err) {
      console.error(err);
      setError("Failed to create room. Check console for details.");
    }
  };

  const handleJoinRoom = async () => {
    if (!playerName.trim()) {
      setError("Please enter your name first");
      return;
    }
    if (!roomCode.trim()) {
      setError("Enter a room code");
      return;
    }
    setError("");

    try {
      // Check if room exists using getDoc (direct lookup)
      const roomRef = doc(db, 'rooms', roomCode);
      const roomSnap = await getDocFromServer(roomRef);
      
      if (!roomSnap.exists()) {
        setError("Room not found. Check the code.");
        return;
      }

      // Add Self as Player
      await setDoc(doc(db, 'rooms', roomCode, 'players', CLIENT_ID), {
        name: playerName.toUpperCase().substring(0, 12),
        joinedAt: serverTimestamp(),
      });

      setCurrentRoomId(roomCode);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `rooms/${roomCode}/players/${CLIENT_ID}`);
    }
  };

  const handleLeave = () => {
    setCurrentRoomId(null);
    setRoomData(null);
    setPlayers([]);
    setIsHost(false);
  };

  const activeGame = useMemo(() => 
    GAMES.find(g => g.id === (roomData?.activeGameId || null)), 
  [roomData?.activeGameId]);

  const copyCode = () => {
    navigator.clipboard.writeText(currentRoomId || "");
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen text-white font-sans selection:bg-cyan-500 selection:text-white flex flex-col items-center">
      <AnimatePresence mode="wait">
        {!currentRoomId ? (
          <motion.div
            key="entry"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="w-full max-w-md p-8 md:p-12 flex flex-col items-center justify-center min-h-screen"
          >
            <div className="mb-12 text-center text-center">
              <div className="inline-flex items-center gap-3 mb-4">
                <div className="w-12 h-12 bg-white/10 rounded-[20px] flex items-center justify-center border border-white/20">
                  <Gamepad2 size={24} className="text-cyan-400" />
                </div>
                <h1 className="text-4xl font-black tracking-tighter font-display uppercase italic text-gradient">AETHER</h1>
              </div>
              <p className="text-gray-500 font-bold uppercase tracking-[0.2em] text-[10px]">
                Global Game Hub
              </p>
            </div>

            <div className="w-full space-y-4">
              <div className="glass p-8 rounded-[32px] border-white/10 shadow-2xl">
                <div className="space-y-6">
                  <div>
                    <label className="text-[10px] uppercase font-black tracking-widest text-gray-500 mb-2 block px-2">Nickname</label>
                    <input 
                      type="text" 
                      placeholder="ENTER NAME"
                      value={playerName}
                      onChange={(e) => setPlayerName(e.target.value.toUpperCase())}
                      maxLength={12}
                      className="w-full glass bg-white/5 border-white/10 rounded-2xl py-4 px-6 text-xl font-black tracking-widest uppercase placeholder:text-gray-700 focus:outline-none focus:border-cyan-400/50 transition-all text-center"
                    />
                  </div>
                  
                  <div className="h-px bg-white/5" />

                  <div className="space-y-4">
                    <div className="space-y-2">
                       <input 
                        type="text" 
                        placeholder="ROOM CODE"
                        value={roomCode}
                        onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                        className="w-full glass bg-white/5 border-white/10 rounded-2xl py-4 px-6 text-xl font-black tracking-widest uppercase placeholder:text-gray-700 focus:outline-none focus:border-cyan-400/50 transition-all text-center"
                      />
                      <button 
                        onClick={handleJoinRoom}
                        className="w-full py-4 bg-white text-black font-black uppercase tracking-[0.2em] rounded-2xl hover:bg-gray-200 transition-all active:scale-95 text-sm shadow-xl shadow-white/10"
                      >
                        Join Room
                      </button>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="h-px flex-1 bg-white/5" />
                      <span className="text-[9px] font-black text-gray-600 tracking-widest uppercase">OR</span>
                      <div className="h-px flex-1 bg-white/5" />
                    </div>

                    <button 
                      onClick={handleCreateRoom}
                      className="w-full py-4 glass border-white/10 text-white font-black uppercase tracking-[0.2em] rounded-2xl hover:bg-white/5 transition-all active:scale-95 text-sm"
                    >
                      Host Game
                    </button>
                  </div>
                </div>
              </div>

              {error && (
                <motion.p 
                  initial={{ opacity: 0, y: -10 }} 
                  animate={{ opacity: 1, y: 0 }}
                  className="text-rose-500 text-[10px] font-black uppercase tracking-widest text-center"
                >
                  {error}
                </motion.p>
              )}
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="lobby"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="w-full max-w-7xl p-6 md:p-12 relative z-10"
          >
            {/* Lobby Header */}
            <header className="flex flex-col md:flex-row md:items-center justify-between gap-8 mb-12">
              <div className="flex items-center gap-6">
                <button 
                  onClick={handleLeave}
                  className="p-3 glass rounded-2xl border-white/10 hover:bg-white/5 text-gray-400 transition-colors"
                >
                  <LogOut size={24} />
                </button>
                <div>
                  <div className="flex items-center gap-3">
                    <span className="text-[10px] font-black uppercase tracking-widest text-cyan-400">Hub Protocol</span>
                    <div className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
                  </div>
                  <h1 className="text-3xl font-black italic tracking-tighter uppercase italic text-gradient">
                    {roomData?.status === 'playing' ? 'Session Live' : 'Lobby Sync'}
                  </h1>
                </div>
              </div>

              <div className="flex flex-col md:flex-row items-center gap-4">
                <div onClick={copyCode} className="group relative glass px-8 py-4 rounded-[32px] border-white/20 cursor-pointer hover:bg-white/10 transition-all flex flex-col items-center">
                   <span className="text-[9px] font-black uppercase tracking-[0.3em] text-gray-500 mb-1">Room Code</span>
                   <div className="flex items-center gap-3">
                     <span className="text-3xl font-black tracking-[0.1em] text-cyan-400">{currentRoomId}</span>
                     {copied ? <Check size={18} className="text-cyan-400" /> : <Copy size={18} className="text-gray-500" />}
                   </div>
                </div>

                {isHost && roomData?.status === 'waiting' && (
                  <button 
                    onClick={async () => await updateDoc(doc(db, 'rooms', currentRoomId!), { status: 'playing' })}
                    className="w-full md:w-auto px-12 py-6 bg-cyan-400 text-black font-black uppercase tracking-[0.3em] rounded-[32px] hover:bg-cyan-300 transition-all shadow-xl shadow-cyan-400/20 flex items-center justify-center gap-3"
                  >
                    <Play size={20} fill="currentColor" />
                    Start Entry
                  </button>
                )}
              </div>
            </header>

            {/* Lobby Content */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              {/* Players Sidebar */}
              <aside className="lg:col-span-3 space-y-6">
                <div className="glass p-6 rounded-[32px] border-white/10">
                  <div className="flex items-center justify-between mb-8 px-2">
                    <h2 className="text-[10px] font-black uppercase tracking-widest text-gray-500">Fleet Members</h2>
                    <div className="flex items-center gap-2 bg-white/5 px-3 py-1 rounded-full border border-white/10">
                      <Users size={12} className="text-cyan-400" />
                      <span className="text-xs font-black">{players.length}</span>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-2 lg:grid-cols-1 gap-3">
                    <AnimatePresence>
                      {players.map((p, i) => (
                        <motion.div
                          key={p.id || i}
                          initial={{ opacity: 0, x: -20 }}
                          animate={{ opacity: 1, x: 0 }}
                          className={`p-4 rounded-2xl border flex items-center justify-between backdrop-blur-md ${p.playerId === CLIENT_ID ? 'bg-white/10 border-white/20' : 'bg-white/5 border-white/5'}`}
                        >
                          <span className="font-black uppercase tracking-widest text-[10px] truncate">{p.name}</span>
                          {p.playerId === roomData?.hostId && (
                             <span className="text-[7px] bg-cyan-400 text-black px-1.5 py-0.5 rounded-full font-black uppercase tracking-widest">HOST</span>
                          )}
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>
                </div>
              </aside>

              {/* Game Selection / Playing View */}
              <main className="lg:col-span-9">
                {roomData?.status === 'playing' ? (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="glass rounded-[48px] border-white/20 aspect-video flex flex-col items-center justify-center p-8 md:p-12 text-center relative overflow-hidden shadow-2xl"
                  >
                    <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/10 to-purple-500/10 -z-10" />
                    
                    <div className="p-8 bg-white/5 rounded-[40px] border border-white/10 mb-8 shadow-inner">
                      {activeGame && <activeGame.icon size={72} className="text-cyan-400" />}
                    </div>
                    <h2 className="text-4xl md:text-6xl font-black italic tracking-tighter mb-4 uppercase text-gradient">
                      {activeGame?.title}
                    </h2>
                    <p className="text-gray-400 max-w-lg mb-10 text-sm md:text-lg leading-relaxed font-medium">
                      Initializing sequence. Prepare for entry.
                    </p>

                    {isHost && (
                      <button 
                        onClick={async () => await updateDoc(doc(db, 'rooms', currentRoomId!), { status: 'waiting' })}
                        className="px-10 py-4 glass text-rose-400 font-black uppercase tracking-widest rounded-2xl border-rose-400/20 hover:bg-rose-400/5 transition-all text-[10px]"
                      >
                        Terminate Session
                      </button>
                    )}
                  </motion.div>
                ) : (
                  <div className="space-y-8">
                    <div className="flex items-center justify-between px-4">
                      <div>
                        <h2 className="text-2xl font-black uppercase tracking-tight italic">Select Experience</h2>
                        <p className="text-[10px] text-gray-500 font-bold uppercase tracking-widest">Protocol restricted to host control</p>
                      </div>
                      {!isHost && (
                        <div className="glass px-4 py-2 rounded-full border-white/5 text-[9px] font-black uppercase tracking-widest text-cyan-400 animate-pulse">
                          Waiting for Host
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {GAMES.map((game, i) => {
                        const Icon = IconMap[game.icon] || Gamepad2;
                        const isSelected = roomData?.activeGameId === game.id;
                        
                        return (
                          <motion.div
                            key={game.id}
                            whileHover={isHost ? { scale: 1.02, y: -4 } : {}}
                            onClick={async () => {
                              if (isHost && !isSelected) {
                                await updateDoc(doc(db, 'rooms', currentRoomId!), { 
                                  activeGameId: game.id,
                                  status: 'waiting'
                                });
                              }
                            }}
                            className={`relative glass rounded-[32px] p-6 cursor-pointer transition-all duration-300 border-2 ${
                              isSelected ? 'border-cyan-400 bg-white/10 shadow-[0_0_20px_rgba(34,211,238,0.1)]' : 'border-white/5 hover:border-white/20'
                            } ${!isHost && 'cursor-default'}`}
                          >
                            <div className="flex items-center gap-4 mb-4">
                              <div className={`p-3 rounded-2xl border transition-colors ${isSelected ? 'bg-cyan-400 text-black border-transparent' : 'bg-white/5 text-cyan-400 border-white/10'}`}>
                                <Icon size={24} />
                              </div>
                              <div>
                                <h3 className="font-black uppercase tracking-tight italic text-lg">{game.title}</h3>
                                <div className="flex items-center gap-2">
                                  <span className="text-[9px] font-black uppercase tracking-widest text-gray-500">{game.players}</span>
                                </div>
                              </div>
                            </div>
                            <p className="text-gray-400 text-[10px] line-clamp-2 leading-relaxed h-10">
                              {game.description}
                            </p>
                            
                            {isSelected && (
                              <div className="absolute top-6 right-6">
                                <div className="w-2 h-2 rounded-full bg-cyan-400 shadow-lg shadow-cyan-400/50" />
                              </div>
                            )}
                          </motion.div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </main>
            </div>

            <footer className="mt-16 pt-8 border-t border-white/5 text-center">
              <span className="text-[8px] text-gray-600 font-black uppercase tracking-[0.4em]">AETHER QUANTUM TUNNEL ACTIVE • SECURE LINK</span>
            </footer>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Background Grid Pattern */}
      <div 
        className="fixed inset-0 pointer-events-none opacity-[0.03]"
        style={{ 
          backgroundImage: 'radial-gradient(#ffffff 1px, transparent 1px)', 
          backgroundSize: '40px 40px' 
        }} 
      />
    </div>
  );
}
