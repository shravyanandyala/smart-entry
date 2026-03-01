/** Shows "Contact <first name> at <phone> for help" when ADMIN_HELP_NAME and ADMIN_HELP_PHONE are set. */
export function ResidentHelpBanner() {
  const rawName = process.env.ADMIN_HELP_NAME;
  const rawPhone = process.env.ADMIN_HELP_PHONE;
  const name = typeof rawName === "string" ? rawName.trim() : "";
  const phone = typeof rawPhone === "string" ? rawPhone.trim() : "";

  if (!name || !phone) return null;

  const firstName = name.split(/\s+/)[0] || name;

  return (
    <div className="fixed bottom-0 left-0 right-0 z-10 border-t border-zinc-800/80 bg-[#09090b]/90 backdrop-blur-md px-4 py-2.5">
      <p className="text-center text-xs text-zinc-500">
        Need help? Contact{" "}
        <span className="font-medium text-zinc-400">{firstName}</span>
        {" at "}
        <a
          href={`tel:${phone.replace(/\s/g, "")}`}
          className="font-medium text-zinc-400 underline decoration-zinc-500 underline-offset-2 hover:text-zinc-300"
        >
          {phone}
        </a>
      </p>
    </div>
  );
}
