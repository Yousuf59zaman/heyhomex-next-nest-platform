"use client";

import { ImagePlus, MessageCircle, Send, SmilePlus, X } from "lucide-react";
import { FormEvent, useRef, useState } from "react";

const emojis = ["😊", "😂", "😍", "😭", "😎", "🤔", "👍", "👏", "🙏", "❤️", "💯", "🔥", "✨", "🎉", "⭐", "💬", "📷", "🏠"];

const emptyForm = { name: "", subject: "", email: "", message: "" };

export function FeedbackWidget() {
  const [open, setOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [images, setImages] = useState<string[]>([]);
  const [error, setError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  const close = () => {
    setOpen(false);
    setSubmitted(false);
    setForm(emptyForm);
    setImages([]);
    setEmojiOpen(false);
    setError("");
  };

  const readFiles = async (files: FileList | null) => {
    if (!files) return;
    const room = 5 - images.length;
    const selected = Array.from(files).slice(0, room);
    if (selected.some((file) => !file.type.startsWith("image/"))) {
      setError("Only PNG, JPEG, WebP, or GIF images are supported.");
      return;
    }
    if (selected.some((file) => file.size > 700 * 1024)) {
      setError("Each image must be 700 KB or smaller.");
      return;
    }
    const values = await Promise.all(
      selected.map(
        (file) =>
          new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () =>
              typeof reader.result === "string"
                ? resolve(reader.result)
                : reject(new Error("Image could not be read."));
            reader.onerror = () => reject(new Error("Image could not be read."));
            reader.readAsDataURL(file);
          }),
      ),
    );
    setImages((current) => [...current, ...values]);
    setError("");
    if (fileInput.current) fileInput.current.value = "";
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const response = await fetch("/api/backend/feedback", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...form, images }),
      });
      if (!response.ok) {
        const payload = (await response.json()) as { message?: string | string[] };
        throw new Error(
          Array.isArray(payload.message)
            ? payload.message.join(" ")
            : (payload.message ?? "Feedback could not be sent."),
        );
      }
      setSubmitted(true);
      setForm(emptyForm);
      setImages([]);
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Feedback could not be sent.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-[65] flex flex-col items-end gap-3">
      {open ? (
        <section className="w-[min(340px,calc(100vw-32px))] overflow-hidden rounded-2xl bg-white shadow-2xl" aria-label="Feedback form">
          <header className="relative bg-[#ff6666] px-5 py-5 text-center text-white">
            <button type="button" onClick={close} className="absolute right-3 top-3 rounded-lg p-1 text-white/80 hover:bg-white/10" aria-label="Close feedback form"><X className="size-4" /></button>
            <MessageCircle className="mx-auto size-9" />
            <h2 className="mt-2 text-base font-bold">We would love your feedback 💬</h2>
          </header>
          {submitted ? (
            <div className="grid place-items-center px-5 py-8 text-center"><div className="grid size-12 place-items-center rounded-full bg-emerald-100 text-emerald-700"><Send className="size-5" /></div><p className="mt-3 font-bold">Message sent!</p><p className="mt-1 text-xs text-[#7b8793]">Thanks for reaching out. We will review your feedback.</p><button type="button" onClick={close} className="mt-4 text-xs font-bold text-[#ff6666]">Close</button></div>
          ) : (
            <form onSubmit={(event) => void submit(event)} className="space-y-3 p-4">
              <WidgetInput label="Name" type="text" value={form.name} onChange={(value) => setForm((current) => ({ ...current, name: value }))} />
              <WidgetInput label="Subject" type="text" value={form.subject} onChange={(value) => setForm((current) => ({ ...current, subject: value }))} />
              <WidgetInput label="Email address" type="email" value={form.email} onChange={(value) => setForm((current) => ({ ...current, email: value }))} />
              <label className="block text-xs font-semibold text-[#596673]">How can we help?<textarea rows={3} required value={form.message} onChange={(event) => setForm((current) => ({ ...current, message: event.target.value }))} className="mt-1 w-full resize-none rounded-t-lg border border-[#dfe4e8] px-3 py-2 outline-none focus:border-[#ff6666]" /></label>
              <div className="relative -mt-3 flex items-center gap-1 rounded-b-lg border border-t-0 border-[#dfe4e8] bg-[#f8fafb] px-2 py-1.5">
                <button type="button" onClick={() => fileInput.current?.click()} className="rounded-lg p-1.5 text-[#7b8793] hover:bg-white hover:text-[#ff6666]" aria-label="Attach images"><ImagePlus className="size-4" /></button>
                <input ref={fileInput} type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple className="sr-only" onChange={(event) => void readFiles(event.target.files)} />
                <button type="button" onClick={() => setEmojiOpen((value) => !value)} className="rounded-lg p-1.5 text-[#7b8793] hover:bg-white hover:text-[#ff6666]" aria-label="Add emoji"><SmilePlus className="size-4" /></button>
                {images.length ? <span className="ml-auto text-[10px] text-[#7b8793]">{images.length} image{images.length > 1 ? "s" : ""}</span> : null}
                {emojiOpen ? <div className="absolute bottom-full left-8 mb-2 grid w-48 grid-cols-6 gap-1 rounded-xl border border-[#dfe4e8] bg-white p-2 shadow-xl">{emojis.map((emoji) => <button key={emoji} type="button" onClick={() => { setForm((current) => ({ ...current, message: `${current.message}${emoji}` })); setEmojiOpen(false); }} className="rounded p-1 hover:bg-[#f3f4f6]" aria-label={`Insert ${emoji}`}>{emoji}</button>)}</div> : null}
              </div>
              {images.length ? <div className="flex flex-wrap gap-2">{images.map((image, index) => <div key={`${image.slice(0, 30)}-${index}`} className="relative"><div role="img" aria-label={`Feedback attachment ${index + 1}`} className="size-12 rounded-lg border border-[#dfe4e8] bg-cover bg-center" style={{ backgroundImage: `url(${JSON.stringify(image)})` }} /><button type="button" onClick={() => setImages((current) => current.filter((_, imageIndex) => imageIndex !== index))} className="absolute -right-1 -top-1 grid size-4 place-items-center rounded-full bg-red-600 text-white" aria-label={`Remove feedback attachment ${index + 1}`}><X className="size-2.5" /></button></div>)}</div> : null}
              {error ? <p role="alert" className="text-xs text-red-600">{error}</p> : null}
              <button type="submit" disabled={submitting} className="w-full rounded-xl bg-[#ff6666] py-2.5 text-xs font-bold text-white disabled:opacity-50">{submitting ? "Sending…" : "Send a message"}</button>
            </form>
          )}
        </section>
      ) : null}
      <button type="button" onClick={() => setOpen((value) => !value)} className="grid size-12 place-items-center rounded-full bg-[#ff6666] text-white shadow-lg transition hover:scale-105" aria-label="Feedback">{open ? <X className="size-5" /> : <MessageCircle className="size-5" />}</button>
    </div>
  );
}

function WidgetInput({ label, type, value, onChange }: { label: string; type: string; value: string; onChange: (value: string) => void }) {
  return <label className="block text-xs font-semibold text-[#596673]">{label}<input type={type} required value={value} onChange={(event) => onChange(event.target.value)} className="mt-1 w-full rounded-lg border border-[#dfe4e8] px-3 py-2 outline-none focus:border-[#ff6666]" /></label>;
}
