import PageHeading from '@/components/ui/PageHeading';
import BuildoffTeamsTable from '@/components/admin/buildoff/BuildoffTeamsTable';

export default function AdminBuildoffPage() {
  return (
    <div className="flex-1 p-6 sm:p-8">
      <div className="mb-6">
        <PageHeading title="BuildOff 2026 Registrations" />
        <p className="mt-1 text-sm text-gray-500">
          View registered teams, inspect member entry numbers, and export the roster to CSV.
        </p>
      </div>

      <BuildoffTeamsTable />
    </div>
  );
}
