import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  BadgeCheck,
  Building2,
  IdCard,
  UserRound,
} from "lucide-react";
import { AgentContactButton } from "./agent-contact-button";
import { AgentListings } from "./agent-listings";
import { AgentPhotoGallery, AgentVideoGallery } from "./agent-media-gallery";
import type { PropertyItem } from "@/types/property";
import type { AgentDetailItem } from "@/types/workspace";

export function AgentDetails({
  agent,
  properties,
  persona,
  backHref,
  backLabel = "Back to agent search",
  hasActiveSubscription,
  previewMode = false,
}: {
  agent: AgentDetailItem;
  properties: PropertyItem[];
  persona: string;
  backHref: string;
  backLabel?: string;
  hasActiveSubscription: boolean;
  previewMode?: boolean;
}) {
  return (
    <div className="mx-auto flex max-w-[1500px] flex-col gap-6">
      <Link href={backHref} className="back-link w-fit">
        <ArrowLeft className="size-4" /> {backLabel}
      </Link>

      <section className="overflow-hidden rounded-2xl border border-[#e0dfdc] bg-white">
        <div className="relative h-48 overflow-hidden bg-gradient-to-r from-[#dce4e9] via-[#eef1f3] to-[#d9e2e7]">
          {agent.cover_pic ? (
            <Image
              src={agent.cover_pic}
              alt={`${agent.name} cover`}
              fill
              sizes="100vw"
              className="object-cover"
              priority
            />
          ) : null}
        </div>

        <div className="relative px-4 pb-6 sm:px-6">
          <div className="flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
            <div className="min-w-0 max-w-4xl">
              <div className="relative -mt-14 mb-4 grid size-28 place-items-center overflow-hidden rounded-full border-4 border-white bg-[#eef1f3] shadow-lg sm:-mt-16 sm:size-32">
                {agent.profile_pic ? (
                  <Image
                    src={agent.profile_pic}
                    alt={agent.name}
                    fill
                    sizes="128px"
                    className="object-cover"
                    priority
                  />
                ) : (
                  <UserRound className="size-14 text-[#96a2ac]" />
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-semibold text-[#121a22]">
                  {agent.name}
                </h1>
                {agent.subscription_status ? (
                  <BadgeCheck
                    className="size-6 fill-[#18222c] text-white"
                    aria-label="Premium agent"
                  />
                ) : null}
              </div>
              <p className="mt-1 text-base capitalize text-[#283849]">
                {agent.agent_type || "Agent"}
              </p>

              <p className="mt-4 max-w-3xl whitespace-pre-line text-sm leading-7 text-[#435260]">
                {agent.bio || "Bio coming soon."}
              </p>

              <div className="mt-4 flex flex-wrap gap-3 text-xs text-[#607180]">
                {agent.license_number ? (
                  <span className="inline-flex items-center gap-2 rounded-full bg-[#f3f5f6] px-3 py-2">
                    <IdCard className="size-4" /> License {agent.license_number}
                  </span>
                ) : null}
                <span className="inline-flex items-center gap-2 rounded-full bg-[#f3f5f6] px-3 py-2">
                  <Building2 className="size-4" /> {agent.property_count} active
                  listings
                </span>
              </div>

              <div className="mt-5">
                <AgentPhotoGallery
                  agentName={agent.name}
                  pictures={agent.other_pic}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 md:pt-5">
              {agent.subscription_status ? (
                <span className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[#18222c] px-5 py-2 text-sm font-bold text-white">
                  <BadgeCheck className="size-4" /> Premium
                </span>
              ) : null}
              {!previewMode ? (
                <AgentContactButton
                  agentId={agent.id}
                  agentName={agent.name}
                  persona={persona}
                  hasActiveSubscription={hasActiveSubscription}
                />
              ) : null}
            </div>
          </div>
        </div>
      </section>

      <AgentVideoGallery videos={agent.profile_video} />
      <AgentListings
        properties={properties}
        basePath={previewMode ? "/agent" : `/${persona}`}
        allowFavorite={!previewMode}
      />
    </div>
  );
}
