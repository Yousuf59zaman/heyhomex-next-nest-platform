"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Camera,
  Eye,
  ImagePlus,
  LoaderCircle,
  LockKeyhole,
  Trash2,
  Upload,
  UserRound,
  Video,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import type {
  ProfessionItem,
  ProfileItem,
  ProfileResponse,
} from "@/types/workspace";

interface ProfileFormState {
  firstName: string;
  lastName: string;
  countryCode: string;
  phone: string;
  city: string;
  profession: string;
  licenseNumber: string;
  brokerId: string;
  zipCode: string;
  extension: string;
  about: string;
}

interface PendingMedia {
  name: string;
  url: string;
}

const nationalPhone = (phone: string | null, countryCode: string) => {
  const digits = (phone ?? "").replace(/\D/g, "");
  const countryDigits = countryCode.replace(/\D/g, "");
  if (
    countryDigits &&
    digits.startsWith(countryDigits) &&
    digits.length > countryDigits.length + 5
  ) {
    return digits.slice(countryDigits.length);
  }
  return digits;
};

const formFromProfile = (profile: ProfileItem): ProfileFormState => {
  const countryCode = profile.ccode || "+1";
  return {
    firstName: profile.user_info.first_name,
    lastName: profile.user_info.last_name,
    countryCode,
    phone: nationalPhone(profile.user_info.mobile, countryCode),
    city: profile.user_info.pre_city ?? "",
    profession: profile.user_info.occupation ?? "",
    licenseNumber: profile.user_info.license_number ?? "",
    brokerId: profile.user_info.broker_id ?? "",
    zipCode: profile.user_info.zip_code ?? "",
    extension: profile.user_info.extension ?? "",
    about: profile.user_info.about ?? "",
  };
};

const inputClass =
  "mt-2 h-12 w-full rounded-xl border border-[#cfd8df] bg-white px-4 text-sm text-[#121a22] outline-none transition focus:border-[#18222c] focus:ring-2 focus:ring-[#18222c]/10 disabled:cursor-not-allowed disabled:bg-[#f2f4f5]";

const fileToDataUrl = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`Unable to read ${file.name}.`));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(file);
  });

const responseMessage = (payload: unknown, fallback: string) => {
  if (!payload || typeof payload !== "object") return fallback;
  const message = "message" in payload ? payload.message : undefined;
  if (Array.isArray(message)) return message.join(" ");
  return typeof message === "string" ? message : fallback;
};

