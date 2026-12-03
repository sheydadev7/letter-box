
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

import {
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY
} from './Config.js';

const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY
);

const loginForm = document.getElementById('loginForm');
const status = document.getElementById('status');
const lettersBox = document.getElementById('letters');
const pendingTracksBox = document.getElementById('pendingTracks');
const approvedTracksBox = document.getElementById('approvedTracks');
const adminContent = document.getElementById('adminContent');
const logoutButton = document.getElementById('logout');

const ADMIN_ID = '6b4c18bd-ca60-4bff-bf4b-f7fb45c1e103';

function showError(message, error) {
  console.error(error);
  alert(message);
}

function setStatus(message) {
  status.textContent = message;
}

async function deleteLetter(id, button) {
  if (!confirm('از حذف این نامه مطمئنی؟')) return;

  button.disabled = true;

  const { error } = await supabase
    .from('letters')
    .delete()
    .eq('id', id);

  if (error) {
    showError('حذف نامه انجام نشد.', error);
    button.disabled = false;
    return;
  }

  await loadLetters();
}

async function loadLetters() {
  const { data, error } = await supabase
    .from('letters')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    showError('دریافت نامه‌ها ناموفق بود.', error);
    return;
  }

  lettersBox.replaceChildren();

  if (!data.length) {
    lettersBox.textContent = 'هنوز نامه‌ای نرسیده است.';
    return;
  }

  data.forEach(letter => {
    const card = document.createElement('article');
    card.className = 'track-card';

    const sender = document.createElement('strong');
    sender.textContent = letter.name || 'ناشناس';

    const message = document.createElement('p');
    message.textContent = letter.message || '';

    const date = document.createElement('small');
    date.textContent = letter.created_at
      ? new Date(letter.created_at).toLocaleString('fa-IR')
      : '';

    card.append(sender, message, date);

    if (letter.drawing_data) {
      const drawingTitle = document.createElement('p');
      drawingTitle.textContent = 'نقاشی پیوست‌شده ✧';

      const drawing = document.createElement('img');
      drawing.src = letter.drawing_data;
      drawing.alt = 'نقاشی فرستنده';
      drawing.style.cssText =
        'display:block;max-width:100%;max-height:350px;object-fit:contain;border:1px solid #eadbd4;border-radius:8px;margin-top:8px;background:#fffdf8;';

      card.append(drawingTitle, drawing);
    }

    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.textContent = 'حذف نامه';
    deleteButton.className = 'delete-track';
    deleteButton.style.marginTop = '14px';
    deleteButton.addEventListener('click', () =>
      deleteLetter(letter.id, deleteButton)
    );

    card.append(deleteButton);
    lettersBox.append(card);
  });
}

function getYouTubeEmbedUrl(url) {
  try {
    const parsed = new URL(url);
    let videoId = '';

    if (
      parsed.hostname === 'youtu.be' ||
      parsed.hostname === 'www.youtu.be'
    ) {
      videoId = parsed.pathname.split('/').filter(Boolean)[0] || '';
    } else if (
      parsed.hostname === 'youtube.com' ||
      parsed.hostname === 'www.youtube.com' ||
      parsed.hostname === 'm.youtube.com'
    ) {
      if (parsed.pathname === '/watch') {
        videoId = parsed.searchParams.get('v') || '';
      } else if (parsed.pathname.startsWith('/embed/')) {
        videoId = parsed.pathname.split('/')[2] || '';
      } else if (parsed.pathname.startsWith('/shorts/')) {
        videoId = parsed.pathname.split('/')[2] || '';
      }
    }

    if (!/^[a-zA-Z0-9_-]{11}$/.test(videoId)) return null;

    return `https://www.youtube-nocookie.com/embed/${videoId}`;
  } catch {
    return null;
  }
}

function createTrackPlayer(track) {
  if (track.source_type === 'youtube') {
    const embedUrl = getYouTubeEmbedUrl(track.youtube_url || '');

    if (!embedUrl) {
      const error = document.createElement('p');
      error.textContent = 'لینک یوتیوب معتبر نیست.';
      return error;
    }

    const frame = document.createElement('iframe');
    frame.src = embedUrl;
    frame.title = track.title || 'YouTube player';
    frame.width = '100%';
    frame.height = '200';
    frame.allow =
      'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
    frame.allowFullscreen = true;
    frame.loading = 'lazy';
    frame.style.border = '0';
    frame.style.borderRadius = '10px';

    return frame;
  }

  if (track.source_type === 'upload') {
    if (!track.public_storage_path) {
      const error = document.createElement('p');
      error.textContent = 'فایل منتشرشده پیدا نشد.';
      return error;
    }

    const { data } = supabase.storage
      .from('approved-music')
      .getPublicUrl(track.public_storage_path);

    const audio = document.createElement('audio');
    audio.controls = true;
    audio.preload = 'none';
    audio.src = data.publicUrl;
    audio.className = 'track-player';

    return audio;
  }

  return document.createElement('span');
}

