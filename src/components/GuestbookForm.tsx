"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";

const NAME_MAX_LENGTH = 40;
const MESSAGE_MAX_LENGTH = 200;

export function GuestbookForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<"idle" | "submitting" | "success" | "error">(
    "idle",
  );
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("submitting");
    setError(null);

    try {
      const res = await fetch("/api/entries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, message }),
      });

      const data = await res.json();

      if (!res.ok) {
        setStatus("error");
        setError(data.error ?? "Something went wrong. Please try again.");
        return;
      }

      setStatus("success");
      setName("");
      setMessage("");
      router.refresh();
    } catch {
      setStatus("error");
      setError("Network error. Please try again.");
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="w-full max-w-md flex flex-col gap-3 rounded-xl border border-white/10 bg-white/5 p-5"
    >
      <div className="flex flex-col gap-1">
        <label htmlFor="name" className="text-xs uppercase tracking-wide text-[#a8a4b0]">
          Name (optional)
        </label>
        <input
          id="name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={NAME_MAX_LENGTH}
          placeholder="Anonymous"
          className="rounded-md border border-white/10 bg-black/30 px-3 py-2 text-sm outline-none focus:border-white/30"
        />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="message" className="text-xs uppercase tracking-wide text-[#a8a4b0]">
          Leave a mark
        </label>
        <textarea
          id="message"
          required
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          maxLength={MESSAGE_MAX_LENGTH}
          rows={3}
          placeholder="Say something..."
          className="resize-none rounded-md border border-white/10 bg-black/30 px-3 py-2 text-sm outline-none focus:border-white/30"
        />
        <span className="self-end text-xs text-[#6f6b78]">
          {message.length}/{MESSAGE_MAX_LENGTH}
        </span>
      </div>

      <button
        type="submit"
        disabled={status === "submitting" || message.trim().length === 0}
        className="rounded-md bg-[#E4572E] px-4 py-2 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-40"
      >
        {status === "submitting" ? "Weaving your thread..." : "Add my thread"}
      </button>

      {status === "error" && error && (
        <p className="text-sm text-[#EF6F6C]" role="alert">
          {error}
        </p>
      )}
      {status === "success" && (
        <p className="text-sm text-[#2DC08E]" role="status">
          Thanks — your thread has been woven into the canvas.
        </p>
      )}
    </form>
  );
}
