'use server';

import prisma from '@/lib/prisma';
import { revalidatePath, unstable_noStore as noStore } from 'next/cache';

const MIX_LOCATIONS = ['MIX_POP', 'MIX_RAP', 'MIX_ROCK'];
const ROUND_LOCATION = 'MIX_VOTE_ROUND';

// Admin paneli giriş şifresi kontrolü
export async function verifyAdminPassword(password: string) {
  const normalized = (password || '').trim().toLocaleLowerCase('tr-TR');
  return normalized === 'dayılar';
}

// Aktif oylama turu ID'sini getir
async function getCurrentRoundId(): Promise<string> {
  noStore();
  const roundRecord = await prisma.post.findFirst({
    where: { location: ROUND_LOCATION },
    orderBy: { createdAt: 'desc' },
  });

  if (roundRecord && roundRecord.content) {
    return roundRecord.content;
  }

  const initialRound = '1';
  await prisma.post.create({
    data: {
      type: 'SYSTEM',
      location: ROUND_LOCATION,
      content: initialRound,
      status: 'COMPLETED',
    },
  });

  return initialRound;
}

// Canlı Pop / Rap / Rock oy durumunu getir
export async function getMixVoteStats() {
  noStore();
  const [roundId, votes] = await Promise.all([
    getCurrentRoundId(),
    prisma.post.findMany({
      where: {
        type: 'MIX_VOTE',
        status: 'ACTIVE_VOTE',
      },
      select: { location: true },
    }),
  ]);

  let pop = 0;
  let rap = 0;
  let rock = 0;

  for (const v of votes) {
    if (v.location === 'MIX_POP') pop++;
    else if (v.location === 'MIX_RAP') rap++;
    else if (v.location === 'MIX_ROCK') rock++;
  }

  return {
    roundId,
    pop,
    rap,
    rock,
    total: pop + rap + rock,
  };
}

// Katılımcıdan gelen türü oyla veya mevcut oyunu değiştir
export async function castMixVote(genre: string, voterId?: string) {
  if (!MIX_LOCATIONS.includes(genre)) {
    return { error: 'Geçersiz müzik türü!' };
  }

  const cleanVoterId = (voterId || '').trim();

  if (cleanVoterId) {
    const existingVote = await prisma.post.findFirst({
      where: {
        type: 'MIX_VOTE',
        status: 'ACTIVE_VOTE',
        content: cleanVoterId,
      },
    });

    if (existingVote) {
      if (existingVote.location !== genre) {
        await prisma.post.update({
          where: { id: existingVote.id },
          data: { location: genre },
        });
      }
    } else {
      await prisma.post.create({
        data: {
          type: 'MIX_VOTE',
          location: genre,
          content: cleanVoterId,
          status: 'ACTIVE_VOTE',
        },
      });
    }
  } else {
    await prisma.post.create({
      data: {
        type: 'MIX_VOTE',
        location: genre,
        content: 'VOTE',
        status: 'ACTIVE_VOTE',
      },
    });
  }

  revalidatePath('/dj');
  revalidatePath('/parti');
  revalidatePath('/admin');

  const stats = await getMixVoteStats();
  return { success: true, stats };
}

// Admin panelinden manuel toplu/tekli oy ekle
export async function addAdminMixVotes(genre: string, amount: number = 1) {
  try {
    if (!MIX_LOCATIONS.includes(genre)) {
      return { error: 'Geçersiz müzik türü!' };
    }

    const safeCount = Math.min(Math.max(1, Math.floor(amount)), 50);

    await Promise.all(
      Array.from({ length: safeCount }, (_, i) =>
        prisma.post.create({
          data: {
            type: 'MIX_VOTE',
            location: genre,
            content: `ADMIN_${Date.now()}_${i}`,
            status: 'ACTIVE_VOTE',
          },
        })
      )
    );

    revalidatePath('/dj');
    revalidatePath('/parti');
    revalidatePath('/admin');

    const stats = await getMixVoteStats();
    return { success: true, stats };
  } catch (error: any) {
    console.error('Admin oy ekleme hatası:', error);
    return { error: error?.message || 'Oy eklenirken hata oluştu.' };
  }
}

// Yeni oylama turu başlat (Mevcut oyları sıfırla)
export async function resetMixVotes() {
  await prisma.post.deleteMany({
    where: { type: 'MIX_VOTE' },
  });

  const newRoundId = String(Date.now());
  const existingRound = await prisma.post.findFirst({
    where: { location: ROUND_LOCATION },
  });

  if (existingRound) {
    await prisma.post.update({
      where: { id: existingRound.id },
      data: { content: newRoundId },
    });
  } else {
    await prisma.post.create({
      data: {
        type: 'SYSTEM',
        location: ROUND_LOCATION,
        content: newRoundId,
        status: 'COMPLETED',
      },
    });
  }

  revalidatePath('/dj');
  revalidatePath('/parti');
  revalidatePath('/admin');

  return await getMixVoteStats();
}

