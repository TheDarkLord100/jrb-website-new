import { supabase } from '@/lib/supabase/client';
import type { BuildoffTeam, RegisterBuildoffTeamInput } from '@/types/buildoff';

const ID_CARDS_BUCKET = 'buildoff-id-cards';

export async function getBuildoffTeams(): Promise<{
  data: BuildoffTeam[];
  error: string | null;
}> {
  const { data, error } = await supabase!
    .from('buildoff_teams')
    .select('*, buildoff_team_members(*)')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching BuildOff teams:', error);
    return { data: [], error: error.message };
  }

  return { data: (data as BuildoffTeam[]) ?? [], error: null };
}

export async function deleteBuildoffTeam(id: string, idCardPaths: string[] = []): Promise<boolean> {
  const { error } = await supabase!.from('buildoff_teams').delete().eq('id', id);

  if (error) {
    console.error('Error deleting BuildOff team:', error);
    return false;
  }

  if (idCardPaths.length > 0) {
    const { error: storageError } = await supabase!.storage
      .from(ID_CARDS_BUCKET)
      .remove(idCardPaths);

    if (storageError) {
      console.error('Error deleting BuildOff ID cards from storage:', storageError);
    }
  }

  return true;
}

export async function uploadBuildoffIdCard(
  file: File,
  folderId: string,
  fileLabel: string
): Promise<{ path: string | null; error: string | null }> {
  const extFromName = file.name.split('.').pop()?.toLowerCase();
  const ext =
    extFromName && ['jpg', 'jpeg', 'png', 'pdf'].includes(extFromName)
      ? extFromName
      : file.type === 'application/pdf'
        ? 'pdf'
        : file.type === 'image/png'
          ? 'png'
          : 'jpg';

  const filePath = `${folderId}/${fileLabel}.${ext}`;

  const { error } = await supabase!.storage.from(ID_CARDS_BUCKET).upload(filePath, file, {
    contentType: file.type,
    upsert: false,
  });

  if (error) {
    console.error('Error uploading BuildOff ID card:', error);
    return { path: null, error: error.message };
  }

  return { path: filePath, error: null };
}

export async function getBuildoffIdCardUrl(path: string): Promise<string | null> {
  const { data, error } = await supabase!.storage.from(ID_CARDS_BUCKET).createSignedUrl(path, 60);

  if (error || !data?.signedUrl) {
    console.error('Error generating signed URL for ID card:', error);
    return null;
  }

  return data.signedUrl;
}

export async function updateBuildoffTeamAdminFields(
  id: string,
  updates: { team_id?: string | null; payment_received?: boolean }
): Promise<{ error: string | null }> {
  const payload: { team_id?: string | null; payment_received?: boolean } = {};

  if ('team_id' in updates) {
    const trimmed = updates.team_id?.trim() ?? '';
    payload.team_id = trimmed === '' ? null : trimmed;
  }

  if ('payment_received' in updates) {
    payload.payment_received = updates.payment_received;
  }

  const { error } = await supabase!.from('buildoff_teams').update(payload).eq('id', id);

  if (error) {
    console.error('Error updating BuildOff team admin fields:', error);
    if (error.code === '23505') {
      return { error: 'This Team ID is already assigned to another team.' };
    }
    return { error: error.message };
  }

  return { error: null };
}

export async function registerBuildoffTeam(input: RegisterBuildoffTeamInput) {
  const { error } = await supabase!.rpc('register_buildoff_team', {
    p_team_name: input.teamName,
    p_is_iitd: input.isIitd,
    p_college_name: input.collegeName,
    p_captain_name: input.captainName,
    p_captain_email: input.captainEmail,
    p_captain_entry_number: input.captainEntryNumber,
    p_captain_mobile: input.captainMobile,
    p_captain_alt_mobile: input.captainAltMobile,
    p_captain_id_card_path: input.captainIdCardPath,
    p_members: input.members,
  });

  if (error) {
    console.error('Error registering BuildOff team:', error);
  }

  return { error };
}