async function deleteTrack(track, button) {
  if (!confirm('این آهنگ برای همیشه حذف شود؟')) return;

  button.disabled = true;
  button.textContent = 'در حال حذف...';

  if (track.source_type === 'upload' && track.public_storage_path) {
    const { error: storageError } = await supabase.storage
      .from('approved-music')
      .remove([track.public_storage_path]);

    if (storageError) {
      showError('حذف فایل آهنگ انجام نشد.', storageError);
      button.disabled = false;
      button.textContent = 'حذف آهنگ';
      return;
    }
  }

  if (track.source_type === 'upload' && track.storage_path) {
    const { error: privateError } = await supabase.storage
      .from('music-files')
      .remove([track.storage_path]);

    if (privateError) {
      showError('فایل اولیه حذف نشد.', privateError);
      button.disabled = false;
      button.textContent = 'حذف آهنگ';
      return;
    }
  }

  const { error } = await supabase
    .from('tracks')
    .delete()
    .eq('id', track.id);

  if (error) {
    showError('حذف آهنگ از فهرست انجام نشد.', error);
    button.disabled = false;
    button.textContent = 'حذف آهنگ';
    return;
  }

  await loadTracks();
}

async function approveTrack(track, button) {
  button.disabled = true;
  button.textContent = 'در حال تأیید...';

  let publicPath = null;

  if (track.source_type === 'upload') {
    if (!track.storage_path) {
      showError('مسیر فایل ارسالی پیدا نشد.');
      button.disabled = false;
      button.textContent = 'تأیید و انتشار';
      return;
    }

    const extension = track.storage_path.split('.').pop() || 'audio';
    publicPath = `${crypto.randomUUID()}.${extension}`;

    const { error: copyError } = await supabase.storage
      .from('music-files')
      .copy(
        track.storage_path,
        publicPath,
        { destinationBucket: 'approved-music' }
      );

    if (copyError) {
      showError('کپی فایل به بخش عمومی ناموفق بود.', copyError);
      button.disabled = false;
      button.textContent = 'تأیید و انتشار';
      return;
    }
  }

  const updateData = {
    status: 'approved'
  };

  if (publicPath) {
    updateData.public_storage_path = publicPath;
  }

  const { error: updateError } = await supabase
    .from('tracks')
    .update(updateData)
    .eq('id', track.id);

  if (updateError) {
    showError(
      'فایل کپی شد اما وضعیت آهنگ تغییر نکرد. دوباره بررسی کن.',
      updateError
    );
    button.disabled = false;
    button.textContent = 'تأیید و انتشار';
    return;
  }

  if (track.source_type === 'upload' && track.storage_path) {
    const { error: removeError } = await supabase.storage
      .from('music-files')
      .remove([track.storage_path]);

    if (removeError) {
      console.warn('Private original was not removed:', removeError);
    }
  }

  await loadTracks();
}

async function rejectTrack(track, button) {
  if (!confirm('این آهنگ رد شود؟')) return;

  button.disabled = true;

  const { error } = await supabase
    .from('tracks')
    .update({ status: 'rejected' })
    .eq('id', track.id);

  if (error) {
    showError('رد کردن آهنگ ناموفق بود.', error);
    button.disabled = false;
    return;
  }

  if (track.source_type === 'upload' && track.storage_path) {
    const { error: removeError } = await supabase.storage
      .from('music-files')
      .remove([track.storage_path]);

    if (removeError) {
      console.warn('Rejected upload was not removed:', removeError);
    }
  }

  await loadTracks();
}

