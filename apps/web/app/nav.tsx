import Link from "next/link";

const NAV_ITEMS = [
  { href: "/services", label: "Serviços" },
  { href: "/customers", label: "Clientes" },
  { href: "/whatsapp", label: "WhatsApp" },
  { href: "/import", label: "Importar CSV" },
] as const;

export function Nav() {
  return (
    <header className="border-b border-black/10 dark:border-white/10">
      <div className="mx-auto flex max-w-5xl items-center gap-6 px-6 py-4">
        <Link href="/" className="font-semibold">
          Motor de Reengajamento
        </Link>
        <nav className="flex gap-4 text-sm">
          {NAV_ITEMS.map((item) => (
            <Link key={item.href} href={item.href} className="hover:underline">
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
