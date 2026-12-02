import type { Metadata } from "next";
import Link from "next/link";
import { contactEmail } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Delete your Reborn account",
  description: "How to delete your Reborn account and what is deleted.",
  alternates: { canonical: "/delete-account" },
};

/** The account deletion page Google Play asks for (linked from the store listing). */
export default function DeleteAccountPage() {
  const email = contactEmail();
  return (
    <article className="mx-auto max-w-read py-10 leading-relaxed">
      <p className="eyebrow">Reborn account</p>
      <h1 className="mt-2 font-serif text-3xl font-semibold">Delete your account</h1>

      <h2 className="mt-8 font-serif text-xl font-semibold">In the app</h2>
      <ol className="mt-3 list-decimal space-y-1 pl-6">
        <li>Open Reborn and sign in.</li>
        <li>Open Settings.</li>
        <li>Scroll to the bottom and tap <strong>Delete account</strong>, then confirm.</li>
      </ol>

      <h2 className="mt-8 font-serif text-xl font-semibold">On the website</h2>
      <p className="mt-3">
        <Link href="/signin?next=/settings" className="underline">Sign in</Link>, open{" "}
        <Link href="/settings" className="underline">Settings</Link> and press <strong>Delete account</strong>.
      </p>

      {email ? (
        <>
          <h2 className="mt-8 font-serif text-xl font-semibold">Can&apos;t sign in?</h2>
          <p className="mt-3">
            Email <a href={`mailto:${email}?subject=Delete%20my%20Reborn%20account`} className="underline">{email}</a>{" "}
            from the address on your account and we will delete it within 7 days.
          </p>
        </>
      ) : null}

      <h2 className="mt-8 font-serif text-xl font-semibold">What is deleted</h2>
      <p className="mt-3">
        Your account and everything it owns is deleted straight away: profile, settings, cards you wrote, collections,
        reviews, favourites, follows, reactions, comments, AI chats and AI units. Backups and server logs roll off within
        30 days. Records of purchases that the law requires us to keep may be kept longer. Deleting your account does
        not cancel a Google Play or App Store subscription: cancel it in the store first.
      </p>
      <p className="mt-6 text-sm text-muted">
        See also our <Link href="/privacy" className="underline">privacy policy</Link>.
      </p>
    </article>
  );
}
