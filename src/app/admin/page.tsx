"use client";

import { useEffect, useState } from 'react';
import {
  getPendingMessages,
  getActiveMessage,
  approveMessage,
  rejectMessage,
  clearActiveMessage,
  updateMessage,
  deleteAllMessages,
  verifyAdminPassword,
  getMixVoteStats,
  resetMixVotes,
  addAdminMixVotes,
  getActiveChorus,
  setActiveChorus,
  clearActiveChorus,
} from './actions';
import {
  ShieldAlert,
  Music,
  Trash2,
  Send,
  RefreshCw,
  Camera,
  X,
  Image as ImageIcon,
  Edit3,
  Check,
  EyeOff,
  ChevronDown,
  ChevronUp,
  Lock,
  KeyRound,
  ArrowRight,
  LogOut,
  Film,
  Square,
  RotateCcw,
  Plus,
  Mic2,
} from 'lucide-react';

const GENRE_LABELS: Record<string, { label: string; badge: string }> = {
  MIX_POP: { label: '🎤 TÜRKÇE POP', badge: 'bg-red-500/20 text-red-300 border-red-500/40' },
  MIX_RAP: { label: '🎧 TÜRKÇE RAP', badge: 'bg-blue-500/20 text-blue-300 border-blue-500/40' },
  MIX_ROCK: { label: '🔥 TÜRKÇE ROCK', badge: 'bg-orange-500/20 text-orange-300 border-orange-500/40' },
};

const CHORUS_PRESETS = [
  {
    title: 'DUMAN - SENDEN DAHA GÜZEL',
    lyrics: 'Kimseyi tanımadım ben senden daha güzel\nKimseleri bilmedim ben senden daha özel',
  },
  {
    title: 'TARKAN - ŞIMARIK',
    lyrics: 'Oynama şıkıdım şıkıdım\nAh yanar döner aacayipsin\nNe olur gel bana bir adım',
  },
  {
    title: 'SEZEN AKSU - KAÇIN KURASI',
    lyrics: 'Ben ne yangınlar gördüm öylece bırak beni\nSen ateşten korkarsın kaçın kurasıyım ben',
  },
  {
    title: 'CEZA - YERLİ PLAKA',
    lyrics: 'Yerli plaka bu bizimki\nHerkes rütbesini bilecek\nSözlerim kurşun gibi delecek',
  },
  {
    title: 'KENAN DOĞULU - ÇAKKIDI',
    lyrics: 'Çakkıdı çakkıdı oyna\nDöndür başımı bir anda\nAşk bu belli olmaz hiç',
  },
  {
    title: 'MANGA - BİR KADIN ÇİZECEKSİN',
    lyrics: 'Bir kadın çizeceksin onun gibi bırakıp gitmeyecek\nSaklayıp gömeceksin kimseler sevmeyecek',
  },
];

