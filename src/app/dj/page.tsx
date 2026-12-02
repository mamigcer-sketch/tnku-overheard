"use client";

import { useEffect, useState, useRef } from 'react';
import Image from 'next/image';
import { getActiveMessage, getMixVoteStats, getActiveChorus } from '../admin/actions';
import {
  Mic2,
  Headphones,
  Flame,
  Camera,
  Volume2,
  Crown,
  Music,
  Radio,
} from 'lucide-react';

const GENRE_THEMES: Record<
  string,
  {
    label: string;
    icon: any;
    hex: string;
    textAccent: string;
    badgeBg: string;
    borderGlow: string;
    laserLine: string;
  }
> = {
  MIX_POP: {
    label: 'TÜRKÇE POP İSTEĞİ',
    icon: Mic2,
    hex: '#ef4444',
    textAccent: 'text-red-400',
    badgeBg: 'bg-red-950/90 border-red-500/60 text-red-300',
    borderGlow: 'border-red-500/50 shadow-[0_0_65px_rgba(239,68,68,0.28)]',
    laserLine: 'from-transparent via-red-500 to-transparent',
  },
  MIX_RAP: {
    label: 'TÜRKÇE RAP İSTEĞİ',
    icon: Headphones,
    hex: '#3b82f6',
    textAccent: 'text-blue-400',
    badgeBg: 'bg-blue-950/90 border-blue-500/60 text-blue-300',
    borderGlow: 'border-blue-500/50 shadow-[0_0_65px_rgba(59,130,246,0.28)]',
    laserLine: 'from-transparent via-blue-500 to-transparent',
  },
  MIX_ROCK: {
    label: 'TÜRKÇE ROCK İSTEĞİ',
    icon: Flame,
    hex: '#f97316',
    textAccent: 'text-orange-400',
    badgeBg: 'bg-orange-950/90 border-orange-500/60 text-orange-300',
    borderGlow: 'border-orange-500/50 shadow-[0_0_65px_rgba(249,115,22,0.28)]',
    laserLine: 'from-transparent via-orange-500 to-transparent',
  },
};

