import { getApartmentsWithResidents } from "@/lib/db";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function Home() {
  const apartments = await getApartmentsWithResidents();
  const buildingName = process.env.BUILDING_NAME ?? "My Building";

  return (
    <div className="min-h-screen bg-[#09090b]">
      <header className="sticky top-0 z-10 border-b border-zinc-800 bg-[#09090b]/80 backdrop-blur-md">
        <div className="mx-auto max-w-md px-6 py-5">
          <h1 className="text-xl font-semibold tracking-tight text-white">
            {buildingName}
          </h1>
        </div>
      </header>

      <main className="mx-auto max-w-md px-6 py-10">
        <p className="mb-8 text-center text-sm text-zinc-500">
          Select an apartment to ring
        </p>

        <div className="flex flex-col gap-3">
          {apartments.map((apt) => {
            const fullNames = apt.residents
              .map((r) => r.name.trim())
              .filter(Boolean);
            const residentLabel =
              fullNames.length > 0
                ? fullNames.join(", ")
                : "No residents listed";

            return (
              <Link
                key={apt.id}
                href={`/visit/${apt.id}`}
                className="group flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-900/50 px-5 py-4 transition-colors duration-150 hover:bg-zinc-800/70"
              >
                <div>
                  <p className="font-medium text-white">
                    {apt.display_name || `Unit ${apt.unit_number}`}
                  </p>
                  <p className="mt-0.5 text-sm text-zinc-500">{residentLabel}</p>
                </div>
                <span className="text-zinc-600 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-zinc-400">
                  &rarr;
                </span>
              </Link>
            );
          })}
        </div>
      </main>
    </div>
  );
}
