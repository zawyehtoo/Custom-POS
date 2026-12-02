export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-6 p-4">
      <p className="text-xl font-semibold tracking-tight">RetailPOS</p>
      <div className="w-full max-w-md">{children}</div>
    </main>
  );
}
