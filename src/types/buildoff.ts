export interface BuildoffMember {
  id: string;
  team_id: string;
  member_name: string;
  entry_number: string;
  is_captain: boolean;
  created_at: string;
}

export interface BuildoffTeam {
  id: string;
  team_name: string;
  captain_name: string;
  captain_email: string;
  captain_entry_number: string;
  captain_mobile: string | null;
  captain_alt_mobile: string | null;
  created_at: string;
  buildoff_team_members: BuildoffMember[];
}

export interface RegisterBuildoffTeamInput {
  teamName: string;
  captainName: string;
  captainEmail: string;
  captainEntryNumber: string;
  captainMobile: string;
  captainAltMobile: string | null;
  members: { name: string; entry_number: string }[];
}