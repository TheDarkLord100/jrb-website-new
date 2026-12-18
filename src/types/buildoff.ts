export interface BuildoffMember {
  id: string;
  team_id: string;
  member_name: string;
  entry_number: string;
  is_captain: boolean;
  id_card_path: string | null;
  created_at: string;
}

export interface BuildoffTeam {
  id: string;
  team_id: string | null;
  team_name: string;
  is_iitd: boolean;
  college_name: string;
  captain_name: string;
  captain_email: string;
  captain_entry_number: string;
  captain_mobile: string | null;
  captain_alt_mobile: string | null;
  payment_received: boolean;
  created_at: string;
  buildoff_team_members: BuildoffMember[];
}

export interface RegisterBuildoffTeamInput {
  teamName: string;
  isIitd: boolean;
  collegeName: string;
  captainName: string;
  captainEmail: string;
  captainEntryNumber: string;
  captainMobile: string;
  captainAltMobile: string | null;
  captainIdCardPath: string | null;
  members: {
    name: string;
    entry_number: string;
    id_card_path: string | null;
  }[];
}
