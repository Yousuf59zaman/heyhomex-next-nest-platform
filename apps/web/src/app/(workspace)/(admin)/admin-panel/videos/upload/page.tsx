import Link from "next/link";
import { ExternalLink, ShieldCheck, UploadCloud } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/admin-page-header";

export default function AdminVideoUploadPage() {
  const uploaderUrl = process.env.NEXT_PUBLIC_VIDEO_UPLOAD_URL?.trim();

  return (
    <div className="mx-auto max-w-[1280px] space-y-6">
      <AdminPageHeader
        eyebrow="Video library"
        title="Secure video upload"
        description="Send source media to the configured transcoding service, then register the playback URL and metadata in the managed video library."
        icon={UploadCloud}
        action={
          <Link
            href="/admin-panel/videos"
            className="inline-flex h-11 items-center rounded-xl bg-[#7b61ff] px-4 text-sm font-bold text-white"
          >
            Back to videos
          </Link>
        }
      />

      {uploaderUrl ? (
        <section className="overflow-hidden rounded-3xl border border-[#dfe4e8] bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e7eaed] px-5 py-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-[#34414b]">
              <ShieldCheck className="size-4 text-emerald-600" /> Authenticated
              uploader connection
            </p>
            <a
              href={uploaderUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-sm font-semibold text-[#6d52f5]"
            >
              Open separately <ExternalLink className="size-4" />
            </a>
          </div>
          <iframe
            title="Video transcoding uploader"
            src={uploaderUrl}
            className="h-[72vh] min-h-[620px] w-full border-0"
            sandbox="allow-forms allow-modals allow-popups allow-same-origin allow-scripts"
            referrerPolicy="no-referrer"
          />
        </section>
      ) : (
        <section className="rounded-3xl border border-dashed border-[#cfd6dc] bg-white px-6 py-16 text-center shadow-sm">
          <span className="mx-auto grid size-16 place-items-center rounded-2xl bg-[#f0edff] text-[#6d52f5]">
            <UploadCloud className="size-8" />
          </span>
          <h2 className="mt-5 text-2xl font-bold text-[#222a30]">
            Uploader connection is ready to configure
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-[#687681]">
            Set <code>NEXT_PUBLIC_VIDEO_UPLOAD_URL</code> to your protected HLS
            transcoding uploader. Reviewer credentials are never placed in the
            iframe URL; use the uploader&apos;s own secure session instead.
          </p>
          <Link
            href="/admin-panel/videos"
            className="mt-6 inline-flex h-11 items-center rounded-xl bg-[#1d1f23] px-5 text-sm font-bold text-white"
          >
            Add an existing playback URL
          </Link>
        </section>
      )}
    </div>
  );
}
