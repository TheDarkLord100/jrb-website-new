import { supabase } from '@/lib/supabase/client';
import type { BuildoffTeam, RegisterBuildoffTeamInput } from '@/types/buildoff';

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

export async function deleteBuildoffTeam(id: string): Promise<boolean> {
  const { error } = await supabase!.from('buildoff_teams').delete().eq('id', id);

  if (error) {
    console.error('Error deleting BuildOff team:', error);
    return false;
  }

  return true;
}

export async function registerBuildoffTeam(input: RegisterBuildoffTeamInput) {
  const { error } = await supabase!.rpc('register_buildoff_team', {
    p_team_name: input.teamName,
    p_captain_name: input.captainName,
    p_captain_email: input.captainEmail,
    p_captain_entry_number: input.captainEntryNumber,
    p_captain_mobile: input.captainMobile,
    p_captain_alt_mobile: input.captainAltMobile,
    p_members: input.members,
  });

  if (error) {
    console.error('Error registering BuildOff team:', error);
  }

  return { error };
}
