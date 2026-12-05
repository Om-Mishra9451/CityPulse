import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export const ROAD_IMAGES_BUCKET = 'road-report-images';
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export function validateRoadImageFile(file: File): void {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    throw new Error('Unsupported image format. Please upload a JPEG, PNG, or WebP photograph.');
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error('Photograph exceeds 5 MB limit. Please upload a smaller image.');
  }
}

export async function uploadRoadReportImage(
  file: File,
  userId: string,
  folder: 'potholes' | 'issues' = 'potholes'
): Promise<string> {
  if (!supabase) {
    throw new Error('Supabase Storage is not configured.');
  }
  validateRoadImageFile(file);

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);
  const objectPath = `${userId}/${folder}/${Date.now()}-${safeName}`;

  const { error: uploadError } = await supabase.storage
    .from(ROAD_IMAGES_BUCKET)
    .upload(objectPath, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type,
    });

  if (uploadError) {
    throw new Error(`Image upload failed: ${uploadError.message}`);
  }

  const { data } = supabase.storage.from(ROAD_IMAGES_BUCKET).getPublicUrl(objectPath);
  if (!data?.publicUrl) {
    throw new Error('Uploaded image URL could not be resolved.');
  }
  return data.publicUrl;
}
