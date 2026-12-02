"use client";

import { useEffect, useState, useRef } from 'react';
import Image from 'next/image';
import {
  sendPartyMessage,
  getMixVoteStats,
  castMixVote,
} from '../admin/actions';
import {
  Mic2,
  Headphones,
  Flame,
  Send,
  CheckCircle2,
  RotateCcw,
  Check,
} from 'lucide-react';

const GENRES = [
  {
    id: 'MIX_POP',
    key: 'pop' as const,
    title: 'TÜRKÇE POP',
    short: 'POP',
    icon: Mic2,
    hex: '#ef4444',
    activeCard: 'border-red-500/70 bg-red-500/15 shadow-[0_0_28px_rgba(239,68,68,0.25)]',
    barColor: 'from-red-600/35 to-rose-500/10',
    accentText: 'text-red-400',
    pillActive: 'bg-red-600 text-white shadow-[0_0_18px_rgba(239,68,68,0.45)]',
  },
  {
    id: 'MIX_RAP',
    key: 'rap' as const,
    title: 'TÜRKÇE RAP',
    short: 'RAP',
    icon: Headphones,
    hex: '#3b82f6',
    activeCard: 'border-blue-500/70 bg-blue-500/15 shadow-[0_0_28px_rgba(59,130,246,0.25)]',
    barColor: 'from-blue-600/35 to-cyan-500/10',
    accentText: 'text-blue-400',
    pillActive: 'bg-blue-600 text-white shadow-[0_0_18px_rgba(59,130,246,0.45)]',
  },
  {
    id: 'MIX_ROCK',
    key: 'rock' as const,
    title: 'TÜRKÇE ROCK',
    short: 'ROCK',
    icon: Flame,
    hex: '#f97316',
    activeCard: 'border-orange-500/70 bg-orange-500/15 shadow-[0_0_28px_rgba(249,115,22,0.25)]',
    barColor: 'from-orange-600/35 to-amber-500/10',
    accentText: 'text-orange-400',
    pillActive: 'bg-orange-600 text-white shadow-[0_0_18px_rgba(249,115,22,0.45)]',
  },
];

const REACTION_EMOJIS = ['🔥', '🎤', '💃', '🤘'];

