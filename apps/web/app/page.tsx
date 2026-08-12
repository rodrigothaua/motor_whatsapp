import Link from "next/link";

export default function Home() {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Motor de Reengajamento</h1>
      <p className="text-zinc-600 dark:text-zinc-400">
        Gerencie serviços, acompanhe clientes elegíveis para reengajamento e monitore a
        conexão com o WhatsApp.
      </p>
      <Link href="/services" className="text-sm font-medium underline">
        Ir para Serviços →
      </Link>
    </div>
  );
}
