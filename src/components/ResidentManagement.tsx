"use client";

import { formatPhone, formatPhoneInput, parsePhone } from "@/lib/phone";
import type { ApartmentWithResidents, Resident } from "@/lib/types";

const inputClass =
  "rounded-md border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white placeholder-zinc-600 focus:border-zinc-600 focus:outline-none focus:ring-1 focus:ring-zinc-700";

export interface ResidentManagementProps {
  apartment: ApartmentWithResidents;
  /** Whether the add-resident form is open for this apartment. */
  addFormOpen: boolean;
  formFirstName: string;
  formLastName: string;
  formPhone: string;
  onFormFirstName: (v: string) => void;
  onFormLastName: (v: string) => void;
  onFormPhone: (v: string) => void;
  onOpenAddForm: () => void;
  onCloseAddForm: () => void;
  onAddResident: (firstName: string, lastName: string, phoneNumber: string) => Promise<{ pin: string } | null>;
  onRemoveResident: (residentId: string) => Promise<void>;
  onRegeneratePin: (residentId: string) => Promise<void>;
  /** PIN just created for this apartment (display then clear). */
  newResidentPin: string | null;
  /** PIN just regenerated for a resident in this apartment. */
  regeneratedPin: { residentId: string; pin: string } | null;
  residentIdRegenerating: string | null;
}

export function ResidentManagement({
  apartment,
  addFormOpen,
  formFirstName,
  formLastName,
  formPhone,
  onFormFirstName,
  onFormLastName,
  onFormPhone,
  onOpenAddForm,
  onCloseAddForm,
  onAddResident,
  onRemoveResident,
  onRegeneratePin,
  newResidentPin,
  regeneratedPin,
  residentIdRegenerating,
}: ResidentManagementProps) {
  async function handleAddSubmit(e: React.FormEvent) {
    e.preventDefault();
    const first = formFirstName.trim();
    const last = formLastName.trim();
    const phone = parsePhone(formPhone);
    if (!first || !last) return;
    await onAddResident(first, last, phone);
  }

  return (
    <div className="mt-4 border-t border-zinc-800 pt-4">
      <ul className="mt-2 space-y-1.5">
        {apartment.residents.map((r: Resident) => (
          <li
            key={r.id}
            className="rounded-md border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm"
          >
            <div className="flex items-center justify-between">
              <span className="text-zinc-300">
                {r.name}
                {r.phone_number ? ` · ${formatPhone(r.phone_number)}` : " · No phone"}
              </span>
              <div className="flex items-center gap-2">
                {regeneratedPin?.residentId === r.id ? (
                  <span className="text-xs text-white">
                    New PIN: <strong className="font-mono">{regeneratedPin.pin}</strong>
                  </span>
                ) : null}
                <button
                  type="button"
                  onClick={() => onRegeneratePin(r.id)}
                  disabled={residentIdRegenerating === r.id}
                  className="text-xs text-zinc-400 transition-colors hover:text-white disabled:text-zinc-600"
                >
                  {residentIdRegenerating === r.id ? "..." : "Regenerate PIN"}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (!confirm("Remove this resident?")) return;
                    await onRemoveResident(r.id);
                  }}
                  className="text-xs text-zinc-600 transition-colors hover:text-zinc-300"
                >
                  Remove
                </button>
              </div>
            </div>
          </li>
        ))}
        {apartment.residents.length === 0 && !addFormOpen && (
          <li className="text-xs text-zinc-600">No residents</li>
        )}
      </ul>
      {!addFormOpen && (
        <button
          type="button"
          onClick={onOpenAddForm}
          className="mt-2 text-xs text-zinc-400 transition-colors hover:text-white"
        >
          + Add resident
        </button>
      )}
      {newResidentPin && (
        <p className="mt-2 rounded bg-zinc-800 px-3 py-2 text-sm text-white">
          New resident PIN: <strong className="font-mono">{newResidentPin}</strong> — copy and share. It won&apos;t be shown again.
        </p>
      )}
      {addFormOpen && (
        <form onSubmit={handleAddSubmit} className="mt-3 flex flex-wrap gap-2">
          <input
            type="text"
            placeholder="First name"
            value={formFirstName}
            onChange={(e) => onFormFirstName(e.target.value)}
            className={inputClass}
            required
          />
          <input
            type="text"
            placeholder="Last name"
            value={formLastName}
            onChange={(e) => onFormLastName(e.target.value)}
            className={inputClass}
            required
          />
          <input
            type="tel"
            placeholder="(555) 123-4567"
            required
            value={formPhone}
            onChange={(e) => onFormPhone(formatPhoneInput(e.target.value))}
            className={inputClass}
          />
          <button
            type="submit"
            className="rounded-md bg-white px-3 py-1.5 text-sm font-medium text-black transition-colors hover:bg-zinc-200"
          >
            Add
          </button>
          <button
            type="button"
            onClick={onCloseAddForm}
            className="rounded-md border border-zinc-700 px-3 py-1.5 text-sm text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-white"
          >
            Cancel
          </button>
        </form>
      )}
    </div>
  );
}
