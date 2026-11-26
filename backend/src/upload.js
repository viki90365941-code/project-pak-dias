
const multer = require('multer');

const crypto = require('crypto');
const { createClient } = require('@supabase/supabase-js');

const EXT = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 10 },
  fileFilter: (req, file, cb) =>
    EXT[file.mimetype]
      ? cb(null, true)
      : cb(new Error('Format foto harus JPG, PNG, atau WebP.')),
});

let supabase;

function getSupabase() {
  if (supabase) return supabase;

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error('SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY wajib diisi.');
  }

  supabase = createClient(url, key);
  return supabase;
}

const BUCKET = process.env.SUPABASE_STORAGE_BUCKET || 'oedien-sovista';

async function uploadFile(file, folder = 'general') {
  if (!file) return null;

  const ext = EXT[file.mimetype];
  if (!ext) throw new Error('Format foto harus JPG, PNG, atau WebP.');

  const safeFolder = String(folder).replace(/[^a-zA-Z0-9_-]/g, '');
  const filename = `${crypto.randomBytes(16).toString('hex')}${ext}`;
  const key = `${safeFolder}/${filename}`;

  const client = getSupabase();
  const { error } = await client.storage
    .from(BUCKET)
    .upload(key, file.buffer, {
      contentType: file.mimetype,
      cacheControl: '3600',
      upsert: false,
    });

  if (error) throw error;

  const { data } = client.storage.from(BUCKET).getPublicUrl(key);
  return data.publicUrl;
}

async function deleteFile(fileUrl) {
  if (!fileUrl) return;

  try {
    const url = new URL(fileUrl);
    const marker = `/storage/v1/object/public/${BUCKET}/`;
    const index = url.pathname.indexOf(marker);

    if (index === -1) return;

    const key = decodeURIComponent(url.pathname.slice(index + marker.length));
    if (!key) return;

    const { error } = await getSupabase().storage
      .from(BUCKET)
      .remove([key]);

    if (error) throw error;
  } catch (error) {
    console.error('Gagal menghapus file Supabase:', error.message);
  }
}

module.exports = { upload, uploadFile, deleteFile };