export default function TurkceMixNightPartyPage() {
  // Oylama State
  const [stats, setStats] = useState({ roundId: '1', pop: 0, rap: 0, rock: 0, total: 0 });
  const [votedGenre, setVotedGenre] = useState<string | null>(null);
  const [voting, setVoting] = useState(false);
  const voterIdRef = useRef<string>('');

  // İstek Şarkı Form State
  const [selectedGenre, setSelectedGenre] = useState<string>('MIX_POP');
  const [content, setContent] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [submitted, setSubmitted] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Uçuşan Emojiler
  const [flyingEmojis, setFlyingEmojis] = useState<{ id: number; emoji: string; left: number }[]>([]);

  const getOrCreateVoterId = () => {
    if (voterIdRef.current) return voterIdRef.current;
    if (typeof window !== 'undefined') {
      let id = localStorage.getItem('mix_voter_id');
      if (!id) {
        id = `v_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
        localStorage.setItem('mix_voter_id', id);
      }
      voterIdRef.current = id;
      return id;
    }
    return '';
  };

  const syncVotes = async () => {
    try {
      const data = await getMixVoteStats();
      setStats(data);
      if (typeof window !== 'undefined') {
        const savedRound = localStorage.getItem('mix_voted_round');
        const savedChoice = localStorage.getItem('mix_voted_genre');
        if (savedRound === data.roundId && savedChoice) {
          setVotedGenre(savedChoice);
        } else {
          setVotedGenre(null);
        }
      }
    } catch (e) {
      console.error('Oy durumu alınamadı:', e);
    }
  };

  useEffect(() => {
    getOrCreateVoterId();
    syncVotes();
    const interval = setInterval(syncVotes, 2500);
    return () => clearInterval(interval);
  }, []);

  const handleVote = async (genreId: string) => {
    if (voting || votedGenre === genreId) return;
    setVoting(true);

    const previousGenre = votedGenre;
    setVotedGenre(genreId);

    try {
      const voterId = getOrCreateVoterId();
      const res = await castMixVote(genreId, voterId);
      if (res?.stats) {
        setStats(res.stats);
        if (typeof window !== 'undefined') {
          localStorage.setItem('mix_voted_round', res.stats.roundId);
          localStorage.setItem('mix_voted_genre', genreId);
        }
      }
    } catch (e) {
      setVotedGenre(previousGenre);
      console.error('Oy verme hatası:', e);
    } finally {
      setVoting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    if (!content.trim()) {
      setErrorMsg('Önce şarkı adını veya mesajını yaz.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    try {
      const formData = new FormData();
      formData.append('type', selectedGenre);
      formData.append('content', content.trim());

      const result = await sendPartyMessage(formData);

      if (result?.error) {
        setErrorMsg(result.error);
      } else {
        setSubmitted(true);
        setContent('');
      }
    } catch {
      setErrorMsg('Bağlantı hatası, tekrar dene.');
    } finally {
      setLoading(false);
    }
  };

  const sendEmojiReaction = async (emoji: string) => {
    const id = Date.now() + Math.random();
    const left = Math.random() * 76 + 12;
    setFlyingEmojis((prev) => [...prev, { id, emoji, left }]);
    setTimeout(() => {
      setFlyingEmojis((prev) => prev.filter((item) => item.id !== id));
    }, 1400);

    try {
      await fetch('/api/reaction', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emoji }),
      });
    } catch (e) {
      console.error('Reaction send error:', e);
    }
  };

  const getPercent = (count: number) => {
    if (stats.total === 0) return 0;
    return Math.round((count / stats.total) * 100);
  };

  return (
    <main className="min-h-screen bg-[#05040a] text-white flex flex-col items-center justify-center px-5 py-8 relative overflow-hidden select-none">
      {/* Yumuşak Sahne Işık Geçişleri */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 20% 0%, rgba(239, 68, 68, 0.2) 0%, transparent 48%), radial-gradient(circle at 80% 0%, rgba(59, 130, 246, 0.2) 0%, transparent 48%), radial-gradient(circle at 50% 95%, rgba(249, 115, 22, 0.14) 0%, #05040a 68%)',
        }}
      />

      {/* Uçuşan Tepki Emojileri */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-50">
        {flyingEmojis.map((item) => (
          <div
            key={item.id}
            className="absolute bottom-14 text-4xl"
            style={{
              left: `${item.left}%`,
              animation: 'floatUp 1.4s ease-out forwards',
            }}
          >
            {item.emoji}
          </div>
        ))}
      </div>

      {/* ANA KONTEYNER */}
      <div className="w-full max-w-[430px] mx-auto relative z-10 space-y-5">
        {/* LOGO & BAŞLIK */}
        <header className="flex flex-col items-center text-center pb-1">
          <div className="relative w-20 h-20 md:w-24 md:h-24 mb-3">
            <Image
              src="/5555.png"
              alt="Logo"
              fill
              priority
              className="object-contain drop-shadow-[0_0_24px_rgba(255,255,255,0.22)]"
            />
          </div>

          <h1 className="text-3xl font-black tracking-tight uppercase leading-none">
            TÜRKÇE{' '}
            <span className="bg-gradient-to-r from-red-500 via-orange-400 to-blue-500 bg-clip-text text-transparent">
              MIX NIGHT
            </span>
          </h1>

          <p className="text-[11px] font-bold tracking-[0.28em] text-white/45 uppercase mt-2">
            DJ TURGAY ÖZDEMİR
          </p>
        </header>

        {/* 1. CANLI TARZ OYLAMASI */}
        <section className="p-4 rounded-[28px] bg-white/[0.03] backdrop-blur-2xl border border-white/[0.08] shadow-[0_20px_50px_rgba(0,0,0,0.6)]">
          <div className="flex items-center justify-between px-1 mb-3">
            <span className="text-[10px] font-black tracking-[0.24em] text-white/50 uppercase">
              SIRADAKİ TARZI SEÇ
            </span>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          </div>

          <div className="space-y-2.5">
            {GENRES.map((genre) => {
              const Icon = genre.icon;
              const pct = getPercent(stats[genre.key]);
              const isMyVote = votedGenre === genre.id;

              return (
                <button
                  key={genre.id}
                  type="button"
                  disabled={voting || isMyVote}
                  onClick={() => handleVote(genre.id)}
                  className={`w-full relative overflow-hidden px-4 py-3.5 rounded-2xl border transition-all duration-300 ${
                    isMyVote
                      ? genre.activeCard
                      : 'border-white/[0.09] bg-white/[0.03] hover:border-white/25 hover:bg-white/[0.05] active:scale-[0.98] cursor-pointer'
                  }`}
                >
                  {/* Yüzde Doluluk Barı */}
                  <div
                    className={`absolute inset-y-0 left-0 bg-gradient-to-r ${genre.barColor} transition-all duration-700`}
                    style={{ width: `${pct}%` }}
                  />

                  <div className="relative z-10 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-9 h-9 rounded-xl flex items-center justify-center bg-black/45 border border-white/[0.08]"
                        style={{ color: genre.hex }}
                      >
                        <Icon size={18} />
                      </div>
                      <span className="font-extrabold text-sm tracking-wide text-white">
                        {genre.title}
                      </span>
                      {isMyVote && (
                        <span className="w-5 h-5 rounded-full bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300">
                          <Check size={11} strokeWidth={3} />
                        </span>
                      )}
                    </div>

                    <span className={`text-base font-black tabular-nums ${genre.accentText}`}>
                      %{pct}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 2. İSTEK ŞARKI */}
        <section className="p-4 rounded-[28px] bg-white/[0.03] backdrop-blur-2xl border border-white/[0.08] shadow-[0_20px_50px_rgba(0,0,0,0.6)]">
          {submitted ? (
            <div className="py-6 text-center space-y-3.5">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                <CheckCircle2 size={26} />
              </div>
              <p className="text-sm font-black tracking-wider text-white uppercase">
                İSTEĞİN İLETİLDİ
              </p>
              <button
                onClick={() => setSubmitted(false)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] border border-white/10 text-[11px] font-black tracking-[0.18em] uppercase transition-all active:scale-95 cursor-pointer"
              >
                <RotateCcw size={13} /> YENİ İSTEK
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <span className="text-[10px] font-black tracking-[0.24em] text-white/50 uppercase">
                  İSTEK ŞARKI
                </span>
                <span className="text-[10px] font-bold text-white/30 tabular-nums">
                  {content.length}/220
                </span>
              </div>

              {/* Tür Seçici Hap Menü */}
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-black/45 border border-white/[0.06]">
                {GENRES.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setSelectedGenre(g.id)}
                    className={`py-2 rounded-xl text-[11px] font-black tracking-wider uppercase transition-all cursor-pointer ${
                      selectedGenre === g.id
                        ? g.pillActive
                        : 'text-white/45 hover:text-white/80'
                    }`}
                  >
                    {g.short}
                  </button>
                ))}
              </div>

              <textarea
                rows={2}
                maxLength={220}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Şarkı adı veya DJ'e mesajın..."
                className="w-full rounded-2xl bg-black/45 border border-white/[0.08] focus:border-white/30 px-4 py-3 text-sm text-white placeholder-white/25 outline-none resize-none transition-all"
              />

              {errorMsg && (
                <p className="text-red-400 text-xs font-bold text-center">{errorMsg}</p>
              )}

              <button
                type="submit"
                disabled={loading || !content.trim()}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-red-600 via-orange-500 to-blue-600 disabled:opacity-30 text-white font-black text-xs tracking-[0.24em] uppercase flex items-center justify-center gap-2 shadow-[0_8px_28px_rgba(239,68,68,0.28)] transition-all active:scale-[0.98] cursor-pointer"
              >
                <Send size={14} />
                {loading ? 'GÖNDERİLİYOR' : 'GÖNDER'}
              </button>
            </form>
          )}
        </section>

        {/* 3. CANLI TEPKİ EMOJİLERİ */}
        <div className="grid grid-cols-4 gap-2.5 pt-1">
          {REACTION_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => sendEmojiReaction(emoji)}
              className="py-3 rounded-2xl bg-white/[0.03] backdrop-blur-xl border border-white/[0.08] hover:bg-white/[0.08] hover:border-white/20 active:scale-90 transition-all cursor-pointer flex items-center justify-center text-2xl"
            >
              {emoji}
            </button>
          ))}
        </div>
      </div>

      <style jsx global>{`
        @keyframes floatUp {
          0% { transform: translateY(0px) scale(0.85); opacity: 1; }
          100% { transform: translateY(-260px) scale(1.45); opacity: 0; }
        }
      `}</style>
    </main>
  );
}