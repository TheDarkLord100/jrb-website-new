'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase/client';

interface BuildoffMember {
  id: string;
  team_id: string;
  member_name: string;
  entry_number: string;
  is_captain: boolean;
  created_at: string;
}

interface BuildoffTeam {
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

export default function BuildoffTeamsTable() {
  const [teams, setTeams] = useState<BuildoffTeam[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [selectedTeam, setSelectedTeam] = useState<BuildoffTeam | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fetchTeams = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    setError(null);

    const { data, error: fetchError } = await supabase!
      .from('buildoff_teams')
      .select('*, buildoff_team_members(*)')
      .order('created_at', { ascending: false });

    if (fetchError) {
      setError(fetchError.message);
    } else {
      setTeams((data as BuildoffTeam[]) ?? []);
    }

    setRefreshing(false);
  };

  useEffect(() => {
    fetchTeams();
  }, []);

  const filteredTeams = useMemo(() => {
    if (!teams) return [];
    const q = search.trim().toLowerCase();
    if (!q) return teams;

    return teams.filter((team) => {
      const matchesTeam =
        team.team_name.toLowerCase().includes(q) ||
        team.captain_name.toLowerCase().includes(q) ||
        team.captain_email.toLowerCase().includes(q) ||
        team.captain_entry_number.toLowerCase().includes(q) ||
        (team.captain_mobile ?? '').includes(q);

      const matchesMember = team.buildoff_team_members.some(
        (m) =>
          m.member_name.toLowerCase().includes(q) || m.entry_number.toLowerCase().includes(q)
      );

      return matchesTeam || matchesMember;
    });
  }, [teams, search]);

  const totalParticipants = useMemo(
    () => (teams ?? []).reduce((sum, t) => sum + t.buildoff_team_members.length, 0),
    [teams]
  );

  if (error) {
    return (
      <p className="py-20 text-center text-gray-500">
        Couldn't load BuildOff teams right now. Please try again shortly.
      </p>
    );
  }

  if (!teams) {
    return (
      <div className="animate-pulse space-y-3 py-10">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-10 w-full rounded bg-gray-100" />
        ))}
      </div>
    );
  }

  const deleteTeam = async (team: BuildoffTeam) => {
    if (
      !confirm(
        `Delete "${team.team_name}" and all ${team.buildoff_team_members.length} members? This can't be undone.`
      )
    ) {
      return;
    }

    setDeletingId(team.id);
    const { error: deleteError } = await supabase!
      .from('buildoff_teams')
      .delete()
      .eq('id', team.id);

    if (deleteError) {
      alert('Failed to delete team. Check the console for details.');
      console.error('Delete team error:', deleteError);
    } else {
      setTeams((prev) => prev!.filter((t) => t.id !== team.id));
      if (selectedTeam?.id === team.id) setSelectedTeam(null);
    }
    setDeletingId(null);
  };

  const handleExportCsv = () => {
    const escapeCell = (val: string) => `"${val.replace(/"/g, '""')}"`;

    const headers = [
      'Team Name',
      'Captain Name',
      'Captain Email',
      'Captain Entry No',
      'Captain Mobile',
      'Alt Mobile',
      'Team Size',
      'All Members (Name - Entry No)',
      'Registered At',
    ];

    const rows = filteredTeams.map((team) => {
      const sortedMembers = [...team.buildoff_team_members].sort(
        (a, b) => Number(b.is_captain) - Number(a.is_captain)
      );
      const membersStr = sortedMembers
        .map((m) => `${m.member_name} (${m.entry_number})${m.is_captain ? ' [Captain]' : ''}`)
        .join('; ');

      return [
        team.team_name,
        team.captain_name,
        team.captain_email,
        team.captain_entry_number,
        team.captain_mobile ?? '',
        team.captain_alt_mobile ?? '',
        String(team.buildoff_team_members.length),
        membersStr,
        new Date(team.created_at).toLocaleString('en-IN'),
      ].map(escapeCell);
    });

    const csv = [headers.map(escapeCell).join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `buildoff-2026-teams-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      {/* Top toolbar — matches EventsTable controls */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-gray-500">
          <span className="font-semibold text-gray-700">{teams.length}</span>{' '}
          {teams.length === 1 ? 'team' : 'teams'} ·{' '}
          <span className="font-semibold text-gray-700">{totalParticipants}</span> students
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search team, captain, entry no..."
            className="w-60 rounded border border-gray-200 bg-white px-3 py-1.5 text-xs text-gray-700 placeholder-gray-400 outline-none focus:border-teal-700"
          />

          <button
            type="button"
            onClick={() => fetchTeams(true)}
            disabled={refreshing}
            className="rounded bg-gray-100 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-200 disabled:opacity-50"
          >
            {refreshing ? 'Refreshing…' : 'Refresh'}
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredTeams.length === 0}
            className="rounded bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
          >
            Export CSV
          </button>
        </div>
      </div>

      {/* Table — matches EventsTable styling */}
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200 bg-white text-sm">
          <thead className="bg-gray-50">
          <tr>
            <th className="px-4 py-3 text-left font-semibold whitespace-nowrap text-gray-600">
              Team
            </th>
            <th className="px-4 py-3 text-left font-semibold whitespace-nowrap text-gray-600">
              Captain
            </th>
            <th className="px-4 py-3 text-left font-semibold whitespace-nowrap text-gray-600">
              Contact
            </th>
            <th className="px-4 py-3 text-left font-semibold whitespace-nowrap text-gray-600">
              Members
            </th>
            <th className="px-4 py-3 text-left font-semibold whitespace-nowrap text-gray-600">
              Registered
            </th>
            <th className="px-4 py-3 text-left font-semibold text-gray-600">Actions</th>
          </tr>
          </thead>

          <tbody className="divide-y divide-gray-100">
          {filteredTeams.length === 0 && (
            <tr>
              <td colSpan={6} className="py-16 text-center text-gray-400">
                {search ? 'No teams match your search.' : 'No teams registered yet.'}
              </td>
            </tr>
          )}

          {filteredTeams.map((team) => (
            <tr key={team.id} className="hover:bg-gray-50">
              <td className="px-4 py-3 font-serif font-semibold text-[#001A23]">
                {team.team_name}
              </td>
              <td className="px-4 py-3">
                <div className="text-gray-700">{team.captain_name}</div>
                <div className="font-mono text-xs text-gray-400">{team.captain_entry_number}</div>
              </td>
              <td className="px-4 py-3">
                <div className="text-gray-600">{team.captain_email}</div>
                <div className="text-xs text-gray-400">
                  {team.captain_mobile || '—'}
                  {team.captain_alt_mobile ? ` / ${team.captain_alt_mobile}` : ''}
                </div>
              </td>
              <td className="px-4 py-3 whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => setSelectedTeam(team)}
                  className="rounded bg-gray-100 px-2 py-1 text-xs font-semibold text-gray-700 hover:bg-gray-200"
                >
                  {team.buildoff_team_members.length} members
                </button>
              </td>
              <td className="px-4 py-3 whitespace-nowrap text-gray-500">
                {new Date(team.created_at).toLocaleDateString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}
              </td>
              <td className="px-4 py-3 whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => deleteTeam(team)}
                  disabled={deletingId === team.id}
                  className="rounded bg-red-50 px-2 py-1 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                >
                  {deletingId === team.id ? 'Deleting…' : 'Delete'}
                </button>
              </td>
            </tr>
          ))}
          </tbody>
        </table>
      </div>

      {/* Team Details Modal */}
      {selectedTeam && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedTeam(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-lg border border-gray-200 bg-white p-6 shadow-lg"
          >
            <div className="flex items-start justify-between border-b border-gray-100 pb-3">
              <div>
                <h3 className="font-serif text-lg font-semibold text-[#001A23]">
                  {selectedTeam.team_name}
                </h3>
                <p className="text-xs text-gray-400">
                  Registered{' '}
                  {new Date(selectedTeam.created_at).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTeam(null)}
                aria-label="Close modal"
                className="rounded px-2 py-1 text-sm text-gray-400 hover:bg-gray-100 hover:text-gray-700"
              >
                ✕
              </button>
            </div>

            {/* Combined Captain Contact Info */}
            <div className="mt-4 rounded bg-gray-50 p-4">
              <p className="text-xs font-semibold text-gray-600">Captain Contact Info</p>
              <div className="mt-2 space-y-1 text-sm text-gray-700">
                <p>
                  <span className="text-gray-400">Email: </span>
                  <a
                    href={`mailto:${selectedTeam.captain_email}`}
                    className="hover:text-teal-700 hover:underline"
                  >
                    {selectedTeam.captain_email}
                  </a>
                </p>
                <p>
                  <span className="text-gray-400">Mobile: </span>
                  {selectedTeam.captain_mobile ? (
                    <a
                      href={`tel:${selectedTeam.captain_mobile}`}
                      className="hover:text-teal-700 hover:underline"
                    >
                      {selectedTeam.captain_mobile}
                    </a>
                  ) : (
                    '—'
                  )}
                </p>
                {selectedTeam.captain_alt_mobile && (
                  <p>
                    <span className="text-gray-400">Alt Mobile: </span>
                    <a
                      href={`tel:${selectedTeam.captain_alt_mobile}`}
                      className="hover:text-teal-700 hover:underline"
                    >
                      {selectedTeam.captain_alt_mobile}
                    </a>
                  </p>
                )}
              </div>
            </div>

            {/* Team Members List */}
            <div className="mt-5">
              <p className="mb-2 text-xs font-semibold text-gray-600">
                Team Members ({selectedTeam.buildoff_team_members.length})
              </p>
              <ul className="divide-y divide-gray-100 rounded border border-gray-200">
                {[...selectedTeam.buildoff_team_members]
                  .sort((a, b) => Number(b.is_captain) - Number(a.is_captain))
                  .map((member) => (
                    <li
                      key={member.id}
                      className="flex items-center justify-between px-3.5 py-2.5 text-sm"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-gray-700">{member.member_name}</span>
                        {member.is_captain && (
                          <span className="rounded bg-teal-50 px-1.5 py-0.5 text-[11px] font-semibold text-teal-700">
                            Captain
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-xs text-gray-500">
                        {member.entry_number}
                      </span>
                    </li>
                  ))}
              </ul>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedTeam(null)}
                className="rounded bg-gray-100 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-200"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}