export default function DjTurkceMixNightScreen() {
  const [displayedMessage, setDisplayedMessage] = useState<any>(null);
  const [pendingRevealMessage, setPendingRevealMessage] = useState<any>(null);
  const [countdown, setCountdown] = useState<number | null>(null);

  // Canlı Nakarat / Karaoke State
  const [activeChorus, setActiveChorus] = useState<any>(null);

  // Canlı Tür Oylaması State
  const [voteStats, setVoteStats] = useState({ roundId: '1', pop: 0, rap: 0, rock: 0, total: 0 });

  const [floatingEmojis, setFloatingEmojis] = useState<{ id: number; emoji: string; left: number }[]>([]);
  const [photoState, setPhotoState] = useState<{ active: boolean; photoUrl: string | null }>({
    active: false,
    photoUrl: null,
  });

  // Tam Ekran Intro / Loop Video State
  const [videoState, setVideoState] = useState<{ active: boolean; loop: boolean; startedAt: number }>({
    active: false,
    loop: false,
    startedAt: 0,
  });
  const [isVideoMutedFallback, setIsVideoMutedFallback] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const lastMessageIdRef = useRef<string | null>(null);
  const isFirstFetchRef = useRef<boolean>(true);
  const countdownRef = useRef<number | null>(null);
  const processedReactionIds = useRef<Set<number>>(new Set());

  useEffect(() => {
    countdownRef.current = countdown;
  }, [countdown]);

  // Canlı Oylama + Aktif İstek Şarkı + Canlı Nakarat Senkronizasyonu
  useEffect(() => {
    const syncStage = async () => {
      try {
        const [activeMsg, statsData, chorusData] = await Promise.all([
          getActiveMessage(),
          getMixVoteStats(),
          getActiveChorus(),
        ]);

        setActiveChorus(chorusData || null);

        if (statsData) {
          setVoteStats(statsData);
        }

        if (!activeMsg) {
          lastMessageIdRef.current = null;
          setDisplayedMessage(null);
          setPendingRevealMessage(null);
          setCountdown(null);
          isFirstFetchRef.current = false;
          return;
        }

        if (isFirstFetchRef.current) {
          isFirstFetchRef.current = false;
          lastMessageIdRef.current = activeMsg.id;
          setDisplayedMessage(activeMsg);
          return;
        }

        if (activeMsg.id !== lastMessageIdRef.current) {
          lastMessageIdRef.current = activeMsg.id;
          setPendingRevealMessage(activeMsg);
          setCountdown(3);
        } else if (countdownRef.current === null) {
          setDisplayedMessage(activeMsg);
        }
      } catch (e) {
        console.error('Sahne senkronizasyon hatası:', e);
      }
    };

    syncStage();
    const interval = setInterval(syncStage, 1000);
    return () => clearInterval(interval);
  }, []);

  // 3 -> 2 -> 1 Geri Sayım Zamanlayıcısı
  useEffect(() => {
    if (countdown === null) return;

    const timer = setTimeout(() => {
      if (countdown > 1) {
        setCountdown(countdown - 1);
      } else {
        setDisplayedMessage(pendingRevealMessage);
        setCountdown(null);
      }
    }, 800);

    return () => clearTimeout(timer);
  }, [countdown, pendingRevealMessage]);

  // Intro / Loop Video Modu Kontrolü
  useEffect(() => {
    const fetchVideoState = async () => {
      try {
        const res = await fetch('/api/video?t=' + Date.now(), { cache: 'no-store' });
        const data = await res.json();
        if (data && typeof data.active === 'boolean') {
          setVideoState((prev) => {
            if (
              prev.active !== data.active ||
              prev.loop !== data.loop ||
              prev.startedAt !== data.startedAt
            ) {
              return data;
            }
            return prev;
          });
        }
      } catch (e) {
        console.error(e);
      }
    };

    fetchVideoState();
    const interval = setInterval(fetchVideoState, 1000);
    return () => clearInterval(interval);
  }, []);

  // Video başladığında sesiyle oynatmayı dene
  useEffect(() => {
    if (!videoState.active || !videoRef.current) return;
    const vid = videoRef.current;

    const startPlayback = async () => {
      try {
        vid.currentTime = 0;
        vid.muted = false;
        setIsVideoMutedFallback(false);
        await vid.play();
      } catch {
        try {
          vid.muted = true;
          setIsVideoMutedFallback(true);
          await vid.play();
        } catch (err) {
          console.error('Video oynatma hatası:', err);
        }
      }
    };

    startPlayback();
  }, [videoState.active, videoState.startedAt]);

  const handleVideoEnded = async () => {
    setVideoState({ active: false, loop: false, startedAt: 0 });
    try {
      await fetch('/api/video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'stop' }),
      });
    } catch (e) {
      console.error(e);
    }
  };

  const handleUnmuteVideo = () => {
    if (videoRef.current) {
      videoRef.current.muted = false;
      setIsVideoMutedFallback(false);
    }
  };

  // Fotoğraf Modu Kontrolü
  useEffect(() => {
    const fetchPhotoState = async () => {
      try {
        const res = await fetch('/api/photo?t=' + Date.now(), { cache: 'no-store' });
        const data = await res.json();
        if (data) setPhotoState(data);
      } catch (e) {
        console.error(e);
      }
    };

    fetchPhotoState();
    const interval = setInterval(fetchPhotoState, 1500);
    return () => clearInterval(interval);
  }, []);

  // Uçuşan Canlı Tepki Emojileri
  useEffect(() => {
    const fetchReactions = async () => {
      try {
        const res = await fetch('/api/reaction?t=' + Date.now(), { cache: 'no-store' });
        const data = await res.json();
        if (data && data.reactions) {
          data.reactions.forEach((item: { id: number; emoji: string }) => {
            if (!processedReactionIds.current.has(item.id)) {
              processedReactionIds.current.add(item.id);
              const left = Math.random() * 84 + 8;
              setFloatingEmojis((prev) => [...prev, { id: item.id, emoji: item.emoji, left }]);
              setTimeout(() => {
                setFloatingEmojis((prev) => prev.filter((e) => e.id !== item.id));
              }, 2600);
            }
          });
        }
      } catch (e) {
        console.error(e);
      }
    };

    fetchReactions();
    const interval = setInterval(fetchReactions, 800);
    return () => clearInterval(interval);
  }, []);

  const activeSource = countdown !== null ? pendingRevealMessage : displayedMessage;
  const currentTheme = activeSource
    ? GENRE_THEMES[activeSource.location] || GENRE_THEMES.MIX_POP
    : GENRE_THEMES.MIX_POP;
  const CategoryIcon = currentTheme.icon;

  const getTextSizeClass = (len: number) => {
    if (len <= 35) return 'text-4xl md:text-6xl leading-[1.1]';
    if (len <= 95) return 'text-3xl md:text-5xl leading-[1.15]';
    return 'text-2xl md:text-4xl leading-[1.2]';
  };

  const getChorusSizeClass = (len: number) => {
    if (len <= 70) return 'text-4xl md:text-7xl leading-[1.18]';
    if (len <= 140) return 'text-3xl md:text-6xl leading-[1.2]';
    return 'text-2xl md:text-5xl leading-[1.24]';
  };

  const getPct = (val: number) => (voteStats.total === 0 ? 0 : Math.round((val / voteStats.total) * 100));
  const popPct = getPct(voteStats.pop);
  const rapPct = getPct(voteStats.rap);
  const rockPct = getPct(voteStats.rock);

  const maxVotes = Math.max(voteStats.pop, voteStats.rap, voteStats.rock);
  const hasLeader = voteStats.total > 0;

  const voteCards = [
    {
      id: 'pop',
      title: 'TÜRKÇE POP',
      subtitle: 'HİTLER & DANS',
      count: voteStats.pop,
      pct: popPct,
      icon: Mic2,
      hex: '#ef4444',
      riseGradient: 'from-red-600/45 via-rose-600/20 to-transparent',
      barBg: 'bg-red-500',
      trackBg: 'bg-red-500/15',
      borderNormal: 'border-white/10',
      borderLead: 'border-red-400/90 shadow-[0_0_75px_rgba(239,68,68,0.42)]',
      text: 'text-red-400',
    },
    {
      id: 'rap',
      title: 'TÜRKÇE RAP',
      subtitle: 'TRAP & HIP-HOP',
      count: voteStats.rap,
      pct: rapPct,
      icon: Headphones,
      hex: '#3b82f6',
      riseGradient: 'from-blue-600/45 via-indigo-600/20 to-transparent',
      barBg: 'bg-blue-500',
      trackBg: 'bg-blue-500/15',
      borderNormal: 'border-white/10',
      borderLead: 'border-blue-400/90 shadow-[0_0_75px_rgba(59,130,246,0.42)]',
      text: 'text-blue-400',
    },
    {
      id: 'rock',
      title: 'TÜRKÇE ROCK',
      subtitle: 'EFSANELER & GİTAR',
      count: voteStats.rock,
      pct: rockPct,
      icon: Flame,
      hex: '#f97316',
      riseGradient: 'from-orange-600/45 via-amber-600/20 to-transparent',
      barBg: 'bg-orange-500',
      trackBg: 'bg-orange-500/15',
      borderNormal: 'border-white/10',
      borderLead: 'border-orange-400/90 shadow-[0_0_75px_rgba(249,115,22,0.42)]',
      text: 'text-orange-400',
    },
  ];

  // Lider olan türün rengini sahne atmosferine yansıt
  const leadingCard = hasLeader ? voteCards.find((c) => c.count === maxVotes) : null;
  const stageAccentHex = activeChorus
    ? '#f59e0b'
    : displayedMessage
    ? currentTheme.hex
    : leadingCard
    ? leadingCard.hex
    : '#ef4444';

  return (
    <main className="h-screen w-screen bg-[#030207] text-white flex flex-col justify-between px-7 py-5 md:px-14 md:py-7 select-none relative overflow-hidden">
      {/* 🎬 TAM EKRAN INTRO / LOOP VİDEO MODU */}
      {videoState.active && (
        <div className="fixed inset-0 z-50 bg-black flex items-center justify-center">
          <video
            key={videoState.startedAt}
            ref={videoRef}
            src="/intro.mp4"
            preload="auto"
            muted={isVideoMutedFallback}
            loop={videoState.loop}
            playsInline
            onEnded={videoState.loop ? undefined : handleVideoEnded}
            className="w-screen h-screen object-contain bg-black"
          />
          {isVideoMutedFallback && (
            <button
              onClick={handleUnmuteVideo}
              className="fixed bottom-8 right-8 z-50 px-5 py-3 rounded-full bg-red-600 text-white font-black text-xs tracking-widest uppercase flex items-center gap-2 shadow-2xl animate-bounce cursor-pointer"
            >
              <Volume2 size={18} /> SESİ AÇ
            </button>
          )}
        </div>
      )}

      {/* CANLI FOTOĞRAF MODU */}
      {!videoState.active && photoState.active && photoState.photoUrl && (
        <div className="fixed inset-0 z-50 bg-black flex flex-col items-center justify-center p-6">
          <span className="text-sm md:text-base font-black tracking-[0.4em] text-amber-400 uppercase mb-4 flex items-center gap-2">
            <Camera size={20} /> GECENİN KARESİ
          </span>
          <img
            src={photoState.photoUrl}
            alt="Gecenin Karesi"
            className="max-w-[92vw] max-h-[82vh] object-contain"
          />
        </div>
      )}

      {/* Uçuşan Tepki Emojileri */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden z-40">
        {floatingEmojis.map((item) => (
          <div
            key={item.id}
            className="absolute bottom-8 text-6xl md:text-8xl"
            style={{
              left: `${item.left}%`,
              animation: 'floatUpDj 2.6s ease-out forwards',
            }}
          >
            {item.emoji}
          </div>
        ))}
      </div>

      {/* DİNAMİK SAHNE SPOTLARI & IŞIK HÜZMESİ */}
      <div
        className="absolute inset-0 transition-all duration-1000 pointer-events-none"
        style={{
          background: `radial-gradient(circle at 50% 45%, ${stageAccentHex}33 0%, transparent 60%), radial-gradient(circle at 12% 15%, rgba(239, 68, 68, 0.16) 0%, transparent 45%), radial-gradient(circle at 88% 85%, rgba(59, 130, 246, 0.16) 0%, #030207 74%)`,
        }}
      />

      {/* İnce Kulüp Izgara Dokusu */}
      <div
        className="absolute inset-0 opacity-[0.06] pointer-events-none"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.2) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.2) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
        }}
      />

      {/* ÜST SAHNE BARI */}
      <header className="relative z-10 flex items-center justify-between">
        <div className="flex items-center gap-5 md:gap-6">
          <div className="relative w-14 h-14 md:w-20 md:h-20 shrink-0">
            <Image
              src="/5555.png"
              alt="Logo"
              fill
              priority
              className="object-contain drop-shadow-[0_0_24px_rgba(255,255,255,0.3)]"
            />
          </div>

          <div className="pl-4 md:pl-6 border-l border-white/15">
            <div className="flex items-center gap-2 text-[10px] md:text-xs font-black tracking-[0.35em] text-white/65 uppercase">
              <span>CHERRY MOOD</span>
              <span className="text-red-500">×</span>
              <span>OFFDAY</span>
            </div>
            <h1 className="text-2xl md:text-4xl font-black tracking-tight uppercase leading-none mt-1">
              TÜRKÇE{' '}
              <span className="bg-gradient-to-r from-red-500 via-orange-400 to-blue-500 bg-clip-text text-transparent">
                MIX NIGHT
              </span>
            </h1>
          </div>

          <div className="hidden xl:block pl-6 border-l border-white/15">
            <span className="text-[10px] font-black tracking-[0.35em] text-amber-400 uppercase block">
              ON STAGE
            </span>
            <span className="text-xl font-black tracking-[0.14em] text-white uppercase">
              DJ TURGAY ÖZDEMİR
            </span>
          </div>
        </div>

        {/* Sağ Üst Canlı Ekolayzır Rozeti */}
        <div className="flex items-center gap-3.5 px-5 py-2.5 rounded-full bg-white/[0.04] backdrop-blur-xl border border-white/15 shadow-lg">
          <div className="flex items-end gap-1 h-4">
            <span className="w-1 bg-red-500 rounded-full animate-[eqBar_0.6s_ease-in-out_infinite]" />
            <span className="w-1 bg-amber-400 rounded-full animate-[eqBar_0.45s_ease-in-out_infinite_0.15s]" />
            <span className="w-1 bg-blue-500 rounded-full animate-[eqBar_0.55s_ease-in-out_infinite_0.3s]" />
            <span className="w-1 bg-red-500 rounded-full animate-[eqBar_0.5s_ease-in-out_infinite_0.1s]" />
          </div>
          <span className="text-xs md:text-sm font-black tracking-[0.28em] text-white uppercase">
            {activeChorus ? 'HEP BİR AĞIZDAN' : 'CANLI SAHNE'}
          </span>
        </div>
      </header>

      {/* MERKEZ SAHNE */}
      {activeChorus ? (
        /* 🎤 TAM EKRAN CANLI NAKARAT / KARAOKE SAHNESİ */
        <section
          key={activeChorus.id}
          style={{ animation: 'confessionReveal 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards' }}
          className="relative z-10 my-auto w-full max-w-[90vw] mx-auto flex flex-col items-center justify-center text-center"
        >
          {/* Üst Şarkı / Sanatçı Rozeti */}
          <div className="inline-flex items-center gap-3 px-6 py-2.5 rounded-full bg-amber-400 text-black font-black text-xs md:text-lg tracking-[0.3em] uppercase shadow-[0_0_45px_rgba(251,191,36,0.75)] mb-7">
            <Mic2 size={22} />
            <span>{activeChorus.location || 'CANLI NAKARAT'}</span>
          </div>

          {/* Dev Karaoke Sahne Kutusu */}
          <div className="w-full max-w-6xl relative rounded-[2.6rem] bg-[#090812]/85 backdrop-blur-2xl border-2 border-amber-400/55 shadow-[0_0_95px_rgba(245,158,11,0.3)] px-8 py-10 md:px-16 md:py-14 overflow-hidden">
            {/* Üst ve Alt Altın Lazer Çizgisi */}
            <div className="absolute top-0 inset-x-16 h-[3px] bg-gradient-to-r from-transparent via-amber-400 to-transparent" />
            <div className="absolute bottom-0 inset-x-16 h-[3px] bg-gradient-to-r from-transparent via-amber-400 to-transparent" />

            {/* Köşe HUD Kadrajları */}
            <span className="absolute top-5 left-5 w-6 h-6 border-t-2 border-l-2 border-amber-400 rounded-tl-lg" />
            <span className="absolute top-5 right-5 w-6 h-6 border-t-2 border-r-2 border-amber-400 rounded-tr-lg" />
            <span className="absolute bottom-5 left-5 w-6 h-6 border-b-2 border-l-2 border-amber-400 rounded-bl-lg" />
            <span className="absolute bottom-5 right-5 w-6 h-6 border-b-2 border-r-2 border-amber-400 rounded-br-lg" />

            <p
              style={{
                textShadow: '0 0 60px rgba(251, 191, 36, 0.45), 0 10px 35px rgba(0,0,0,0.95)',
              }}
              className={`font-black text-white tracking-tight whitespace-pre-line break-words ${getChorusSizeClass(
                activeChorus.content.length
              )}`}
            >
              {activeChorus.content}
            </p>

            {/* Alt Ekolayzır Çubukları */}
            <div className="flex items-end justify-center gap-2 h-8 mt-8">
              <span className="w-1.5 bg-amber-400 rounded-full animate-[eqBar_0.5s_ease-in-out_infinite]" />
              <span className="w-1.5 bg-red-500 rounded-full animate-[eqBar_0.65s_ease-in-out_infinite_0.1s]" />
              <span className="w-1.5 bg-amber-400 rounded-full animate-[eqBar_0.4s_ease-in-out_infinite_0.2s]" />
              <span className="w-1.5 bg-orange-500 rounded-full animate-[eqBar_0.55s_ease-in-out_infinite_0.15s]" />
              <span className="w-1.5 bg-amber-400 rounded-full animate-[eqBar_0.45s_ease-in-out_infinite_0.25s]" />
            </div>
          </div>
        </section>
      ) : (
        /* NORMAL SAHNE: İSTEK VİTRİNİ + OYLAMA PODLARI */
        <section className="relative z-10 my-auto w-full max-w-[90vw] mx-auto flex flex-col items-center justify-center gap-8 md:gap-11">
          {/* 1. ÜST BLOK: 3-2-1 SAYACI / SAHNE VİTRİNİ / ÇAĞRI BAŞLIĞI */}
          {countdown !== null ? (
            <div className="flex flex-col items-center justify-center text-center">
              <span className="text-sm md:text-xl font-black tracking-[0.55em] text-amber-400 uppercase mb-2 animate-pulse">
                SAHNEYE İSTEK GELİYOR
              </span>

              <div className="relative flex items-center justify-center">
                <div
                  key={`ring-${countdown}`}
                  style={{ animation: 'shockwave 0.85s ease-out forwards' }}
                  className="absolute w-48 h-48 md:w-72 md:h-72 rounded-full border-4 border-red-500/70 pointer-events-none"
                />
                <span
                  key={`num-${countdown}`}
                  style={{
                    animation: 'countdownSlam 0.8s cubic-bezier(0.16, 1, 0.3, 1) forwards',
                    textShadow: '0 0 80px rgba(239, 68, 68, 0.95), 0 0 160px rgba(59, 130, 246, 0.65)',
                  }}
                  className="text-[10rem] md:text-[16rem] font-black leading-none text-white tracking-tighter"
                >
                  {countdown}
                </span>
              </div>
            </div>
          ) : displayedMessage ? (
            <div
              key={displayedMessage.id}
              style={{ animation: 'confessionReveal 0.75s cubic-bezier(0.16, 1, 0.3, 1) forwards' }}
              className="w-full max-w-4xl relative pt-4"
            >
              <div className="absolute top-0 left-1/2 -translate-x-1/2 z-20">
                <div
                  className={`inline-flex items-center gap-2.5 px-5 py-1.5 rounded-full border backdrop-blur-xl text-xs md:text-sm font-black tracking-[0.32em] uppercase shadow-lg ${currentTheme.badgeBg}`}
                >
                  <CategoryIcon size={17} />
                  <span>{currentTheme.label}</span>
                </div>
              </div>

              <div
                className={`relative rounded-3xl bg-[#090812]/85 backdrop-blur-2xl border ${currentTheme.borderGlow} px-8 py-7 md:px-14 md:py-9 text-center overflow-hidden`}
              >
                <div className={`absolute top-0 inset-x-12 h-[2px] bg-gradient-to-r ${currentTheme.laserLine}`} />
                <div className={`absolute bottom-0 inset-x-12 h-[2px] bg-gradient-to-r ${currentTheme.laserLine}`} />

                <span
                  className="absolute top-3.5 left-3.5 w-4 h-4 border-t-2 border-l-2 rounded-tl-md opacity-75"
                  style={{ borderColor: currentTheme.hex }}
                />
                <span
                  className="absolute top-3.5 right-3.5 w-4 h-4 border-t-2 border-r-2 rounded-tr-md opacity-75"
                  style={{ borderColor: currentTheme.hex }}
                />
                <span
                  className="absolute bottom-3.5 left-3.5 w-4 h-4 border-b-2 border-l-2 rounded-bl-md opacity-75"
                  style={{ borderColor: currentTheme.hex }}
                />
                <span
                  className="absolute bottom-3.5 right-3.5 w-4 h-4 border-b-2 border-r-2 rounded-br-md opacity-75"
                  style={{ borderColor: currentTheme.hex }}
                />

                <blockquote
                  style={{
                    textShadow: `0 0 45px ${currentTheme.hex}55, 0 8px 28px rgba(0,0,0,0.95)`,
                  }}
                  className={`font-black text-white tracking-tight break-words mt-1 ${getTextSizeClass(
                    displayedMessage.content.length
                  )}`}
                >
                  {displayedMessage.content}
                </blockquote>
              </div>
            </div>
          ) : (
            <div className="text-center">
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-500/15 border border-amber-400/35 text-amber-300 text-xs md:text-sm font-black tracking-[0.35em] uppercase mb-3">
                <Radio size={16} className="animate-pulse" /> MASADAKİ QR KODU OKUT
              </div>
              <h2
                style={{ textShadow: '0 0 60px rgba(255,255,255,0.2)' }}
                className="text-3xl md:text-6xl font-black tracking-tight uppercase text-white leading-tight"
              >
                DJ&apos;İN HANGİSİNİ ÇALACAĞINI SEN BELİRLE
              </h2>
            </div>
          )}

          {/* 2. ALT BLOK: OYLAMA PODLARI */}
          <div className="w-full flex flex-col md:flex-row items-center justify-center gap-5 md:gap-7">
            {voteCards.map((card) => {
              const Icon = card.icon;
              const isLeading = hasLeader && card.count === maxVotes;
              const isTrailing = hasLeader && !isLeading;

              const sizeClasses = isLeading
                ? 'w-full md:flex-[1.45] min-h-[215px] md:min-h-[255px] p-6 md:p-8 z-20'
                : isTrailing
                ? 'w-full md:flex-1 min-h-[175px] md:min-h-[205px] p-5 md:p-6 opacity-80'
                : 'w-full md:flex-1 min-h-[190px] md:min-h-[225px] p-6';

              return (
                <div
                  key={card.id}
                  className={`relative rounded-[2rem] bg-[#090812]/80 backdrop-blur-2xl border-2 ring-1 ring-white/[0.06] transition-all duration-700 ease-out flex flex-col justify-between ${
                    isLeading ? card.borderLead : card.borderNormal
                  } ${sizeClasses}`}
                >
                  {isLeading && (
                    <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 z-30">
                      <div className="inline-flex items-center gap-1.5 px-4 py-1 rounded-full bg-gradient-to-r from-amber-300 via-amber-400 to-yellow-500 text-black text-xs font-black tracking-[0.2em] uppercase shadow-[0_0_25px_rgba(251,191,36,0.75)]">
                        <Crown size={14} fill="currentColor" />
                        <span>ÖNDE</span>
                      </div>
                    </div>
                  )}

                  <div className="absolute inset-0 rounded-[1.9rem] overflow-hidden pointer-events-none">
                    <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(255,255,255,0.07)_0%,transparent_48%)]" />
                    <div
                      className={`absolute inset-x-0 bottom-0 bg-gradient-to-t ${card.riseGradient} transition-all duration-700`}
                      style={{ height: `${Math.max(card.pct, isLeading ? 22 : 10)}%` }}
                    />
                    {isLeading && (
                      <div
                        className="absolute top-0 inset-x-8 h-[3px] rounded-full"
                        style={{ backgroundColor: card.hex }}
                      />
                    )}
                  </div>

                  <div className="relative z-10 flex items-center justify-between gap-3">
                    <div>
                      <h3
                        className={`font-black tracking-wide text-white transition-all duration-500 ${
                          isLeading ? 'text-2xl md:text-4xl' : 'text-lg md:text-2xl'
                        }`}
                      >
                        {card.title}
                      </h3>
                      <span className="text-[10px] md:text-xs font-bold tracking-[0.25em] text-white/45 uppercase block mt-0.5">
                        {card.subtitle}
                      </span>
                    </div>

                    <div
                      className={`rounded-2xl flex items-center justify-center bg-white/[0.05] border border-white/15 shrink-0 transition-all duration-500 ${
                        isLeading ? 'w-14 h-14 md:w-16 md:h-16' : 'w-11 h-11 md:w-12 md:h-12'
                      }`}
                      style={{ color: card.hex }}
                    >
                      <Icon size={isLeading ? 30 : 22} />
                    </div>
                  </div>

                  <div className="relative z-10 flex items-end justify-between my-3">
                    <div className="flex items-baseline gap-3">
                      <span
                        style={
                          isLeading
                            ? { textShadow: `0 0 42px ${card.hex}99` }
                            : undefined
                        }
                        className={`font-black tabular-nums leading-none transition-all duration-500 ${
                          card.text
                        } ${isLeading ? 'text-6xl md:text-8xl' : 'text-4xl md:text-6xl'}`}
                      >
                        %{card.pct}
                      </span>
                      <span className="text-xs md:text-sm font-black tracking-widest text-white/45 uppercase">
                        {card.count} OY
                      </span>
                    </div>

                    {isLeading && (
                      <div className="flex items-end gap-1.5 h-10 md:h-12">
                        <span className={`w-1.5 ${card.barBg} rounded-full animate-[eqBar_0.5s_ease-in-out_infinite]`} />
                        <span className={`w-1.5 ${card.barBg} rounded-full animate-[eqBar_0.7s_ease-in-out_infinite_0.1s]`} />
                        <span className={`w-1.5 ${card.barBg} rounded-full animate-[eqBar_0.4s_ease-in-out_infinite_0.2s]`} />
                        <span className={`w-1.5 ${card.barBg} rounded-full animate-[eqBar_0.65s_ease-in-out_infinite_0.15s]`} />
                        <span className={`w-1.5 ${card.barBg} rounded-full animate-[eqBar_0.55s_ease-in-out_infinite_0.25s]`} />
                      </div>
                    )}
                  </div>

                  <div className={`relative z-10 w-full h-2 rounded-full ${card.trackBg} overflow-hidden`}>
                    <div
                      className={`h-full rounded-full ${card.barBg} transition-all duration-700`}
                      style={{ width: `${card.pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ALT BİLGİ ŞERİDİ */}
      <footer className="relative z-10 flex items-center justify-between text-white/35 font-black tracking-[0.35em] text-[10px] md:text-xs uppercase">
        <span>CHERRY MOOD • SÜLEYMANPAŞA / TEKİRDAĞ</span>
        <span className="flex items-center gap-2">
          <Music size={13} className="text-red-400" /> DJ TURGAY ÖZDEMİR • OFFDAY ORGANİZASYON
        </span>
      </footer>

      <style jsx global>{`
        @keyframes floatUpDj {
          0% { transform: translateY(0px) scale(0.8); opacity: 1; }
          100% { transform: translateY(-480px) scale(1.7); opacity: 0; }
        }
        @keyframes countdownSlam {
          0% { opacity: 0; transform: scale(2.4); filter: blur(12px); }
          25% { opacity: 1; transform: scale(0.95); filter: blur(0px); }
          100% { opacity: 0.9; transform: scale(1.05); }
        }
        @keyframes shockwave {
          0% { opacity: 0.9; transform: scale(0.4); }
          100% { opacity: 0; transform: scale(2.6); }
        }
        @keyframes confessionReveal {
          0% { opacity: 0; transform: scale(1.15); filter: blur(10px); }
          100% { opacity: 1; transform: scale(1); filter: blur(0px); }
        }
        @keyframes eqBar {
          0%, 100% { height: 22%; }
          50% { height: 100%; }
        }
      `}</style>
    </main>
  );
}