// 🎤 CANLI NAKARAT / KARAOKE İŞLEMLERİ (Sadece DJ Ekranı)
export async function getActiveChorus() {
  noStore();
  return await prisma.post.findFirst({
    where: {
      type: 'MIX_CHORUS',
      status: 'ACTIVE_CHORUS',
    },
    orderBy: { createdAt: 'desc' },
  });
}

export async function setActiveChorus(songTitle: string, lyrics: string) {
  const cleanLyrics = (lyrics || '').trim();
  if (!cleanLyrics) {
    return { error: 'Nakarat sözü boş olamaz!' };
  }

  const cleanTitle = (songTitle || 'CANLI NAKARAT').trim().toUpperCase();

  await prisma.post.updateMany({
    where: {
      type: 'MIX_CHORUS',
      status: 'ACTIVE_CHORUS',
    },
    data: { status: 'COMPLETED' },
  });

  const created = await prisma.post.create({
    data: {
      type: 'MIX_CHORUS',
      location: cleanTitle,
      content: cleanLyrics,
      status: 'ACTIVE_CHORUS',
    },
  });

  revalidatePath('/dj');
  revalidatePath('/admin');

  return { success: true, chorus: created };
}

export async function clearActiveChorus() {
  await prisma.post.updateMany({
    where: {
      type: 'MIX_CHORUS',
      status: 'ACTIVE_CHORUS',
    },
    data: { status: 'COMPLETED' },
  });

  revalidatePath('/dj');
  revalidatePath('/admin');

  return { success: true };
}

// Bekleyen istek şarkıları ve mesajları getir
export async function getPendingMessages() {
  noStore();
  return await prisma.post.findMany({
    where: {
      type: 'MIX_REQUEST',
      status: 'PENDING',
    },
    orderBy: { createdAt: 'asc' },
  });
}

// Şu an DJ ekranında yayında olan aktif istek şarkıyı getir
export async function getActiveMessage() {
  noStore();
  return await prisma.post.findFirst({
    where: {
      type: 'MIX_REQUEST',
      status: 'APPROVED',
    },
    orderBy: { createdAt: 'desc' },
  });
}

// İstek şarkıyı onayla ve DJ ekranına gönder
export async function approveMessage(id: string) {
  await prisma.post.updateMany({
    where: {
      type: 'MIX_REQUEST',
      status: 'APPROVED',
    },
    data: { status: 'COMPLETED' },
  });

  await prisma.post.update({
    where: { id },
    data: {
      status: 'APPROVED',
      createdAt: new Date(),
    },
  });

  revalidatePath('/dj');
  revalidatePath('/admin');
}

// İstek şarkıyı sil
export async function rejectMessage(id: string) {
  await prisma.post.delete({
    where: { id },
  });

  revalidatePath('/admin');
}

// DJ ekranındaki aktif istek şarkıyı kaldır
export async function clearActiveMessage() {
  await prisma.post.updateMany({
    where: {
      type: 'MIX_REQUEST',
      status: 'APPROVED',
    },
    data: { status: 'COMPLETED' },
  });

  revalidatePath('/dj');
  revalidatePath('/admin');
}

// Yayına almadan önce yazım hatası / tür düzenlemesi yap
export async function updateMessage(id: string, content: string, location: string = 'MIX_POP') {
  await prisma.post.update({
    where: { id },
    data: { content, location },
  });

  revalidatePath('/admin');
  revalidatePath('/dj');
}

// Katılımcı ekranından gönderilen istek şarkıyı kaydet
export async function sendPartyMessage(formData: FormData) {
  try {
    const type = formData.get('type') as string;
    const content = formData.get('content') as string;

    if (!content || !content.trim()) {
      return { error: 'İstek şarkı veya mesaj alanı boş olamaz!' };
    }

    if (content.trim().length > 220) {
      return { error: 'Mesajın en fazla 220 karakter olabilir!' };
    }

    const targetLocation = MIX_LOCATIONS.includes(type) ? type : 'MIX_POP';

    await prisma.post.create({
      data: {
        type: 'MIX_REQUEST',
        content: content.trim(),
        location: targetLocation,
        status: 'PENDING',
      },
    });

    return { success: true };
  } catch (error: any) {
    console.error('İstek gönderilemedi:', error);
    return { error: error.message || 'Veritabanı kayıt hatası oluştu.' };
  }
}

// Tüm istek şarkıları kalıcı olarak sil
export async function deleteAllMessages() {
  await prisma.post.deleteMany({
    where: {
      type: 'MIX_REQUEST',
    },
  });

  revalidatePath('/dj');
  revalidatePath('/admin');
}