function createTrackCard(track, isPending) {
  const card = document.createElement('article');
  card.className = 'track-card';

  const title = document.createElement('strong');
  title.textContent = track.title || 'بدون عنوان';

  const sender = document.createElement('p');
  sender.textContent = `فرستنده: ${track.sender_name || 'ناشناس'}`;

  const type = document.createElement('small');
  type.textContent = track.source_type === 'youtube'
    ? 'منبع: YouTube'
    : 'منبع: فایل صوتی';

  const date = document.createElement('p');
  date.className = 'track-status';
  date.textContent = track.created_at
    ? new Date(track.created_at).toLocaleString('fa-IR')
    : '';

  card.append(title, sender, type, date);

  if (!isPending) {
    card.append(createTrackPlayer(track));
  } else if (track.source_type === 'youtube') {
    const preview = createTrackPlayer(track);
    card.append(preview);
  } else {
    const privateMessage = document.createElement('p');
    privateMessage.textContent = 'فایل صوتی خصوصی؛ پس از تأیید منتشر می‌شود.';
    card.append(privateMessage);
  }

  const actions = document.createElement('div');
  actions.className = 'track-actions';

  if (isPending) {
    const approveButton = document.createElement('button');
    approveButton.type = 'button';
    approveButton.textContent = 'تأیید و انتشار';
    approveButton.className = 'approve-track';
    approveButton.addEventListener('click', () =>
      approveTrack(track, approveButton)
    );

    const rejectButton = document.createElement('button');
    rejectButton.type = 'button';
    rejectButton.textContent = 'رد آهنگ';
    rejectButton.className = 'reject-track';
    rejectButton.addEventListener('click', () =>
      rejectTrack(track, rejectButton)
    );

    actions.append(approveButton, rejectButton);
  } else {
    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.textContent = 'حذف آهنگ';
    deleteButton.className = 'delete-track';
    deleteButton.addEventListener('click', () =>
      deleteTrack(track, deleteButton)
    );

    actions.append(deleteButton);
  }

  card.append(actions);
  return card;
}

async function loadTracks() {
  pendingTracksBox.replaceChildren();
  approvedTracksBox.replaceChildren();

  const { data, error } = await supabase
    .from('tracks')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    showError('دریافت آهنگ‌ها ناموفق بود.', error);
    return;
  }

  const pending = data.filter(track => track.status === 'pending');
  const approved = data.filter(track => track.status === 'approved');

  if (!pending.length) {
    pendingTracksBox.textContent = 'آهنگی در انتظار بررسی نیست.';
  } else {
    pending.forEach(track => {
      pendingTracksBox.append(createTrackCard(track, true));
    });
  }

  if (!approved.length) {
    approvedTracksBox.textContent = 'هنوز آهنگی منتشر نشده است.';
  } else {
    approved.forEach(track => {
      approvedTracksBox.append(createTrackCard(track, false));
    });
  }
}

async function loadAdminContent() {
  adminContent.hidden = false;
  setStatus('در حال دریافت اطلاعات...');

  await Promise.all([
    loadLetters(),
    loadTracks()
  ]);

  setStatus('به پنل مدیریت خوش آمدی ♡');
}

async function checkSession() {
  const { data: { session } } = await supabase.auth.getSession();

  if (!session) return;

  if (session.user.id !== ADMIN_ID) {
    await supabase.auth.signOut();
    setStatus('این حساب اجازه ورود به پنل مدیریت را ندارد.');
    return;
  }

  loginForm.hidden = true;
  logoutButton.hidden = false;
  await loadAdminContent();
}

loginForm.addEventListener('submit', async event => {
  event.preventDefault();

  setStatus('در حال ورود...');

  const email = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value;

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password
  });

  if (error) {
    setStatus('ایمیل یا رمز عبور درست نیست.');
    console.error(error);
    return;
  }

  if (data.user.id !== ADMIN_ID) {
    await supabase.auth.signOut();
    setStatus('این حساب اجازه ورود به پنل مدیریت را ندارد.');
    return;
  }

  loginForm.hidden = true;
  logoutButton.hidden = false;
  await loadAdminContent();
});

logoutButton.addEventListener('click', async () => {
  await supabase.auth.signOut();

  loginForm.hidden = false;
  adminContent.hidden = true;
  logoutButton.hidden = true;

  lettersBox.replaceChildren();
  pendingTracksBox.replaceChildren();
  approvedTracksBox.replaceChildren();

  setStatus('از حساب خارج شدی.');
});

supabase.auth.onAuthStateChange((event, session) => {
  if (event === 'SIGNED_OUT') {
    loginForm.hidden = false;
    adminContent.hidden = true;
    logoutButton.hidden = true;
  }
});

checkSession();
