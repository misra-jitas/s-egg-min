import Link from "next/link";
import { getSessionUser } from "@/lib/auth/session";
import { homeCopy } from "@/lib/auth/copy";
import { Nav } from "@/components/Nav";

export default async function HomePage() {
  const user = await getSessionUser();
  return (
    <section id="home" className="min-h-screen flex flex-col">
      <Nav user={user} active="none" />
      <main className="flex-1 flex items-center justify-center px-6">
        <div className="max-w-xl text-center">
          <h1 className="text-4xl font-semibold tracking-tight">{homeCopy.hero.title}</h1>
          <p className="mt-4 text-slate-600">{homeCopy.hero.body}</p>
          <Link
            href={user ? "/notes" : "/sign-in"}
            className="mt-8 inline-block rounded-md bg-slate-900 text-white px-5 py-2.5"
          >
            {homeCopy.hero.cta}
          </Link>
        </div>
      </main>
      <footer className="border-t border-slate-200 px-6 py-4 text-xs text-slate-500 text-center">
        {homeCopy.footer}
      </footer>
    </section>
  );
}
