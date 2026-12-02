import type { Metadata } from "next";
import Link from "next/link";
import { contactEmail, POLICY_UPDATED } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "What Reborn collects, why, who it is shared with, and how to delete your account.",
  alternates: { canonical: "/privacy" },
};

function Contact() {
  const email = contactEmail();
  return email ? (
    <a href={`mailto:${email}`} className="underline">{email}</a>
  ) : (
    <span>the contact address on our app store listing</span>
  );
}

export default function PrivacyPage() {
  return (
    <article className="mx-auto max-w-read py-10 leading-relaxed">
      <p className="eyebrow">Legal</p>
      <h1 className="mt-2 font-serif text-3xl font-semibold">Privacy policy</h1>
      <p className="mt-2 text-sm text-muted">Last updated {POLICY_UPDATED}</p>

      <p className="mt-6">
        Reborn (the Reborn app for Android and iOS and this website) is run by Appsotech. This policy explains what we
        collect, why, who we share it with and the choices you have. We do not sell your data and we do not show ads.
      </p>

      <h2 className="mt-8 font-serif text-xl font-semibold">What we collect</h2>
      <ul className="mt-3 list-disc space-y-2 pl-6">
        <li><strong>Account details</strong>: your email address, display name, handle, an optional bio and your
          password (stored only as a secure hash).</li>
        <li><strong>Settings</strong>: the topics you pick, daily goal, time zone, reading, sound and notification
          preferences.</li>
        <li><strong>Activity in Reborn</strong>: cards you have seen, favourites, collections, reviews, quiz answers,
          follows, reactions, comments, gifts, reports and the cards you write. Public cards, comments and your profile
          can be seen by other people, as the audience you choose allows.</li>
        <li><strong>Reborn AI</strong> (optional, premium): the messages you send, and voice messages if you use the
          microphone. Voice is recorded only while you hold the record button and is turned into text.</li>
        <li><strong>Purchases</strong>: when you buy premium, AI units, a writer subscription or a gift, the app store
          (Google Play or the App Store) or our card payment provider handles payment. We receive a purchase token and
          the product bought, never your card number.</li>
        <li><strong>Notifications</strong>: a device token so we can send the reminders and alerts you turn on.</li>
        <li><strong>Technical data</strong>: server logs (IP address, device and browser type, time of request) kept
          for security and to fix errors.</li>
      </ul>
      <p className="mt-3">We do not collect your location, contacts, photos or files, and we use no advertising or
        third-party analytics trackers.</p>

      <h2 className="mt-8 font-serif text-xl font-semibold">Why we use it</h2>
      <p className="mt-3">To run your account, build your feed, keep your progress in sync between devices, show your
        public cards and comments, process purchases, send the notifications you ask for, answer Reborn AI requests,
        keep the community safe (moderation of reports) and keep the service secure.</p>

      <h2 className="mt-8 font-serif text-xl font-semibold">Who we share it with</h2>
      <p className="mt-3">Only with the services that run Reborn for us, and only what they need:</p>
      <ul className="mt-3 list-disc space-y-2 pl-6">
        <li>Cloudflare (hosting of our website, servers and database, with the database kept in western Europe;
          storage for audio, images and videos; search; and the account emails we send, such as welcome and password
          reset emails).</li>
        <li>OpenAI (Reborn AI replies, voice-to-text and AI images or audio you ask for). OpenAI does not use this data
          to train its models.</li>
        <li>Google Firebase Cloud Messaging and Apple Push Notification service (notifications).</li>
        <li>Google Play, Apple and Stripe (payments).</li>
      </ul>
      <p className="mt-3">We may also disclose data if the law requires it.</p>

      <h2 className="mt-8 font-serif text-xl font-semibold">Security and how long we keep it</h2>
      <p className="mt-3">All traffic is encrypted in transit (HTTPS). We keep your data while your account exists.
        When you delete your account, your account and everything it owns is deleted from our database straight away;
        backups and logs roll off within 30 days. Purchase records the law requires us to keep may be kept longer.</p>

      <h2 className="mt-8 font-serif text-xl font-semibold">Your choices and rights</h2>
      <p className="mt-3">You can edit your details in Settings, change who can see each card you write, turn
        notifications off, and download or correct your data by contacting us. You can{" "}
        <Link href="/delete-account" className="underline">delete your account</Link> at any time in the app
        (Settings, then Delete account) or on this website. Depending on where you live (for example the UK or EU) you
        may also have the right to object to processing or to complain to your data protection authority.</p>

      <h2 className="mt-8 font-serif text-xl font-semibold">Children</h2>
      <p className="mt-3">Reborn is not directed at children under 13 and we do not knowingly collect their data. If
        you think a child has given us data, contact us and we will delete it.</p>

      <h2 className="mt-8 font-serif text-xl font-semibold">Changes and contact</h2>
      <p className="mt-3">We will update this page when our practices change and show the date at the top. Questions
        or requests: <Contact />.</p>
    </article>
  );
}
