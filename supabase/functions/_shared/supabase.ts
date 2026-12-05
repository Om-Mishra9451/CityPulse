import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

export const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
    },
  });
}

export function getServiceClient() {
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in Edge Function environment.');
  }
  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export async function getAuthenticatedActor(req: Request, serviceClient: ReturnType<typeof getServiceClient>) {
  const authHeader = req.headers.get('Authorization') || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    return null;
  }

  const { data: userData, error: userErr } = await serviceClient.auth.getUser(token);
  if (userErr || !userData?.user) {
    return null;
  }

  const { data: profile } = await serviceClient
    .from('profiles')
    .select('id, email, full_name, role, civic_trust_score, trust_level, restricted_until, verified_complaints_count')
    .eq('id', userData.user.id)
    .maybeSingle();

  return {
    authUser: userData.user,
    profile,
  };
}

export function computeTrustLevel(score: number): 'TRUSTED_CONTRIBUTOR' | 'REGULAR_CONTRIBUTOR' | 'NEEDS_VERIFICATION' | 'RESTRICTED_ACCOUNT' {
  if (score >= 80) return 'TRUSTED_CONTRIBUTOR';
  if (score >= 50) return 'REGULAR_CONTRIBUTOR';
  if (score >= 20) return 'NEEDS_VERIFICATION';
  return 'RESTRICTED_ACCOUNT';
}
