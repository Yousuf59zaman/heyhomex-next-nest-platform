import { MessageSquare } from "lucide-react";

export default function AgentMessagesPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <p className="section-eyebrow">Client communication</p>
        <h1 className="mt-1 text-3xl font-bold">Messages</h1>
      </div>
      <section className="rounded-3xl border border-[#e1e6ea] bg-white p-8 text-center shadow-sm sm:p-12">
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-[#eef2f4] text-[#73808b]">
          <MessageSquare className="size-8" />
        </span>
        <h2 className="mt-5 text-xl font-bold">Messages Coming Soon</h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#6c7985]">
          The messaging feature will be available soon. You&apos;ll be able to
          communicate with your leads and clients directly from here.
        </p>
      </section>
    </div>
  );
}