export function ProfileSettings({
  initialProfile,
  professions,
  profilePreviewHref,
}: {
  initialProfile: ProfileItem;
  professions: ProfessionItem[];
  profilePreviewHref?: string;
}) {
  const router = useRouter();
  const [profile, setProfile] = useState(initialProfile);
  const [values, setValues] = useState(() => formFromProfile(initialProfile));
  const [stagedPhoto, setStagedPhoto] = useState<string | null | undefined>();
  const [stagedCover, setStagedCover] = useState<string | null | undefined>();
  const [pendingPhotos, setPendingPhotos] = useState<PendingMedia[]>([]);
  const [pendingVideos, setPendingVideos] = useState<PendingMedia[]>([]);
  const [busy, setBusy] = useState(false);
  const [deletingId, setDeletingId] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [passwordOpen, setPasswordOpen] = useState(false);

  const role = profile.current_user_type.id;
  const isAgent = role === "AGENT";
  const isAgentOrAdvertiser = isAgent || role === "ADVERTISER";
  const visiblePhoto =
    stagedPhoto === undefined ? profile.profile_pic : stagedPhoto;
  const visibleCover =
    stagedCover === undefined ? profile.cover_pic : stagedCover;
  const aboutHasEmail =
    /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(values.about);
  const aboutHasUrl = /https?:\/\/[^\s]+|www\.[^\s]+/i.test(values.about);
  const dirty =
    JSON.stringify(values) !== JSON.stringify(formFromProfile(profile)) ||
    stagedPhoto !== undefined ||
    stagedCover !== undefined ||
    pendingPhotos.length > 0 ||
    pendingVideos.length > 0;
  const professionMatch = useMemo(
    () =>
      professions.find(
        (item) => item.name.toLowerCase() === values.profession.toLowerCase(),
      ),
    [professions, values.profession],
  );

  const update = (field: keyof ProfileFormState, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setError("");
    setSuccess("");
  };

  const stageImage = async (
    file: File | undefined,
    target: "photo" | "cover" | "gallery",
  ) => {
    if (!file) return;
    if (!/^image\/(?:png|jpeg|jpg|webp)$/.test(file.type)) {
      setError("Please choose a PNG, JPG, or WEBP image.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Each profile image must be 5 MB or smaller.");
      return;
    }
    try {
      const url = await fileToDataUrl(file);
      if (target === "photo") setStagedPhoto(url);
      if (target === "cover") setStagedCover(url);
      if (target === "gallery") {
        setPendingPhotos((current) => [...current, { name: file.name, url }]);
      }
      setError("");
      setSuccess("");
    } catch (fileError) {
      setError(fileError instanceof Error ? fileError.message : "Unable to read image.");
    }
  };

  const stageGallery = async (files: FileList | null) => {
    if (!files) return;
    const remaining = Math.max(
      0,
      8 - profile.other_pic.length - pendingPhotos.length,
    );
    if (files.length > remaining) {
      setError(`You can add ${remaining} more gallery image${remaining === 1 ? "" : "s"}.`);
      return;
    }
    for (const file of Array.from(files)) await stageImage(file, "gallery");
  };

  const stageVideos = async (files: FileList | null) => {
    if (!files) return;
    const remaining = Math.max(
      0,
      3 - profile.profile_video.length - pendingVideos.length,
    );
    if (files.length > remaining) {
      setError(`You can add ${remaining} more profile video${remaining === 1 ? "" : "s"}.`);
      return;
    }
    const next: PendingMedia[] = [];
    for (const file of Array.from(files)) {
      if (file.type !== "video/mp4") {
        setError(`${file.name} is not an MP4 video.`);
        return;
      }
      if (file.size > 18 * 1024 * 1024) {
        setError("Each reviewer-mode video must be 18 MB or smaller.");
        return;
      }
      next.push({ name: file.name, url: await fileToDataUrl(file) });
    }
    setPendingVideos((current) => [...current, ...next]);
    setError("");
    setSuccess("");
  };

  const save = async () => {
    if (!values.firstName.trim() || !values.lastName.trim()) {
      setError("First name and last name are required.");
      return;
    }
    if (values.phone && !/^[0-9]{6,18}$/.test(values.phone)) {
      setError("Phone number must contain 6 to 18 digits.");
      return;
    }
    if (values.extension && !/^[0-9]{1,10}$/.test(values.extension)) {
      setError("Extension must contain digits only.");
      return;
    }
    if (aboutHasEmail || aboutHasUrl) {
      setError("Email addresses and URLs are not allowed in the bio.");
      return;
    }
    setBusy(true);
    setError("");
    setSuccess("");
    const payload: Record<string, unknown> = {
      first_name: values.firstName,
      last_name: values.lastName,
      mobile: values.phone || null,
      ccode: values.countryCode || null,
      pre_city: values.city || null,
      zip_code: values.zipCode || null,
      license_number: values.licenseNumber || null,
      broker_id: values.brokerId || null,
      extension: values.extension || null,
      ...(professionMatch
        ? { profession_id: professionMatch.id }
        : { occupation: values.profession || null }),
      ...(isAgent && { about: values.about || null }),
      ...(stagedPhoto !== undefined && { profile_pic: stagedPhoto }),
      ...(isAgent && stagedCover !== undefined && { cover_pic: stagedCover }),
      ...(isAgent && pendingPhotos.length > 0 && {
        other_pic: pendingPhotos.map((item) => item.url),
      }),
      ...(isAgent && pendingVideos.length > 0 && {
        profile_video: pendingVideos.map((item) => item.url),
      }),
    };
    try {
      const response = await fetch("/api/backend/v1/profile/update", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = (await response.json().catch(() => null)) as
        | ProfileResponse
        | null;
      if (!response.ok || !result?.data) {
        throw new Error(responseMessage(result, "Unable to save profile."));
      }
      setProfile(result.data);
      setValues(formFromProfile(result.data));
      setStagedPhoto(undefined);
      setStagedCover(undefined);
      setPendingPhotos([]);
      setPendingVideos([]);
      setSuccess(result.message ?? "Profile updated successfully.");
      router.refresh();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Unable to save profile.");
    } finally {
      setBusy(false);
    }
  };

  const cancel = () => {
    setValues(formFromProfile(profile));
    setStagedPhoto(undefined);
    setStagedCover(undefined);
    setPendingPhotos([]);
    setPendingVideos([]);
    setError("");
    setSuccess("");
  };

  const deleteMedia = async (id: string) => {
    setDeletingId(id);
    setError("");
    setSuccess("");
    try {
      const response = await fetch(
        `/api/backend/v1/profile/media-delete/${encodeURIComponent(id)}`,
        { method: "DELETE" },
      );
      const result = (await response.json().catch(() => null)) as {
        message?: string | string[];
        data?: {
          other_pic: ProfileItem["other_pic"];
          profile_video: ProfileItem["profile_video"];
        };
      } | null;
      if (!response.ok || !result?.data) {
        throw new Error(responseMessage(result, "Unable to delete profile media."));
      }
      setProfile((current) => ({ ...current, ...result.data }));
      setSuccess("Profile media deleted successfully.");
      router.refresh();
    } catch (deleteError) {
      setError(
        deleteError instanceof Error
          ? deleteError.message
          : "Unable to delete profile media.",
      );
    } finally {
      setDeletingId("");
    }
  };

  return (
    <section className="rounded-3xl border border-[#dce3e8] bg-white p-5 shadow-sm sm:p-7">
      <div className="max-w-3xl space-y-7">
        <div>
          <p className="section-eyebrow">Personal information</p>
          <h2 className="mt-1 text-2xl font-bold">Profile settings</h2>
          <p className="mt-2 text-sm leading-6 text-[#74818d]">
            Update the information shown across your HeyHomex workspace and public profile.
          </p>
        </div>

        <div>
          <label className="text-sm font-bold">Profile photo</label>
          <div className="mt-3 flex flex-col gap-4 rounded-2xl border border-[#e1e6ea] p-4 sm:flex-row sm:items-center">
            <div className="grid size-28 shrink-0 place-items-center overflow-hidden rounded-2xl bg-[#eef2f4]">
              {visiblePhoto ? (
                <Image
                  src={visiblePhoto}
                  alt="Profile preview"
                  width={112}
                  height={112}
                  unoptimized
                  className="size-28 object-cover"
                />
              ) : (
                <UserRound className="size-10 text-[#657480]" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-bold">Upload your photo</p>
              <p className="mt-1 text-xs leading-5 text-[#74818d]">
                PNG, JPG, or WEBP up to 5 MB. A square 800×800 image works best.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#18222c] px-4 py-2.5 text-sm font-bold text-white">
                  <Camera className="size-4" /> Choose image
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="sr-only"
                    onChange={(event) => void stageImage(event.target.files?.[0], "photo")}
                  />
                </label>
                {visiblePhoto ? (
                  <button
                    type="button"
                    className="rounded-xl border border-red-200 px-4 py-2.5 text-sm font-bold text-red-700"
                    onClick={() => setStagedPhoto(null)}
                  >
                    Remove image
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="First name" required>
            <input
              aria-label="First name"
              value={values.firstName}
              onChange={(event) => update("firstName", event.target.value)}
              className={inputClass}
            />
          </Field>
          <Field label="Last name" required>
            <input
              aria-label="Last name"
              value={values.lastName}
              onChange={(event) => update("lastName", event.target.value)}
              className={inputClass}
            />
          </Field>
        </div>

        <Field label="Email">
          <input aria-label="Email" value={profile.email} disabled className={inputClass} />
        </Field>

        <div className="grid gap-5 sm:grid-cols-[130px_1fr]">
          <Field label="Country code">
            <input
              aria-label="Country code"
              value={values.countryCode}
              onChange={(event) => update("countryCode", event.target.value)}
              className={inputClass}
            />
          </Field>
          <Field label="Phone number">
            <input
              aria-label="Phone number"
              inputMode="numeric"
              value={values.phone}
              onChange={(event) => update("phone", event.target.value.replace(/\D/g, ""))}
              className={inputClass}
            />
          </Field>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Location">
            <input
              aria-label="Location"
              value={values.city}
              onChange={(event) => update("city", event.target.value)}
              placeholder="Enter city"
              className={inputClass}
            />
          </Field>
          <Field label="Role">
            <input
              aria-label="Role"
              value={profile.current_user_type.name}
              disabled
              className={inputClass}
            />
          </Field>
        </div>

        {isAgentOrAdvertiser ? (
          <div className="space-y-5 rounded-2xl border border-[#e1e6ea] p-4 sm:p-5">
            <h3 className="font-bold">Professional details</h3>
            <Field label="Profession">
              <input
                aria-label="Profession"
                list="profile-professions"
                value={values.profession}
                onChange={(event) => update("profession", event.target.value)}
                placeholder="Select or type your profession"
                className={inputClass}
              />
              <datalist id="profile-professions">
                {professions.map((item) => (
                  <option key={item.id} value={item.name} />
                ))}
              </datalist>
            </Field>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="License number">
                <input
                  aria-label="License number"
                  value={values.licenseNumber}
                  onChange={(event) => update("licenseNumber", event.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field label="Broker ID">
                <input
                  aria-label="Broker ID"
                  value={values.brokerId}
                  onChange={(event) => update("brokerId", event.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field label="Zip code">
                <input
                  aria-label="Zip code"
                  value={values.zipCode}
                  onChange={(event) => update("zipCode", event.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field label="Extension">
                <input
                  aria-label="Extension"
                  inputMode="numeric"
                  value={values.extension}
                  onChange={(event) => update("extension", event.target.value.replace(/\D/g, ""))}
                  className={inputClass}
                />
              </Field>
            </div>
          </div>
        ) : null}

        {isAgent ? (
          profile.premium_profile_access ? (
            <div className="space-y-6 rounded-2xl border border-[#e1e6ea] p-4 sm:p-5">
              <div>
                <h3 className="font-bold">Profile media and bio</h3>
                <p className="mt-1 text-xs leading-5 text-[#74818d]">
                  These items appear on your public agent profile.
                </p>
              </div>
              <div>
                <p className="text-sm font-bold">Other photos</p>
                <div className="mt-3 flex flex-wrap gap-3">
                  {profile.other_pic.map((item) => (
                    <MediaImage
                      key={item.id}
                      item={item}
                      deleting={deletingId === item.id}
                      onDelete={() => void deleteMedia(item.id)}
                    />
                  ))}
                  {pendingPhotos.map((item, index) => (
                    <div key={`${item.name}-${index}`} className="relative size-24 overflow-hidden rounded-xl border border-blue-300">
                      <Image src={item.url} alt={item.name} fill unoptimized className="object-cover" />
                      <button
                        type="button"
                        aria-label={`Remove staged photo ${item.name}`}
                        className="absolute right-1 top-1 grid size-7 place-items-center rounded-full bg-red-600 text-white"
                        onClick={() => setPendingPhotos((current) => current.filter((_, itemIndex) => itemIndex !== index))}
                      >
                        <X className="size-4" />
                      </button>
                    </div>
                  ))}
                </div>
                <label className="mt-3 inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#cfd8df] px-4 py-2.5 text-sm font-bold">
                  <ImagePlus className="size-4" /> Add photos
                  <input
                    type="file"
                    multiple
                    accept="image/png,image/jpeg,image/webp"
                    className="sr-only"
                    onChange={(event) => void stageGallery(event.target.files)}
                  />
                </label>
              </div>

              <div>
                <p className="text-sm font-bold">Profile videos</p>
                <div className="mt-3 space-y-2">
                  {profile.profile_video.map((item, index) => (
                    <MediaVideo
                      key={item.id}
                      item={item}
                      label={`Video ${index + 1}`}
                      deleting={deletingId === item.id}
                      onDelete={() => void deleteMedia(item.id)}
                    />
                  ))}
                  {pendingVideos.map((item, index) => (
                    <div key={`${item.name}-${index}`} className="flex items-center gap-3 rounded-xl border border-blue-200 bg-blue-50 p-3">
                      <Video className="size-5 shrink-0 text-blue-700" />
                      <span className="min-w-0 flex-1 truncate text-sm">{item.name}</span>
                      <button
                        type="button"
                        aria-label={`Remove staged video ${item.name}`}
                        className="rounded-lg p-2 text-red-700 hover:bg-red-50"
                        onClick={() => setPendingVideos((current) => current.filter((_, itemIndex) => itemIndex !== index))}
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  ))}
                </div>
                <label className="mt-3 inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#cfd8df] px-4 py-2.5 text-sm font-bold">
                  <Upload className="size-4" /> Add MP4 video
                  <input
                    type="file"
                    multiple
                    accept="video/mp4"
                    className="sr-only"
                    onChange={(event) => void stageVideos(event.target.files)}
                  />
                </label>
                <p className="mt-2 text-xs text-[#74818d]">Reviewer-mode uploads are limited to 18 MB each.</p>
              </div>

              <div>
                <p className="text-sm font-bold">Cover picture</p>
                {visibleCover ? (
                  <div className="relative mt-3 h-40 overflow-hidden rounded-2xl border border-[#e1e6ea]">
                    <Image src={visibleCover} alt="Cover preview" fill unoptimized className="object-cover" />
                    <button
                      type="button"
                      aria-label="Remove cover picture"
                      onClick={() => setStagedCover(null)}
                      className="absolute right-2 top-2 grid size-8 place-items-center rounded-full bg-red-600 text-white"
                    >
                      <X className="size-4" />
                    </button>
                  </div>
                ) : null}
                <label className="mt-3 inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#cfd8df] px-4 py-2.5 text-sm font-bold">
                  <ImagePlus className="size-4" /> {visibleCover ? "Change cover" : "Add cover"}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="sr-only"
                    onChange={(event) => void stageImage(event.target.files?.[0], "cover")}
                  />
                </label>
              </div>

              <Field label="About / bio">
                <textarea
                  aria-label="About / bio"
                  value={values.about}
                  rows={5}
                  maxLength={3000}
                  onChange={(event) => update("about", event.target.value)}
                  className={`${inputClass} h-auto min-h-32 py-3`}
                />
                {aboutHasEmail || aboutHasUrl ? (
                  <p className="mt-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800" role="alert">
                    Email addresses and URLs are not allowed in the bio.
                  </p>
                ) : null}
              </Field>
            </div>
          ) : (
            <div className="rounded-2xl border border-[#e1e6ea] bg-[#f7f8f9] p-8 text-center">
              <span className="mx-auto grid size-14 place-items-center rounded-full bg-white text-[#75828d]">
                <LockKeyhole className="size-6" />
              </span>
              <h3 className="mt-4 font-bold">Profile media and bio</h3>
              <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-[#74818d]">
                Activate an Agent plan to add gallery photos, profile videos, a cover picture, and a public bio.
              </p>
            </div>
          )
        ) : null}

        <div className="flex flex-col gap-3 border-t border-[#edf0f2] pt-6 sm:flex-row sm:flex-wrap">
          <button
            type="button"
            onClick={() => setPasswordOpen(true)}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#18222c] px-5 py-3 text-sm font-bold text-white"
          >
            <LockKeyhole className="size-4" /> Change password
          </button>
          {isAgent && profilePreviewHref && !dirty ? (
            <Link
              href={profilePreviewHref}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#18222c] px-5 py-3 text-sm font-bold text-[#18222c]"
            >
              <Eye className="size-4" /> Preview agent details
            </Link>
          ) : null}
        </div>

        {error ? <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700" role="alert">{error}</p> : null}
        {success ? <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800" role="status">{success}</p> : null}

        <div className="flex flex-col-reverse gap-3 sm:flex-row">
          <button
            type="button"
            onClick={cancel}
            disabled={busy || !dirty}
            className="rounded-xl border border-[#cfd8df] px-5 py-3 text-sm font-bold disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void save()}
            disabled={busy || !dirty}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#ed5c5c] px-5 py-3 text-sm font-bold text-white disabled:opacity-50"
          >
            {busy ? <LoaderCircle className="size-4 animate-spin" /> : null}
            {busy ? "Saving…" : "Save changes"}
          </button>
        </div>
      </div>

      {passwordOpen ? (
        <PasswordDialog
          onClose={() => setPasswordOpen(false)}
          onUpdated={(nextProfile, message) => {
            setProfile(nextProfile);
            setValues(formFromProfile(nextProfile));
            setPasswordOpen(false);
            setSuccess(message);
            router.refresh();
          }}
        />
      ) : null}
    </section>
  );
}

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block text-sm font-bold">
      {label} {required ? <span className="text-red-600">*</span> : null}
      {children}
    </label>
  );
}

function MediaImage({
  item,
  deleting,
  onDelete,
}: {
  item: ProfileItem["other_pic"][number];
  deleting: boolean;
  onDelete: () => void;
}) {
  return (
    <div className="relative size-24 overflow-hidden rounded-xl border border-[#dce3e8]">
      <Image src={item.url} alt="Agent gallery" fill unoptimized className="object-cover" />
      <button
        type="button"
        disabled={deleting}
        aria-label="Delete gallery photo"
        onClick={onDelete}
        className="absolute right-1 top-1 grid size-7 place-items-center rounded-full bg-red-600 text-white disabled:opacity-60"
      >
        {deleting ? <LoaderCircle className="size-4 animate-spin" /> : <X className="size-4" />}
      </button>
    </div>
  );
}

function MediaVideo({
  item,
  label,
  deleting,
  onDelete,
}: {
  item: ProfileItem["profile_video"][number];
  label: string;
  deleting: boolean;
  onDelete: () => void;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-[#e1e6ea] bg-[#f7f8f9] p-3">
      <Video className="size-5 shrink-0 text-[#657480]" />
      <a href={item.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate text-sm font-semibold text-blue-700 underline">
        {label}
      </a>
      <button
        type="button"
        disabled={deleting}
        aria-label={`Delete ${label}`}
        onClick={onDelete}
        className="rounded-lg p-2 text-red-700 hover:bg-red-50 disabled:opacity-60"
      >
        {deleting ? <LoaderCircle className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
      </button>
    </div>
  );
}

function PasswordDialog({
  onClose,
  onUpdated,
}: {
  onClose: () => void;
  onUpdated: (profile: ProfileItem, message: string) => void;
}) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const requirements = {
    length: password.length >= 8,
    capital: /[A-Z]/.test(password),
    symbol: /[^a-zA-Z0-9]/.test(password),
    match: Boolean(password) && password === confirmation,
  };
  const valid =
    Boolean(currentPassword) && Object.values(requirements).every(Boolean);

  const submit = async () => {
    if (!valid) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/backend/v1/profile/update", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          old_password: currentPassword,
          password,
          password_confirmation: confirmation,
        }),
      });
      const result = (await response.json().catch(() => null)) as
        | ProfileResponse
        | null;
      if (!response.ok || !result?.data) {
        throw new Error(responseMessage(result, "Unable to change password."));
      }
      onUpdated(result.data, result.message ?? "Password changed successfully.");
    } catch (passwordError) {
      setError(
        passwordError instanceof Error
          ? passwordError.message
          : "Unable to change password.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[90] grid place-items-center overflow-y-auto bg-black/50 p-4" role="presentation">
      <div role="dialog" aria-modal="true" aria-labelledby="password-dialog-title" className="w-full max-w-lg rounded-3xl bg-white p-5 shadow-2xl sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="section-eyebrow">Account security</p>
            <h2 id="password-dialog-title" className="mt-1 text-2xl font-bold">Change password</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close password dialog" className="rounded-xl border border-[#dce3e8] p-2">
            <X className="size-5" />
          </button>
        </div>
        <div className="mt-6 space-y-5">
          <Field label="Current password">
            <input type="password" autoComplete="current-password" aria-label="Current password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} className={inputClass} />
          </Field>
          <Field label="New password">
            <input type="password" autoComplete="new-password" aria-label="New password" value={password} onChange={(event) => setPassword(event.target.value)} className={inputClass} />
          </Field>
          <Field label="Confirm new password">
            <input type="password" autoComplete="new-password" aria-label="Confirm new password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} className={inputClass} />
          </Field>
          <ul className="grid gap-2 rounded-2xl bg-[#f5f7f8] p-4 text-xs text-[#667481] sm:grid-cols-2">
            <Requirement valid={requirements.length}>Minimum 8 characters</Requirement>
            <Requirement valid={requirements.capital}>One capital letter</Requirement>
            <Requirement valid={requirements.symbol}>One special character</Requirement>
            <Requirement valid={requirements.match}>Passwords match</Requirement>
          </ul>
          {error ? <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700" role="alert">{error}</p> : null}
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button type="button" onClick={onClose} disabled={busy} className="rounded-xl border border-[#cfd8df] px-5 py-3 text-sm font-bold">Cancel</button>
            <button type="button" onClick={() => void submit()} disabled={busy || !valid} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#18222c] px-5 py-3 text-sm font-bold text-white disabled:opacity-50">
              {busy ? <LoaderCircle className="size-4 animate-spin" /> : null}
              {busy ? "Changing…" : "Change password"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Requirement({ valid, children }: { valid: boolean; children: React.ReactNode }) {
  return (
    <li className={`flex items-center gap-2 ${valid ? "font-semibold text-emerald-700" : ""}`}>
      <span className={`size-2 rounded-full ${valid ? "bg-emerald-600" : "border border-[#aab4bc]"}`} />
      {children}
    </li>
  );
}
