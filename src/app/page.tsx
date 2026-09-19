import { getArtworkSnapshot } from "@/lib/artworkCache";
import { GuestbookForm } from "@/components/GuestbookForm";

export const dynamic = "force-dynamic";

export default async function Home() {
  const { svg, contributorCount } = await getArtworkSnapshot();

  return (
    <main className="flex-1 flex flex-col items-center gap-10 px-4 py-10 sm:py-16 bg-[#0b0b12] text-[#ece9e4] min-h-full">
      <header className="text-center max-w-2xl">
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">
          Collective Canvas Guestbook
        </h1>
        <p className="mt-3 text-sm sm:text-base text-[#a8a4b0]">
          Every visitor leaves a mark. Together they weave one shared,
          continuously evolving artwork — rendered fresh from everyone&apos;s
          contribution, not a list of comments.
        </p>
      </header>

      <div
        className="w-full max-w-5xl rounded-2xl overflow-hidden shadow-2xl shadow-black/40 border border-white/10"
        // The SVG string comes from our own deterministic renderer
        // (src/lib/artwork.ts), not user-supplied HTML.
        dangerouslySetInnerHTML={{ __html: svg }}
      />

      <p className="text-sm text-[#a8a4b0]">
        Woven by{" "}
        <span className="font-medium text-[#ece9e4]">
          {contributorCount.toLocaleString()}
        </span>{" "}
        {contributorCount === 1 ? "contributor" : "contributors"}
      </p>

      <GuestbookForm />

      <footer className="mt-4 text-xs text-[#6f6b78]">
        Hover any thread to see who left it.
      </footer>
    </main>
  );
}
