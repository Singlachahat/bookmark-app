import { AuthButton } from "@/components/AuthButton";
import { BookmarkApp } from "@/components/BookmarkApp";
import { createClient } from "@/lib/supabase/server";

export default async function Home() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <div className="min-h-screen bg-radial from-zinc-900 via-zinc-950 to-black">
      <main className="mx-auto w-full max-w-3xl px-6 py-14">
        <div className="rounded-3xl border border-zinc-800 bg-zinc-950/60 p-6 shadow-lg shadow-black/30 backdrop-blur sm:p-10">
          <header className="relative flex items-center justify-center py-2">
            <h1 className="text-xl font-semibold tracking-tight text-zinc-50 sm:text-2xl">
              Smart Bookmark App
            </h1>
            {user ? (
              <div className="absolute right-0 top-1/2 -translate-y-1/2">
                <AuthButton initialUser={user} />
              </div>
            ) : null}
          </header>

          {!user ? (
            <section className="mt-14 text-center">
              <div className="mt-6 flex justify-center">
                <AuthButton initialUser={user} />
              </div>
            </section>
          ) : (
            <BookmarkApp userId={user.id} />
          )}
        </div>
      </main>
    </div>
  );
}
