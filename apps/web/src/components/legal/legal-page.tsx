import Image from "next/image";
import Link from "next/link";

export interface LegalPageSection {
  title: string;
  paragraphs?: string[];
  items?: string[];
  afterItemsParagraphs?: string[];
  contactEmail?: string;
}

export function LegalPage({
  title,
  description,
  effectiveDate,
  introduction,
  sections,
}: {
  title: string;
  description: string;
  effectiveDate: string;
  introduction: string[];
  sections: LegalPageSection[];
}) {
  return (
    <main className="min-h-screen bg-gray-100">
      <section
        aria-labelledby="legal-page-title"
        className="overflow-hidden bg-[#121a22]"
      >
        <div className="border-b border-[#e5e7eb] bg-white">
          <div className="mx-auto flex h-16 max-w-[1536px] items-center justify-center px-6 sm:h-20 lg:px-16">
            <Link
              href="/"
              aria-label="Go to the heyhomex home page"
              className="inline-flex items-center"
            >
              <Image
                src="/svg/dashboard/home_logo.svg"
                alt="heyhomex"
                width={40}
                height={40}
                className="size-10 object-contain"
                priority
              />
            </Link>
          </div>
        </div>

        <div className="relative isolate flex min-h-[17.5rem] items-center justify-center sm:min-h-[21rem] lg:min-h-96">
          <Image
            src="/images/home/background.png"
            alt=""
            fill
            sizes="100vw"
            className="object-cover object-center"
            priority
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#121a22]/50 via-[#121a22]/60 to-[#121a22]/75" />
          <div className="relative z-10 mx-auto w-full max-w-[1536px] px-6 py-16 text-center text-white lg:px-16">
            <h1
              id="legal-page-title"
              className="text-4xl font-bold leading-tight drop-shadow-sm sm:text-5xl lg:text-6xl"
            >
              {title}
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-base leading-6 text-white/90 sm:text-lg sm:leading-7">
              {description}
            </p>
          </div>
        </div>
      </section>

      <article className="mx-auto max-w-[1536px] px-6 py-12 text-[#374151] lg:px-16">
        <div className="mb-8">
          <p className="text-base leading-6">
            <strong className="font-bold text-[#111827]">
              Effective Date:
            </strong>{" "}
            {effectiveDate}
          </p>
          {introduction.map((paragraph, index) => (
            <p
              key={paragraph}
              className={`${index === 0 ? "mt-4" : "mt-2"} text-base leading-6`}
            >
              {paragraph}
            </p>
          ))}
        </div>

        <div className="space-y-8">
          {sections.map((section) => (
            <section key={section.title}>
              <h2 className="text-xl font-bold leading-7 text-[#111827]">
                {section.title}
              </h2>
              {section.paragraphs?.map((paragraph, index) => (
                <p
                  key={paragraph}
                  className={`${index === 0 ? "mt-3" : "mt-2"} text-base leading-6`}
                >
                  {paragraph}
                </p>
              ))}
              {section.items ? (
                <ul className="mt-3 list-disc space-y-2 pl-6 text-base leading-6">
                  {section.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              ) : null}
              {section.afterItemsParagraphs?.map((paragraph) => (
                <p key={paragraph} className="mt-3 text-base leading-6">
                  {paragraph}
                </p>
              ))}
              {section.contactEmail ? (
                <p className="mt-2 text-base leading-6">
                  Email:{" "}
                  <a
                    className="text-blue-700 underline hover:text-blue-800"
                    href={`mailto:${section.contactEmail}`}
                  >
                    {section.contactEmail}
                  </a>
                </p>
              ) : null}
            </section>
          ))}
        </div>
      </article>
    </main>
  );
}