export default function AdminMixNightPage() {
  // Admin Şifre Kontrol State
  const [authChecked, setAuthChecked] = useState(false);
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  // Panel State
  const [pendingList, setPendingList] = useState<any[]>([]);
  const [activeMessage, setActiveMessage] = useState<any>(null);
  const [voteStats, setVoteStats] = useState({ roundId: '1', pop: 0, rap: 0, rock: 0, total: 0 });
  const [loading, setLoading] = useState(false);
  const [voteAdding, setVoteAdding] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  // Canlı Nakarat / Karaoke State
  const [activeChorus, setActiveChorusState] = useState<any>(null);
  const [chorusTitle, setChorusTitle] = useState('');
  const [chorusLyrics, setChorusLyrics] = useState('');
  const [chorusLoading, setChorusLoading] = useState(false);

  // Intro Video State
  const [isVideoActive, setIsVideoActive] = useState(false);

  // Düzenleme State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState<string>('');
  const [editLocation, setEditLocation] = useState<string>('MIX_POP');

  // Fotoğraf Modu State
  const [showPhotoTools, setShowPhotoTools] = useState(false);
  const [isPhotoActive, setIsPhotoActive] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);

  useEffect(() => {
    queueMicrotask(() => {
      if (localStorage.getItem('mix_admin_unlocked') === '1') {
        setIsUnlocked(true);
      }
      setAuthChecked(true);
    });
  }, []);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authLoading || !passwordInput.trim()) return;

    setAuthLoading(true);
    setAuthError(null);

    try {
      const ok = await verifyAdminPassword(passwordInput);
      if (ok) {
        localStorage.setItem('mix_admin_unlocked', '1');
        setIsUnlocked(true);
        setPasswordInput('');
      } else {
        setAuthError('Yetkisiz giriş! Admin şifresi hatalı.');
      }
    } catch {
      setAuthError('Bağlantı hatası, tekrar dene.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLock = () => {
    localStorage.removeItem('mix_admin_unlocked');
    setIsUnlocked(false);
    setPasswordInput('');
  };

  const notify = (text: string) => {
    setMsg(text);
    setTimeout(() => setMsg(null), 2500);
  };

  const fetchAll = async () => {
    try {
      const [pending, active, stats, chorus, photoRes, videoRes] = await Promise.all([
        getPendingMessages(),
        getActiveMessage(),
        getMixVoteStats(),
        getActiveChorus(),
        fetch(`/api/photo?t=${Date.now()}`),
        fetch(`/api/video?t=${Date.now()}`),
      ]);

      setPendingList(pending || []);
      setActiveMessage(active || null);
      setVoteStats(stats);
      setActiveChorusState(chorus || null);

      const photoData = await photoRes.json();
      if (photoData) setIsPhotoActive(photoData.active);

      const videoData = await videoRes.json();
      if (videoData) setIsVideoActive(videoData.active);
    } catch (e) {
      console.error('Admin veri çekme hatası:', e);
    }
  };

  useEffect(() => {
    if (!isUnlocked) return;
    fetchAll();
    const interval = setInterval(fetchAll, 2000);
    return () => clearInterval(interval);
  }, [isUnlocked]);

  // Canlı Nakarat Yayınla
  const handlePublishChorus = async (titleToUse?: string, lyricsToUse?: string) => {
    if (chorusLoading) return;
    const finalTitle = (titleToUse ?? chorusTitle).trim();
    const finalLyrics = (lyricsToUse ?? chorusLyrics).trim();

    if (!finalLyrics) {
      notify('❌ Nakarat sözü yaz veya hazır listeden seç.');
      return;
    }

    setChorusLoading(true);
    try {
      const res = await setActiveChorus(finalTitle || 'CANLI NAKARAT', finalLyrics);
      if (res?.success) {
        setActiveChorusState(res.chorus);
        if (!titleToUse) {
          setChorusTitle('');
          setChorusLyrics('');
        }
        notify('🎤 Canlı Nakarat DJ Ekranında Yayında!');
      } else if (res?.error) {
        notify(`❌ ${res.error}`);
      }
    } catch {
      notify('❌ Nakarat yayına alınamadı.');
    } finally {
      setChorusLoading(false);
    }
  };

  // Canlı Nakaratı Kapat
  const handleCloseChorus = async () => {
    if (chorusLoading) return;
    setChorusLoading(true);
    try {
      await clearActiveChorus();
      setActiveChorusState(null);
      notify('🔙 Nakarat Kapatıldı, Sahneye Dönüldü.');
    } catch {
      notify('❌ Nakarat kapatılamadı.');
    } finally {
      setChorusLoading(false);
    }
  };

  // Manuel Oy Ekleme (+1 / +5 / +10)
  const handleAddVotes = async (genre: 'MIX_POP' | 'MIX_RAP' | 'MIX_ROCK', amount: number) => {
    if (voteAdding) return;
    setVoteAdding(`${genre}_${amount}`);
    try {
      const res = await addAdminMixVotes(genre, amount);
      if (res?.stats) {
        setVoteStats(res.stats);
        const label = genre === 'MIX_POP' ? 'Türkçe Pop' : genre === 'MIX_RAP' ? 'Türkçe Rap' : 'Türkçe Rock';
        notify(`✅ ${label} için +${amount} oy eklendi!`);
      } else if (res?.error) {
        notify(`❌ ${res.error}`);
      }
    } catch {
      notify('❌ Oy eklenemedi, bağlantıyı kontrol et.');
    } finally {
      setVoteAdding(null);
    }
  };

  // Yeni Oylama Turu Başlat (Oyları Sıfırla)
  const handleResetVotes = async () => {
    if (!confirm('Mevcut Pop / Rap / Rock oyları sıfırlanıp yeni tur başlatılacak. Emin misin?')) {
      return;
    }
    if (loading) return;
    setLoading(true);
    try {
      const fresh = await resetMixVotes();
      setVoteStats(fresh);
      notify('🔄 Yeni Oylama Turu Başladı! Tüm masalar tekrar oy verebilir.');
    } catch {
      notify('❌ Oylar sıfırlanamadı.');
    } finally {
      setLoading(false);
    }
  };

  // Intro Video Başlat / Durdur
  const handlePlayIntroVideo = async (loop: boolean) => {
    if (loading) return;
    setLoading(true);
    try {
      await fetch('/api/video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'play', loop }),
      });
      setIsVideoActive(true);
      notify(loop ? '🔁 Video Sürekli Döngüde (Loop) Yayında!' : '🎬 Intro Videosu 1 Kez Oynatılıyor!');
    } catch {
      notify('❌ Video başlatılamadı.');
    } finally {
      setLoading(false);
    }
  };

  const handleStopIntroVideo = async () => {
    if (loading) return;
    setLoading(true);
    try {
      await fetch('/api/video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'stop' }),
      });
      setIsVideoActive(false);
      notify('⏹️ Video Durduruldu, Sahneye Dönüldü.');
    } catch {
      notify('❌ Video durdurulamadı.');
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (id: string) => {
    if (loading) return;
    setLoading(true);
    try {
      await approveMessage(id);
      await fetchAll();
      notify('🎶 İstek Şarkı DJ Ekranına Verildi!');
    } catch {
      notify('❌ Onaylama hatası!');
    } finally {
      setLoading(false);
    }
  };

  const handleReject = async (id: string) => {
    if (loading) return;
    setLoading(true);
    try {
      await rejectMessage(id);
      await fetchAll();
      notify('🗑️ İstek silindi.');
    } catch {
      notify('❌ Silme hatası!');
    } finally {
      setLoading(false);
    }
  };

  const handleClearScreen = async () => {
    if (loading) return;
    setLoading(true);
    try {
      await clearActiveMessage();
      await fetchAll();
      notify('🧹 DJ ekranındaki yazı kaldırıldı.');
    } catch {
      notify('❌ Ekran temizlenemedi.');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteAll = async () => {
    if (!confirm('DİKKAT! Kuyruktaki ve yayındaki TÜM istek şarkılar kalıcı silinecek. Emin misin?')) {
      return;
    }
    if (loading) return;
    setLoading(true);
    try {
      await deleteAllMessages();
      setEditingId(null);
      await fetchAll();
      notify('💥 Tüm istek şarkılar silindi!');
    } catch {
      notify('❌ Toplu silme sırasında hata oluştu.');
    } finally {
      setLoading(false);
    }
  };

  const startEditing = (item: any) => {
    setEditingId(item.id);
    setEditContent(item.content);
    setEditLocation(item.location || 'MIX_POP');
  };

  const saveEdit = async (id: string) => {
    if (!editContent.trim()) return;
    setLoading(true);
    try {
      await updateMessage(id, editContent.trim(), editLocation);
      setEditingId(null);
      await fetchAll();
      notify('✏️ İstek düzenlendi.');
    } catch {
      notify('❌ Düzenleme kaydedilemedi.');
    } finally {
      setLoading(false);
    }
  };

  // Fotoğraf İşlemleri
  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => setSelectedImage(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const handleShowPhotoOnScreen = async () => {
    if (!selectedImage) return;
    setLoading(true);
    try {
      await fetch('/api/photo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'upload', photoUrl: selectedImage }),
      });
      setIsPhotoActive(true);
      notify('📸 Fotoğraf DJ Ekranında Yayında!');
    } catch {
      notify('❌ Yükleme hatası!');
    } finally {
      setLoading(false);
    }
  };

  const handleClosePhoto = async () => {
    setLoading(true);
    try {
      await fetch('/api/photo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'close' }),
      });
      setIsPhotoActive(false);
      setSelectedImage(null);
      notify('🔙 Sahne Ekranına Geri Dönüldü!');
    } catch {
      notify('❌ Hata oluştu.');
    } finally {
      setLoading(false);
    }
  };

  if (!authChecked) {
    return <main className="min-h-screen bg-[#040308]" />;
  }

  // ADMİN ŞİFRE GİRİŞ EKRANI
  if (!isUnlocked) {
    return (
      <main className="min-h-screen bg-[#040308] text-white flex flex-col items-center justify-center p-5 relative overflow-hidden select-none">
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 25% 20%, rgba(239, 68, 68, 0.25) 0%, transparent 50%), radial-gradient(circle at 75% 20%, rgba(59, 130, 246, 0.25) 0%, rgba(4, 3, 8, 1) 70%)',
          }}
        />

        <div className="w-full max-w-[400px] bg-[#0a0812]/95 backdrop-blur-2xl border border-white/15 rounded-[2.5rem] p-7 md:p-8 shadow-2xl relative z-10 text-center">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-red-500/15 border border-red-500/30 flex items-center justify-center text-red-400">
            <ShieldAlert size={32} />
          </div>

          <div className="inline-flex items-center gap-1.5 text-[10px] font-black tracking-[0.25em] text-amber-400 uppercase mb-1.5">
            <Lock size={11} /> CHERRY MOOD × OFFDAY
          </div>

          <h1 className="text-xl md:text-2xl font-black tracking-wider text-white uppercase mb-2">
            TÜRKÇE MIX NIGHT PANEL
          </h1>
          <p className="text-xs text-gray-400 mb-6">
            DJ Turgay Özdemir sahne kontrolü için şifreyi gir.
          </p>

          <form onSubmit={handleUnlock} className="space-y-4">
            <div className="relative">
              <KeyRound
                size={18}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none"
              />
              <input
                type="password"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="Admin şifresi..."
                autoComplete="off"
                className="w-full rounded-2xl bg-black/70 border border-white/15 focus:border-red-500 pl-11 pr-4 py-4 text-sm font-bold text-white placeholder-gray-600 outline-none transition-all text-center tracking-widest"
              />
            </div>

            {authError && (
              <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/40 text-red-300 text-xs font-bold">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={authLoading || !passwordInput.trim()}
              className="w-full py-4 rounded-2xl bg-gradient-to-r from-red-600 via-orange-500 to-blue-600 disabled:opacity-35 text-white font-black text-xs tracking-[0.2em] uppercase flex items-center justify-center gap-2 shadow-lg transition-all active:scale-95 cursor-pointer"
            >
              <span>{authLoading ? 'DOĞRULANIYOR...' : 'PANELİ AÇ'}</span>
              <ArrowRight size={16} />
            </button>
          </form>
        </div>
      </main>
    );
  }

  const getPct = (val: number) => (voteStats.total === 0 ? 0 : Math.round((val / voteStats.total) * 100));

  const voteControls = [
    {
      id: 'MIX_POP' as const,
      title: '🎤 TÜRKÇE POP',
      count: voteStats.pop,
      pct: getPct(voteStats.pop),
      boxBg: 'bg-red-500/12 border-red-500/35',
      titleColor: 'text-red-300',
      btnBg: 'bg-red-600/80 hover:bg-red-500 border-red-400/40',
    },
    {
      id: 'MIX_RAP' as const,
      title: '🎧 TÜRKÇE RAP',
      count: voteStats.rap,
      pct: getPct(voteStats.rap),
      boxBg: 'bg-blue-500/12 border-blue-500/35',
      titleColor: 'text-blue-300',
      btnBg: 'bg-blue-600/80 hover:bg-blue-500 border-blue-400/40',
    },
    {
      id: 'MIX_ROCK' as const,
      title: '🔥 TÜRKÇE ROCK',
      count: voteStats.rock,
      pct: getPct(voteStats.rock),
      boxBg: 'bg-orange-500/12 border-orange-500/35',
      titleColor: 'text-orange-300',
      btnBg: 'bg-orange-600/80 hover:bg-orange-500 border-orange-400/40',
    },
  ];

  // ADMİN MODERASYON & DJ KONTROL PANELİ
  return (
    <main className="min-h-screen bg-[#040308] text-white p-4 md:p-8 flex flex-col items-center relative overflow-x-hidden select-none">
      <div className="w-full max-w-[650px] bg-[#0a0812]/95 backdrop-blur-2xl border border-white/15 rounded-[2.5rem] p-5 md:p-8 shadow-2xl relative z-10">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-5 mb-6">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-red-500/15 border border-red-500/30 rounded-2xl text-red-400">
              <Music size={24} />
            </div>
            <div>
              <h1 className="text-lg md:text-2xl font-black tracking-wider text-white">
                TÜRKÇE MIX NIGHT
              </h1>
              <p className="text-xs text-gray-400 font-medium">
                DJ Turgay Özdemir • Bekleyen İstek:{' '}
                <span className="text-amber-400 font-black">{pendingList.length}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={fetchAll}
              title="Yenile"
              className="p-2.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-gray-300 cursor-pointer"
            >
              <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
            </button>
            <button
              onClick={handleLock}
              title="Paneli Kilitle"
              className="p-2.5 bg-white/5 hover:bg-red-500/20 border border-white/10 rounded-xl text-gray-400 hover:text-red-300 cursor-pointer"
            >
              <LogOut size={18} />
            </button>
          </div>
        </div>

        {msg && (
          <div className="mb-5 p-3 rounded-xl bg-amber-500/20 border border-amber-500/40 text-center text-xs font-black text-amber-200 animate-pulse">
            {msg}
          </div>
        )}

        {/* 🎤 CANLI NAKARAT / KARAOKE KONTROLÜ (Sadece DJ Ekranı) */}
        <div className="mb-6 p-5 rounded-3xl bg-gradient-to-br from-amber-500/10 via-white/[0.02] to-red-500/10 border border-amber-400/30">
          <div className="flex items-center justify-between mb-3.5">
            <div className="flex items-center gap-2">
              <Mic2 size={16} className="text-amber-400" />
              <span className="text-[11px] font-black tracking-[0.2em] text-amber-300 uppercase">
                CANLI NAKARAT (DJ EKRANI)
              </span>
            </div>

            {activeChorus && (
              <button
                onClick={handleCloseChorus}
                disabled={chorusLoading}
                className="px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-[10px] font-black tracking-wider uppercase flex items-center gap-1 shadow-lg animate-pulse cursor-pointer"
              >
                <X size={13} /> NAKARATI KAPAT
              </button>
            )}
          </div>

          {activeChorus && (
            <div className="mb-4 p-3.5 rounded-2xl bg-amber-500/15 border border-amber-400/40">
              <span className="text-[10px] font-black tracking-widest text-amber-300 uppercase block mb-1">
                🔴 ŞU AN YAYINDA: {activeChorus.location}
              </span>
              <p className="text-sm font-black text-white whitespace-pre-line leading-snug">
                {activeChorus.content}
              </p>
            </div>
          )}

          {/* Tek Tıkla Hazır Efsane Nakaratlar */}
          <div className="mb-3.5">
            <span className="text-[10px] font-bold text-white/45 uppercase tracking-wider block mb-2">
              Tek Tıkla Yayına Ver:
            </span>
            <div className="flex flex-wrap gap-1.5">
              {CHORUS_PRESETS.map((preset) => (
                <button
                  key={preset.title}
                  type="button"
                  disabled={chorusLoading}
                  onClick={() => handlePublishChorus(preset.title, preset.lyrics)}
                  className="px-2.5 py-1.5 rounded-xl bg-white/[0.06] hover:bg-amber-500/25 border border-white/10 hover:border-amber-400/50 text-[10px] font-black text-white/90 transition-all active:scale-95 cursor-pointer"
                >
                  🎤 {preset.title}
                </button>
              ))}
            </div>
          </div>

          {/* Özel Nakarat Yazma Formu */}
          <div className="space-y-2 pt-2 border-t border-white/10">
            <input
              type="text"
              value={chorusTitle}
              onChange={(e) => setChorusTitle(e.target.value)}
              placeholder="Şarkı / Sanatçı adı (Örn: MOR VE ÖTESİ - CAMBAZ)"
              className="w-full rounded-xl bg-black/60 border border-white/15 focus:border-amber-400 px-3.5 py-2.5 text-xs font-bold text-white placeholder-white/30 outline-none"
            />
            <textarea
              rows={2}
              value={chorusLyrics}
              onChange={(e) => setChorusLyrics(e.target.value)}
              placeholder="Dev ekrana basılacak nakarat sözleri (Alt satıra geçebilirsin)..."
              className="w-full rounded-xl bg-black/60 border border-white/15 focus:border-amber-400 px-3.5 py-2.5 text-xs font-bold text-white placeholder-white/30 outline-none resize-none"
            />
            <button
              type="button"
              onClick={() => handlePublishChorus()}
              disabled={chorusLoading || !chorusLyrics.trim()}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 disabled:opacity-35 text-black font-black text-xs tracking-[0.2em] uppercase flex items-center justify-center gap-1.5 shadow-lg active:scale-95 transition-all cursor-pointer"
            >
              <Mic2 size={14} /> {chorusLoading ? 'YAYINLANIYOR...' : 'NAKARATI DJ EKRANINA VER'}
            </button>
          </div>
        </div>

        {/* 📊 CANLI OYLAMA DURUMU & MANUEL OY EKLEME */}
        <div className="mb-6 p-5 rounded-3xl bg-white/[0.03] border border-white/15">
          <div className="flex items-center justify-between mb-4">
            <div>
              <span className="text-[11px] font-black tracking-[0.2em] text-amber-400 uppercase block">
                CANLI OYLAMA & OY EKLEME
              </span>
              <span className="text-[11px] text-white/45 font-bold">
                Toplam {voteStats.total} oy • Butonlara basarak anında oy basabilirsin
              </span>
            </div>
            <button
              onClick={handleResetVotes}
              disabled={loading}
              className="px-3 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-300 text-[10px] font-black tracking-wider uppercase flex items-center gap-1.5 transition-all cursor-pointer shrink-0"
            >
              <RotateCcw size={12} /> YENİ TUR
            </button>
          </div>

          <div className="space-y-2.5">
            {voteControls.map((item) => (
              <div
                key={item.id}
                className={`p-3.5 rounded-2xl border ${item.boxBg} flex items-center justify-between gap-3`}
              >
                <div className="min-w-0">
                  <span className={`text-xs font-black block ${item.titleColor}`}>
                    {item.title}
                  </span>
                  <div className="flex items-baseline gap-2 mt-0.5">
                    <span className="text-2xl font-black text-white tabular-nums">
                      %{item.pct}
                    </span>
                    <span className="text-xs font-bold text-white/50 tabular-nums">
                      ({item.count} oy)
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {[1, 5, 10].map((amt) => {
                    const isBusy = voteAdding === `${item.id}_${amt}`;
                    return (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => handleAddVotes(item.id, amt)}
                        disabled={Boolean(voteAdding)}
                        className={`px-3 py-2.5 rounded-xl border text-white font-black text-xs flex items-center gap-0.5 shadow-md active:scale-90 transition-all cursor-pointer disabled:opacity-50 ${item.btnBg}`}
                      >
                        <Plus size={12} strokeWidth={3} />
                        <span>{isBusy ? '...' : amt}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 🎬 INTRO / LOOP VİDEO TAM EKRAN KONTROLÜ */}
        <div className="mb-6">
          {isVideoActive ? (
            <button
              onClick={handleStopIntroVideo}
              disabled={loading}
              className="w-full py-4 px-5 rounded-2xl bg-red-600 hover:bg-red-500 text-white font-black text-xs tracking-[0.2em] uppercase flex items-center justify-center gap-2.5 shadow-[0_0_30px_rgba(220,38,38,0.5)] animate-pulse cursor-pointer"
            >
              <Square size={16} fill="currentColor" /> VİDEO YAYINDA — DURDUR VE SAHNEYE DÖN
            </button>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              <button
                onClick={() => handlePlayIntroVideo(false)}
                disabled={loading}
                className="py-4 px-3 rounded-2xl bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-500 hover:to-red-500 text-white font-black text-[11px] tracking-[0.15em] uppercase flex items-center justify-center gap-2 shadow-lg transition-all active:scale-95 cursor-pointer"
              >
                <Film size={16} /> INTRO (1 KEZ)
              </button>
              <button
                onClick={() => handlePlayIntroVideo(true)}
                disabled={loading}
                className="py-4 px-3 rounded-2xl bg-gradient-to-r from-blue-700 to-indigo-600 hover:from-blue-600 hover:to-indigo-500 text-white font-black text-[11px] tracking-[0.15em] uppercase flex items-center justify-center gap-2 shadow-lg transition-all active:scale-95 cursor-pointer"
              >
                <RefreshCw size={16} /> SÜREKLİ LOOP
              </button>
            </div>
          )}
        </div>

        {/* ŞU AN DEV EKRANDA YAYINDA OLAN İSTEK */}
        <div className="mb-7 p-5 rounded-3xl bg-gradient-to-br from-red-950/40 via-black to-blue-950/40 border border-white/20">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[10px] font-black tracking-[0.2em] text-amber-400 uppercase flex items-center gap-1.5">
              <Music size={14} className="animate-pulse" /> ŞU AN DJ EKRANINDA YAYINDA
            </span>
            {activeMessage && (
              <button
                onClick={handleClearScreen}
                disabled={loading}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-red-600 text-white text-[10px] font-black tracking-wider uppercase flex items-center gap-1 transition-all cursor-pointer"
              >
                <EyeOff size={12} /> EKRANDAN KALDIR
              </button>
            )}
          </div>

          {activeMessage ? (
            <div>
              <span
                className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-black border mb-2 ${
                  GENRE_LABELS[activeMessage.location]?.badge || 'bg-red-500/20 text-red-300 border-red-500/40'
                }`}
              >
                {GENRE_LABELS[activeMessage.location]?.label || '🎶 İSTEK'}
              </span>
              <p className="text-base md:text-lg font-bold text-white leading-snug break-words">
                “{activeMessage.content}”
              </p>
            </div>
          ) : (
            <p className="text-xs text-gray-500 italic py-2">
              Şu an ekranda öne çıkarılan bir istek şarkı yok. Aşağıdan onaylayıp ekrana gönderebilirsin.
            </p>
          )}
        </div>

        {/* ONAY BEKLEYEN İSTEK ŞARKILAR LİSTESİ */}
        <div className="mb-8">
          <h2 className="text-xs font-black tracking-[0.2em] text-gray-400 uppercase mb-3">
            Bekleyen İstek Şarkılar & Mesajlar ({pendingList.length})
          </h2>

          {pendingList.length === 0 ? (
            <div className="p-8 rounded-3xl border border-dashed border-white/15 text-center text-gray-500 text-xs">
              Henüz yeni istek şarkı gelmedi. Masalardan istekler düştükçe burada sıralanacak...
            </div>
          ) : (
            <div className="space-y-3.5 max-h-[55vh] overflow-y-auto pr-1">
              {pendingList.map((item) => {
                const genreInfo = GENRE_LABELS[item.location] || GENRE_LABELS.MIX_POP;
                const isEditing = editingId === item.id;

                return (
                  <div
                    key={item.id}
                    className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 hover:border-white/25 transition-all"
                  >
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border ${genreInfo.badge}`}>
                        {genreInfo.label}
                      </span>
                      <span className="text-[10px] text-gray-500 font-mono">
                        {new Date(item.createdAt).toLocaleTimeString('tr-TR', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>

                    {isEditing ? (
                      <div className="space-y-2.5 mb-3">
                        <select
                          value={editLocation}
                          onChange={(e) => setEditLocation(e.target.value)}
                          className="w-full p-2 rounded-xl bg-black border border-white/20 text-xs text-white outline-none"
                        >
                          <option value="MIX_POP">🎤 Türkçe Pop</option>
                          <option value="MIX_RAP">🎧 Türkçe Rap</option>
                          <option value="MIX_ROCK">🔥 Türkçe Rock</option>
                        </select>
                        <textarea
                          rows={3}
                          value={editContent}
                          onChange={(e) => setEditContent(e.target.value)}
                          className="w-full p-3 rounded-xl bg-black border border-amber-500/40 text-sm text-white outline-none resize-none"
                        />
                        <div className="flex gap-2">
                          <button
                            onClick={() => saveEdit(item.id)}
                            className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Check size={14} /> KAYDET
                          </button>
                          <button
                            onClick={() => setEditingId(null)}
                            className="px-4 py-2 rounded-xl bg-white/10 text-gray-300 text-xs font-bold cursor-pointer"
                          >
                            İPTAL
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm md:text-base font-medium text-gray-100 leading-relaxed mb-4 break-words">
                        {item.content}
                      </p>
                    )}

                    {!isEditing && (
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleApprove(item.id)}
                          disabled={loading}
                          className="flex-1 py-2.5 px-3 rounded-xl bg-gradient-to-r from-red-600 via-orange-500 to-blue-600 text-white font-black text-xs tracking-wider uppercase flex items-center justify-center gap-1.5 shadow-lg active:scale-95 transition-all cursor-pointer"
                        >
                          <Send size={14} /> DJ EKRANINA VER
                        </button>

                        <button
                          onClick={() => startEditing(item)}
                          disabled={loading}
                          title="Düzenle"
                          className="p-2.5 rounded-xl bg-white/5 hover:bg-amber-500/20 border border-white/10 text-amber-300 transition-all cursor-pointer"
                        >
                          <Edit3 size={16} />
                        </button>

                        <button
                          onClick={() => handleReject(item.id)}
                          disabled={loading}
                          title="Sil"
                          className="p-2.5 rounded-xl bg-white/5 hover:bg-red-500/20 border border-white/10 text-red-400 transition-all cursor-pointer"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* COLLAPSIBLE CANLI FOTOĞRAF KONTROLÜ */}
        <div className="border-t border-white/10 pt-4 mb-5">
          <button
            onClick={() => setShowPhotoTools(!showPhotoTools)}
            className="w-full flex items-center justify-between p-3 rounded-2xl bg-white/5 hover:bg-white/10 text-xs font-black tracking-wider text-gray-300 uppercase cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Camera size={16} className="text-amber-400" /> Canlı Fotoğraf Modu (Opsiyonel)
            </span>
            {showPhotoTools ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>

          {showPhotoTools && (
            <div className="mt-3 p-4 bg-black/50 border border-white/10 rounded-2xl space-y-3">
              {isPhotoActive ? (
                <button
                  onClick={handleClosePhoto}
                  disabled={loading}
                  className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-500 text-white font-black text-xs tracking-wider flex items-center justify-center gap-2 cursor-pointer"
                >
                  <X size={16} /> FOTOĞRAFI KAPAT ➔ SAHNEYE DÖN
                </button>
              ) : (
                <>
                  <label className="flex items-center justify-center gap-2 p-3 border border-dashed border-white/20 rounded-xl cursor-pointer hover:border-amber-400/50 text-gray-300">
                    <ImageIcon size={18} className="text-amber-400" />
                    <span className="text-xs font-bold">
                      {selectedImage ? 'Başka Fotoğraf Seç' : 'Galeriden Fotoğraf Seç'}
                    </span>
                    <input type="file" accept="image/*" onChange={handleImageSelect} className="hidden" />
                  </label>
                  {selectedImage && (
                    <button
                      onClick={handleShowPhotoOnScreen}
                      disabled={loading}
                      className="w-full py-3 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-black text-xs tracking-wider flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Camera size={16} /> FOTOĞRAFI EKRANA VER
                    </button>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {/* TÜM İSTEKLERİ KALICI SİL BUTONU */}
        <button
          onClick={handleDeleteAll}
          disabled={loading}
          className="w-full py-3.5 rounded-2xl bg-red-600/15 hover:bg-red-600 border border-red-500/40 text-red-400 hover:text-white font-black text-xs tracking-[0.2em] uppercase flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer"
        >
          <Trash2 size={16} /> TÜM İSTEKLERİ SİL
        </button>
      </div>
    </main>
  );
}