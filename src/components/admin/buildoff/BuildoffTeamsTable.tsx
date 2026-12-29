'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  deleteBuildoffTeam,
  getBuildoffIdCardUrl,
  getBuildoffTeams,
  updateBuildoffTeamAdminFields,
} from '@/lib/supabase/queries';
import type { BuildoffTeam } from '@/types/buildoff';

type InstitutionFilter = 'all' | 'iitd' | 'external';

const FEE_IITD = 1000;
const FEE_EXTERNAL = 2500;

function formatTeamDetailsForCopy(team: BuildoffTeam): string {
  const sortedMembers = [...team.buildoff_team_members].sort(
    (a, b) => Number(b.is_captain) - Number(a.is_captain)
  );
  const memberNames = sortedMembers.map((m) => m.member_name.trim()).join(', ');

  return [
    'Your registration details:',
    `- Team name: ${team.team_name}`,
    `- Team ID: ${team.team_id?.trim() || 'Not assigned'}`,
    `- College: ${team.college_name}`,
    `- Team members: ${memberNames}`,
  ].join('\n');
}

export default function BuildoffTeamsTable() {
  const [teams, setTeams] = useState<BuildoffTeam[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [institutionFilter, setInstitutionFilter] = useState<InstitutionFilter>('all');
  const [selectedTeam, setSelectedTeam] = useState<BuildoffTeam | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [openingIdPath, setOpeningIdPath] = useState<string | null>(null);

  // Explicit row edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTeamId, setEditTeamId] = useState('');
  const [editPaymentReceived, setEditPaymentReceived] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);

  // Copy button feedback
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const fetchTeams = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    setError(null);

    const { data, error: fetchError } = await getBuildoffTeams();

    if (fetchError) {
      setError(fetchError);
    } else {
      setTeams(data);
    }

    setRefreshing(false);
  };

  useEffect(() => {
    fetchTeams();
  }, []);

  const filteredTeams = useMemo(() => {
    if (!teams) return [];
    const q = search.trim().toLowerCase();

    return teams.filter((team) => {
      if (institutionFilter === 'iitd' && !team.is_iitd) return false;
      if (institutionFilter === 'external' && team.is_iitd) return false;

      if (!q) return true;

      const matchesTeam =
        (team.team_id ?? '').toLowerCase().includes(q) ||
        team.team_name.toLowerCase().includes(q) ||
        team.college_name.toLowerCase().includes(q) ||
        team.captain_name.toLowerCase().includes(q) ||
        team.captain_email.toLowerCase().includes(q) ||
        team.captain_entry_number.toLowerCase().includes(q) ||
        (team.captain_mobile ?? '').includes(q);

      const matchesMember = team.buildoff_team_members.some(
        (m) => m.member_name.toLowerCase().includes(q) || m.entry_number.toLowerCase().includes(q)
      );

      return matchesTeam || matchesMember;
    });
  }, [teams, search, institutionFilter]);

  const counts = useMemo(() => {
    const list = teams ?? [];
    const iitd = list.filter((t) => t.is_iitd).length;
    const external = list.length - iitd;
    const paid = list.filter((t) => t.payment_received).length;
    const paidIitd = list.filter((t) => t.payment_received && t.is_iitd).length;
    const paidExternal = paid - paidIitd;
    const participants = list.reduce((sum, t) => sum + t.buildoff_team_members.length, 0);
    return { total: list.length, iitd, external, paid, paidIitd, paidExternal, participants };
  }, [teams]);

  const collected = useMemo(() => {
    const iitdAmount = counts.paidIitd * FEE_IITD;
    const externalAmount = counts.paidExternal * FEE_EXTERNAL;

    if (institutionFilter === 'iitd') return { label: 'IITD collected', amount: iitdAmount };
    if (institutionFilter === 'external')
      return { label: 'External collected', amount: externalAmount };
    return { label: 'Total collected', amount: iitdAmount + externalAmount };
  }, [counts, institutionFilter]);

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

  const startEditing = (team: BuildoffTeam) => {
    setEditingId(team.id);
    setEditTeamId(team.team_id ?? '');
    setEditPaymentReceived(team.payment_received);
    setSavedId(null);
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditTeamId('');
    setEditPaymentReceived(false);
  };

  const handleSaveRow = async (team: BuildoffTeam) => {
    const trimmedTeamId = editTeamId.trim();
    const nextTeamId = trimmedTeamId === '' ? null : trimmedTeamId;

    setSavingId(team.id);
    const { error: updateError } = await updateBuildoffTeamAdminFields(team.id, {
      team_id: nextTeamId,
      payment_received: editPaymentReceived,
    });
    setSavingId(null);

    if (updateError) {
      alert(updateError);
      return;
    }

    setTeams((prev) =>
      prev!.map((t) =>
        t.id === team.id
          ? { ...t, team_id: nextTeamId, payment_received: editPaymentReceived }
          : t
      )
    );
    setSelectedTeam((prev) =>
      prev?.id === team.id
        ? { ...prev, team_id: nextTeamId, payment_received: editPaymentReceived }
        : prev
    );

    setEditingId(null);
    setSavedId(team.id);
    setTimeout(() => {
      setSavedId((curr) => (curr === team.id ? null : curr));
    }, 2000);
  };

  const handleCopyDetails = async (team: BuildoffTeam) => {
    const text = formatTeamDetailsForCopy(team);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(team.id);
      setTimeout(() => {
        setCopiedId((curr) => (curr === team.id ? null : curr));
      }, 2000);
    } catch (err) {
      console.error('Failed to copy team details:', err);
      alert('Could not copy to clipboard. Please copy manually.');
    }
  };

  const deleteTeam = async (team: BuildoffTeam) => {
    if (
      !confirm(
        `Delete "${team.team_name}" and all ${team.buildoff_team_members.length} members? This can't be undone.`
      )
    ) {
      return;
    }

    setDeletingId(team.id);

    const idCardPaths = team.buildoff_team_members
      .map((m) => m.id_card_path)
      .filter((p): p is string => Boolean(p));

    const ok = await deleteBuildoffTeam(team.id, idCardPaths);

    if (!ok) {
      alert('Failed to delete team. Check the console for details.');
    } else {
      setTeams((prev) => prev!.filter((t) => t.id !== team.id));
      if (selectedTeam?.id === team.id) setSelectedTeam(null);
      if (editingId === team.id) cancelEditing();
    }
    setDeletingId(null);
  };

  const handleViewIdCard = async (path: string) => {
    setOpeningIdPath(path);
    const url = await getBuildoffIdCardUrl(path);
    setOpeningIdPath(null);

    if (!url) {
      alert('Could not open ID card. Please try again.');
      return;
    }

    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleExportCsv = () => {
    const escapeCell = (val: string) => `"${val.replace(/"/g, '""')}"`;

    const headers = [
      'Team ID',
      'Team Name',
      'Institution',
      'College Name',
      'Fee (INR)',
      'Payment Received',
      'Captain Name',
      'Captain Email',
      'Captain Roll / Entry No',
      'Captain Mobile',
      'Alt Mobile',
      'Team Size',
      'All Members (Name - Roll / Entry No)',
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
        team.team_id ?? '',
        team.team_name,
        team.is_iitd ? 'IIT Delhi' : 'External',
        team.college_name,
        String(team.is_iitd ? FEE_IITD : FEE_EXTERNAL),
        team.payment_received ? 'Yes' : 'No',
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
      {/* Top toolbar */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-xs text-gray-500">
            <span className="font-semibold text-gray-700">{counts.total}</span>{' '}
            {counts.total === 1 ? 'team' : 'teams'} ({counts.iitd} IITD · {counts.external}{' '}
            external) · <span className="font-semibold text-teal-700">{counts.paid}</span> paid ·{' '}
            <span className="font-semibold text-gray-700">{counts.participants}</span> students
          </p>

          <span className="rounded bg-emerald-50 px-2 py-1 text-xs text-emerald-800">
            {collected.label}:{' '}
            <span className="font-semibold">₹{collected.amount.toLocaleString('en-IN')}</span>
          </span>

          <div className="inline-flex rounded border border-gray-200 bg-white p-0.5 text-xs">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'iitd', label: 'IIT Delhi' },
                { id: 'external', label: 'External' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setInstitutionFilter(tab.id)}
                className={`rounded px-2.5 py-1 font-semibold transition-colors ${
                  institutionFilter === tab.id
                    ? 'bg-teal-700 text-white'
                    : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ID, team, college, captain..."
            className="w-64 rounded border border-gray-200 bg-white px-3 py-1.5 text-xs text-gray-700 placeholder-gray-400 outline-none focus:border-teal-700"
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

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200 bg-white text-sm">
          <thead className="bg-gray-50">
          <tr>
            <th className="px-4 py-3 text-left font-semibold whitespace-nowrap text-gray-600">
              Team ID
            </th>
            <th className="px-4 py-3 text-left font-semibold whitespace-nowrap text-gray-600">
              Team
            </th>
            <th className="px-4 py-3 text-left font-semibold whitespace-nowrap text-gray-600">
              College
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
            <th className="px-4 py-3 text-center font-semibold whitespace-nowrap text-gray-600">
              Payment Received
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
              <td colSpan={9} className="py-16 text-center text-gray-400">
                {search || institutionFilter !== 'all'
                  ? 'No teams match your filter.'
                  : 'No teams registered yet.'}
              </td>
            </tr>
          )}

          {filteredTeams.map((team) => {
            const isEditing = editingId === team.id;
            const isSaving = savingId === team.id;

            return (
              <tr
                key={team.id}
                className={isEditing ? 'bg-teal-50/30' : 'hover:bg-gray-50'}
              >
                <td className="px-4 py-3 whitespace-nowrap">
                  {isEditing ? (
                    <input
                      type="text"
                      value={editTeamId}
                      onChange={(e) => setEditTeamId(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleSaveRow(team);
                        if (e.key === 'Escape') cancelEditing();
                      }}
                      disabled={isSaving}
                      placeholder="e.g. BO26-EXT-071"
                      autoFocus
                      aria-label={`Team ID for ${team.team_name}`}
                      className="w-36 rounded border border-teal-700 bg-white px-2 py-1 font-mono text-xs text-gray-800 placeholder-gray-300 outline-none disabled:opacity-50"
                    />
                  ) : team.team_id ? (
                    <span className="rounded bg-gray-100 px-2 py-0.5 font-mono text-xs font-semibold text-gray-800">
                        {team.team_id}
                      </span>
                  ) : (
                    <span className="text-xs text-gray-300">—</span>
                  )}
                </td>
                <td className="px-4 py-3 font-serif font-semibold text-[#001A23]">
                  {team.team_name}
                </td>
                <td className="px-4 py-3">
                  <div className="text-gray-700">{team.college_name}</div>
                  <span
                    className={`mt-0.5 inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                      team.is_iitd ? 'bg-teal-50 text-teal-700' : 'bg-amber-50 text-amber-800'
                    }`}
                  >
                      {team.is_iitd
                        ? `IITD · ₹${FEE_IITD.toLocaleString('en-IN')}`
                        : `External · ₹${FEE_EXTERNAL.toLocaleString('en-IN')}`}
                    </span>
                </td>
                <td className="px-4 py-3">
                  <div className="text-gray-700">{team.captain_name}</div>
                  <div className="font-mono text-xs text-gray-400">
                    {team.captain_entry_number}
                  </div>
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
                    {!team.is_iitd ? ' · IDs' : ''}
                  </button>
                </td>
                <td className="px-4 py-3 text-center whitespace-nowrap">
                  {isEditing ? (
                    <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-gray-700">
                      <input
                        type="checkbox"
                        checked={editPaymentReceived}
                        disabled={isSaving}
                        onChange={(e) => setEditPaymentReceived(e.target.checked)}
                        aria-label={`Payment received for ${team.team_name}`}
                        className="h-4 w-4 cursor-pointer accent-teal-700 disabled:cursor-wait disabled:opacity-50"
                      />
                      <span>{editPaymentReceived ? 'Paid' : 'Unpaid'}</span>
                    </label>
                  ) : (
                    <span
                      className={`inline-block rounded px-2 py-0.5 text-xs font-semibold ${
                        team.payment_received
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-gray-100 text-gray-500'
                      }`}
                    >
                        {team.payment_received ? 'Paid' : 'Unpaid'}
                      </span>
                  )}
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-gray-500">
                  {new Date(team.created_at).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <div className="flex items-center gap-1.5">
                    {isEditing ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleSaveRow(team)}
                          disabled={isSaving}
                          className="rounded bg-teal-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                        >
                          {isSaving ? 'Saving…' : 'Save'}
                        </button>
                        <button
                          type="button"
                          onClick={cancelEditing}
                          disabled={isSaving}
                          className="rounded bg-gray-100 px-2 py-1 text-xs font-semibold text-gray-700 hover:bg-gray-200 disabled:opacity-50"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => startEditing(team)}
                          className="rounded bg-gray-100 px-2 py-1 text-xs font-semibold text-gray-700 hover:bg-gray-200"
                        >
                          {savedId === team.id ? 'Saved ✓' : 'Edit'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopyDetails(team)}
                          className="rounded bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                        >
                          {copiedId === team.id ? 'Copied!' : 'Copy'}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteTeam(team)}
                          disabled={deletingId === team.id}
                          className="rounded bg-red-50 px-2 py-1 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                        >
                          {deletingId === team.id ? 'Deleting…' : 'Delete'}
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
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
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-serif text-lg font-semibold text-[#001A23]">
                    {selectedTeam.team_name}
                  </h3>
                  {selectedTeam.team_id && (
                    <span className="rounded bg-gray-100 px-1.5 py-0.5 font-mono text-xs font-semibold text-gray-700">
                      {selectedTeam.team_id}
                    </span>
                  )}
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                      selectedTeam.is_iitd
                        ? 'bg-teal-50 text-teal-700'
                        : 'bg-amber-50 text-amber-800'
                    }`}
                  >
                    {selectedTeam.is_iitd ? 'IITD' : 'External'}
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                      selectedTeam.payment_received
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-gray-100 text-gray-500'
                    }`}
                  >
                    {selectedTeam.payment_received ? 'Paid' : 'Unpaid'}
                  </span>
                </div>
                <p className="mt-0.5 text-xs font-medium text-gray-600">
                  {selectedTeam.college_name}
                </p>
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
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-gray-700">{member.member_name}</span>
                        {member.is_captain && (
                          <span className="rounded bg-teal-50 px-1.5 py-0.5 text-[11px] font-semibold text-teal-700">
                            Captain
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-xs text-gray-500">
                          {member.entry_number}
                        </span>
                        {member.id_card_path && (
                          <button
                            type="button"
                            onClick={() => handleViewIdCard(member.id_card_path!)}
                            disabled={openingIdPath === member.id_card_path}
                            className="rounded bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                          >
                            {openingIdPath === member.id_card_path ? 'Opening…' : 'View ID'}
                          </button>
                        )}
                      </div>
                    </li>
                  ))}
              </ul>
            </div>

            <div className="mt-5 flex items-center justify-between">
              <button
                type="button"
                onClick={() => handleCopyDetails(selectedTeam)}
                className="rounded bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
              >
                {copiedId === selectedTeam.id ? 'Copied!' : 'Copy Registration Details'}
              </button>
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