"use client";

import type { ReactNode } from "react";

import { AnalyticsChoice } from "@/components/analytics-consent";
import { TemplateTopBar, useAppShell } from "@/components/craft-app";
import { SEARCH_ALERTS_ENABLED } from "@/lib/search/config";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-9">
      <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
      <div className="mt-3 space-y-4 text-base leading-7 text-black/70">{children}</div>
    </section>
  );
}

function Label({ children }: { children: ReactNode }) {
  return <span className="font-medium text-black">{children}</span>;
}

const Mail = () => <a href="mailto:hi@lovely.diy" className="underline">hi@lovely.diy</a>;

export default function PrivacyPolicyPage() {
  const { subscribed } = useAppShell();

  return (
    <section className="flex min-h-0 flex-1 flex-col bg-white text-black">
      <TemplateTopBar activeCategory="" onCategoryChange={() => undefined} subscribed={subscribed} />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-4xl px-5 pb-16 pt-2">
          <h1 className="mt-6 text-3xl font-semibold tracking-tight">Privacy Policy</h1>
          <p className="mt-2 text-sm text-black/60">Last updated: December 17, 2026</p>

          <p className="mt-6 text-base leading-7 text-black/70">
            Lovely Vibes Only, operating the website lovely.diy (the “Service,” “we,” “us,” or “our”), is owned and operated by Anchal Kharbanda, an individual proprietor based in Jaipur, Rajasthan, India. This Privacy Policy explains how we collect, use, share, keep, and protect personal information when you use the Service. It applies to everyone who uses lovely.diy, including visitors who are not signed in, and to information a parent or guardian provides about a child through a Kids Profile.
          </p>
          <p className="mt-3 text-base leading-7 text-black/70">
            This Policy describes our practices. Using the Service does not, by itself, mean you have agreed to every activity described here. Where we rely on your consent (for example, for Kids Profiles or for promotional emails), that consent is specific to that purpose and you can withdraw it at any time. Questions? Email <Mail />.
          </p>

          <Section title="1. Information We Collect">
            <p><Label>a. Account information.</Label> When you create an account, we collect your email address and, if you use one, a password. Passwords are hashed by our authentication provider, Supabase, before they are stored; we never see your plain-text password. If you sign in with Google, we receive the details Google shares through that sign-in, which may include your name, email address, and profile picture.</p>
            <p><Label>b. Onboarding and profile.</Label> During onboarding we ask which best describes you (parent, teacher, school, or other) and, optionally, a display name (up to 60 characters). We also save how far you got through onboarding, so you can continue on another device.</p>
            <p><Label>c. Kids Profiles.</Label> You may create up to 5 child profiles to organize templates for your children. For each one we store only: a first name you provide (up to 40 characters), a birth year (not a full date of birth), a gender (boy or girl), and an avatar you pick from a fixed set of illustrated characters. Avatars are drawings we provide; you cannot upload a photo. We do not collect a child’s last name, exact birthdate, photograph, school, address, or any other identifying detail. This information is entered only by you, the adult account holder. See Section 4 (“Children’s Privacy”).</p>
            <p><Label>d. Likes, saves, collections, and downloads.</Label> We store the templates you like or save, the collections you create (including one created for each Kids Profile), and which templates you have downloaded. We use download records to apply daily download limits (for free accounts, and for subscribers, see our Terms &amp; Conditions), to decide whether you qualify for a free trial, and to manage your subscription.</p>
            <p><Label>e. Free trials, invites, and extra downloads.</Label> If you start a free trial, we store its start and end dates. If you share an invite link and someone joins through it, we store that the two accounts are connected, what kind of link was used, and how many extra downloads each of you has left. You see only how many people joined, not who they are.</p>
            <p><Label>f. Shared collections.</Label> If you choose to share a collection, we create a link that lets anyone who has it see the templates in that collection and its name. We do not show your name, and we replace the name of a Kids Profile’s collection with a general one. You can stop sharing at any time, which ends the link.</p>
            <p><Label>g. Instagram subscription access.</Label> If you unlock the Service through a paid subscription to our Instagram account, we collect your Instagram username and a short code that you send us by direct message. We check by hand, on Instagram, that the account is subscribed and that the code arrived from it. We store the request status, the dates your access runs, and, if we decline a request, the reason. We do not receive your Instagram password or any data from Instagram through an API; Instagram bills you directly.</p>
            <p><Label>h. Email address only (free printables).</Label> If you enter your email to download a free printable without an account, we store that email address, where on the site you entered it, and whether you have unsubscribed. We then email you a small pack of free printables and add your address to our mailing list with our email provider, Brevo (see Section 13).</p>
            <p><Label>i. Contact form.</Label> If you use our contact form, we collect your name, email address, and message, and deliver them to our inbox through Brevo so we can reply.</p>
            <p><Label>j. Public counts.</Label> Each template shows how many people liked, shared, saved, downloaded, and printed it. These are totals only and never show who. To count each person once, we store a scrambled code made from your account or, if you are signed out, from your IP address when you share a template.</p>
            <p><Label>k. Searches.</Label> We count the terms searched on the Service. These counts are not linked to your account, device, or IP address. Your own recent searches are kept only in your browser.{SEARCH_ALERTS_ENABLED ? <> If you turn on search alerts, we also store your browser’s push subscription and the terms you search on that device (up to the 30 most recent), linked to your account if you are signed in, so we can notify you when we publish a matching template. You can turn alerts off in your Profile, which deletes that device’s subscription and its saved terms.</> : null} Search counts{SEARCH_ALERTS_ENABLED ? " and saved terms" : ""} are deleted after about 180 days.</p>
            <p><Label>l. Payment information.</Label> Payments are handled directly by our payment processors: Razorpay (in India, and for card payments everywhere), PayPal (outside India), and Stripe for subscriptions started through it. We never see or store your full card number, CVV, expiry date, UPI PIN, or bank login. We store only the plan you bought, the amount and currency, your subscription status and dates, and the order, subscription, customer, and payment IDs the processor gives us. Older purchases made through Etsy are kept as records only.</p>
            <p><Label>m. Signed-in devices.</Label> An account can be in use on 2 devices at a time. To enforce this and to let you see and sign out your devices on the Devices page, our authentication provider records each sign-in session, including when it started, the browser and device type, and the IP address it came from.</p>
            <p><Label>n. Approximate location.</Label> Our hosting provider, Vercel, tells us the country your connection comes from, based on your IP address. We use it only to show prices in the right currency and offer the right payment method. We do not save it to your account, and we do not collect precise location.</p>
            <p><Label>o. Technical and log data.</Label> Our hosting and authentication providers automatically record standard technical information such as IP address, browser and device type, and access times, to run, secure, and troubleshoot the Service.</p>
            <p><Label>p. Analytics (only if you accept).</Label> If you accept analytics cookies, Google Analytics collects information about how you use the Service: the pages you visit and their addresses (which can include search terms), how you reached us, actions such as scrolling, clicking links to other sites, downloading files, playing videos, and using forms, your browser and device type, and your approximate location. It uses a random ID stored in a cookie to recognize your browser. If you accept, we also note how you first found Lovely (for example, a link from Instagram or a Google search, and the page you first opened) and, if you then create an account, keep it with your account so we can see which ways of finding us are most useful.</p>
          </Section>

          <Section title="2. Cookies and Browser Storage">
            <p>We do not use advertising cookies. We use analytics cookies only if you accept them. We use:</p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li><Label>Sign-in cookies</Label> set by Supabase, to keep you signed in.</li>
              <li><Label>A device-check cookie</Label> that remembers for about a minute that your device is within the 2-device limit, so we do not have to check on every page.</li>
              <li><Label>An invite cookie</Label> that remembers a shared link you opened for up to 30 days, so you and the person who shared it get your extra downloads if you join. It is removed once you have joined.</li>
              <li><Label>Browser storage</Label> (on your device only, never sent to us) for preferences such as your paper size, recent searches, the sign-in method you last used, tips you have already seen, your answer about analytics cookies, and your progress through the Instagram access steps.</li>
              <li><Label>Analytics cookies, only if you accept.</Label> Google Analytics sets cookies whose names start with “_ga”, which last up to 2 years. We load it through Google Tag Manager, and neither is loaded unless you accept. We also set our own “lv_src” cookie, for up to 90 days, which remembers how you first found Lovely until you create an account. The Service works the same if you decline, and declining removes it.</li>
              <li><Label>A payment cookie</Label> that lasts up to 5 minutes after you pay with PayPal, so the next page can report the purchase to Google Analytics if you accepted analytics cookies. Otherwise it is ignored and expires on its own.</li>
            </ul>
            <p><Label>Changing your choice.</Label> <AnalyticsChoice /> Turning them off stops Google Analytics in this browser and removes its cookies.</p>
            <p>Embedded videos and the shops we link to may set their own cookies; see Section 12.</p>
          </Section>

          <Section title="3. How We Use Your Information">
            <ul className="list-disc space-y-1.5 pl-5">
              <li>To create and maintain your account and sign you in.</li>
              <li>To let you organize templates for yourself and each of your children through Kids Profiles and collections.</li>
              <li>To process payments, run your subscription, free trial, or Instagram access, and apply download limits and extra downloads.</li>
              <li>To enforce the 2-device limit and let you manage your signed-in devices.</li>
              <li>To send emails about your account and subscription, and, where allowed, promotional emails (see Section 13).</li>
              <li>To understand what people search for{SEARCH_ALERTS_ENABLED ? " and, if you turn on search alerts, to notify you about new templates matching your searches" : ""}.</li>
              <li>If you accept analytics cookies, to understand how people use the Service and improve it.</li>
              <li>To show public totals of likes, saves, shares, downloads, and prints.</li>
              <li>To answer messages you send us.</li>
              <li>To keep the Service secure, prevent fraud and abuse, and enforce our Terms &amp; Conditions.</li>
              <li>To meet legal, tax, and accounting obligations.</li>
            </ul>
            <p>We do not sell your information, show you ads, or build advertising profiles.</p>
          </Section>

          <Section title="4. Children's Privacy">
            <p><Label>a. No direct use by children.</Label> The Service is for adults. Children do not create accounts, do not have login credentials, and cannot use the Service on their own. We do not knowingly collect personal information directly from a child.</p>
            <p><Label>b. Kids Profiles are entered by a parent or guardian.</Label> A parent or lawful guardian may create up to 5 Kids Profiles containing only a first name, birth year, gender (boy or girl), and an illustrated avatar, to organize templates by child. No other information about a child is collected.</p>
            <p><Label>c. How a child’s details are used.</Label> We use a child’s details only to organize templates for that child and to personalize the Service and the emails we send to you, the parent (for example, mentioning your child’s first name). Because those emails are delivered by our email provider, Brevo, a child’s first name passes through Brevo as part of the email. We never contact a child, never show a child’s name to other users, and never use a child’s details for advertising, tracking, or behavioural monitoring.</p>
            <p><Label>d. Parental representation and authorization.</Label> By creating a Kids Profile, you confirm that you are the child’s parent or lawful guardian and you authorize us to process the limited information you provide for the purposes in paragraph (c). You can withdraw this by removing the Kids Profile.</p>
            <p><Label>e. India — Digital Personal Data Protection Act, 2023.</Label> Where the DPDP Act applies, we process a child’s personal data only with the consent of the child’s parent or lawful guardian, as described above, and we do not track, behaviourally monitor, or target advertising at children. The Digital Personal Data Protection Rules, 2025 set out further requirements for verifiable parental consent that come into force in phases; we will update our sign-up and Kids Profile flows, and this Policy, to meet them as they take effect.</p>
            <p><Label>f. Other jurisdictions.</Label> Where other children’s privacy laws apply, such as COPPA in the United States or the GDPR/UK GDPR, we follow the same principle: information about a child is provided only by, and used only with the authorization of, the child’s parent or guardian.</p>
            <p><Label>g. If a child contacts us directly.</Label> If we learn that we have received information directly from a child, we will delete it promptly. Contact <Mail /> if you believe this has happened.</p>
            <p><Label>h. Managing or deleting Kids Profile data.</Label> You can review, edit, or remove any Kids Profile at any time. Removing one deletes that child’s name, birth year, gender, and avatar but keeps the related collection so you do not lose saved crafts. You can ask us to delete that collection too by emailing <Mail />.</p>
          </Section>

          <Section title="5. Our Legal Basis for Processing Your Information">
            <p>We operate from India and serve people in many countries, so the rules that apply depend on where you are.</p>
            <p><Label>If you are in India (DPDP Act, 2023):</Label> we process your personal data with your consent (for example, when you create an account, a Kids Profile, join our mailing list, or accept analytics cookies) and for other legitimate uses the Act allows, such as handling a request you made or meeting a legal obligation. You can withdraw consent at any time by emailing <Mail />; this does not affect processing already done.</p>
            <p><Label>If you are in the European Economic Area, the United Kingdom, or a similar jurisdiction (GDPR/UK GDPR):</Label> we rely on performance of a contract (your account, subscription, trial, and downloads), consent (Kids Profiles, promotional emails, and analytics cookies), legitimate interests (security, fraud prevention, the device limit, public counts, and service emails such as reminders before your access ends), and legal obligation (tax and accounting records).</p>
          </Section>

          <Section title="6. Who We Share Your Information With">
            <p>We do not sell your personal information or share it with data brokers or advertisers. We share it only with these service providers, and only as needed to run the Service:</p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li><Label>Supabase</Label> — sign-in, database, and file storage.</li>
              <li><Label>Vercel</Label> — website hosting, and your approximate country for pricing.</li>
              <li><Label>Brevo</Label> — sending emails and keeping our mailing list.</li>
              <li><Label>Razorpay, PayPal, and Stripe</Label> — payment processing.</li>
              <li><Label>Dropbox</Label> — storing and delivering template files.</li>
              <li><Label>Google</Label> — if you choose to sign in with Google, and, if you accept analytics cookies, Google Analytics and Google Tag Manager.</li>
              <li><Label>Instagram (Meta)</Label> — only if you choose to unlock access through an Instagram subscription; you share your username and code with us through Instagram.</li>
              <li><Label>Vimeo and YouTube</Label> — embedded craft videos (see Section 12).</li>
              {SEARCH_ALERTS_ENABLED ? <li><Label>Your browser’s push service</Label> (such as Google, Apple, Mozilla, or Microsoft) — delivering search alerts, if you turn them on.</li> : null}
            </ul>
            <p>Each provider handles information under its own privacy policy and only to provide its service to us. We may also disclose information if required by law or a valid legal request, or to protect the rights, property, or safety of lovely.diy, our users, or others. If our business is sold, merged, or transferred, your information may be transferred as part of it, subject to this Policy.</p>
          </Section>

          <Section title="7. International Data Transfers">
            <p>We and our service providers operate in several countries, including India, the United States, and the European Union, so your information may be processed or stored outside the country you live in. Where this happens, we rely on our providers’ contractual and security commitments to protect it consistently with this Policy and applicable law.</p>
          </Section>

          <Section title="8. How Long We Keep Information">
            <ul className="list-disc space-y-1.5 pl-5">
              <li><Label>Active accounts.</Label> Account details, Kids Profiles, collections, and purchase records are kept while your account is active.</li>
              <li><Label>Cancelling a subscription</Label> does not delete your account or its data; only your access changes.</li>
              <li><Label>Daily download records</Label> are used for that day’s limit; we may keep them for a limited time to prevent abuse.</li>
              <li><Label>Mailing list.</Label> If you unsubscribe, we keep your email address marked as unsubscribed so we do not email you again. Ask us if you want it removed entirely.</li>
              <li><Label>Contact messages</Label> stay in our inbox for as long as needed to help you and keep a record of the conversation.</li>
              <li><Label>Searches.</Label> Search counts{SEARCH_ALERTS_ENABLED ? " and saved alert terms" : ""} are deleted after about 180 days.</li>
              <li><Label>How you found us.</Label> Kept with your account while it is active, and deleted with it.</li>
              <li><Label>Analytics.</Label> Google Analytics keeps information linked to your browser’s random ID for up to 14 months. Totals that do not identify anyone may be kept longer.</li>
              <li><Label>Account deletion.</Label> If you ask us to delete your account (Section 9), we start once we have verified the request and aim to finish within 30 days.</li>
              <li><Label>Transaction and tax records</Label> are kept for as long as the law requires, even after your account is deleted.</li>
              <li><Label>Backups.</Label> Deleted information may remain in backups for a limited time until they are replaced.</li>
              <li><Label>Fraud and security records</Label> may be kept as long as reasonably needed to investigate or prevent abuse.</li>
            </ul>
          </Section>

          <Section title="9. Account Deletion">
            <p>We do not yet offer a “delete my account” button. To delete your account, Kids Profiles, collections, and related personal data, email <Mail /> from your registered email address. We will verify the request and handle it as described in Section 8.</p>
            <p>Once your account is deleted, you lose access to it, its collections, Kids Profiles, extra downloads, and any subscription, trial, or Instagram access tied to it. Deletion does not entitle you to a refund and does not affect records we must keep by law. If you have an active subscription, cancel it first so you are not charged again.</p>
          </Section>

          <Section title="10. Your Privacy Rights">
            <p>Depending on where you live, you may have the rights below. To use any of them, email <Mail />. We respond within the time the law requires, and otherwise aim to respond within 30 days. We may need to confirm your identity first.</p>
            <p><Label>If you are in India (DPDP Act, 2023):</Label> you can ask for a summary of your personal data and how we process it; ask us to correct, complete, update, or erase it; withdraw consent; have your grievance addressed; and nominate someone to exercise these rights if you die or become unable to. If we do not resolve your grievance, you may complain to the Data Protection Board of India.</p>
            <p><Label>If you are in the European Economic Area or the United Kingdom (GDPR/UK GDPR):</Label> you can access, correct, or erase your personal data; restrict or object to our processing; receive a copy in a portable format; withdraw consent at any time; and complain to your local data protection authority.</p>
            <p><Label>If you are a California resident:</Label> to the extent the CCPA/CPRA applies, you can ask what personal information we collect and how we use it, ask us to delete or correct it, and not be treated differently for doing so. We do not sell or share personal information for cross-context behavioural advertising.</p>
          </Section>

          <Section title="11. Data Security">
            <p>We use encrypted connections (HTTPS), password hashing by Supabase, server-only access to sensitive records, and short-lived download links to protect your information. No system is completely secure, and we cannot guarantee absolute security, but we take reasonable steps to protect your information. If a breach affects your personal data, we will notify you and the relevant authorities where the law requires.</p>
          </Section>

          <Section title="12. Embedded Videos and Links to Other Sites">
            <p><Label>Videos.</Label> Template and craft-class pages embed videos from Vimeo and YouTube. Loading or playing a video connects your browser directly to those services, which may set cookies or collect information under their own privacy policies, outside our control.</p>
            <p><Label>Shopping links.</Label> Some template pages suggest craft supplies with links to other shops. Some of these are affiliate links: if you buy something, we may earn a small commission at no extra cost to you. We do not share your information with these shops, but once you click through, the shop’s own privacy policy and cookies apply.</p>
          </Section>

          <Section title="13. Emails We Send">
            <p><Label>Account emails.</Label> We send emails you need to use your account, such as email confirmation, sign-in links, and password resets. You cannot opt out of these while you have an account.</p>
            <p><Label>Service emails.</Label> We send emails about your account and access, such as a welcome email, the start and end of a free trial, reminders before your subscription or Instagram access ends, and notices when a payment fails.</p>
            <p><Label>Promotional emails.</Label> We may email you about new templates, for example after a free trial or subscription ends, or because you joined our mailing list to get a free printable. Emails from our mailing list include an unsubscribe link. To stop any other email that is not an account email, reply to it or email <Mail /> and we will stop sending it.</p>
            <p>Emails are sent through Supabase and Brevo. They may mention your children’s first names to personalize them (Section 4c).</p>
          </Section>

          <Section title="14. Changes to This Privacy Policy">
            <p>We may update this Policy to reflect changes in our practices or the law. We will post the updated Policy here with a new “Last updated” date. If a change is significant, we will also tell you by email or with a notice on the website before it takes effect.</p>
          </Section>

          <Section title="15. Contact and Grievances">
            <p>For questions, requests, or complaints about this Policy or your personal information, including grievances under India’s DPDP Act, contact:</p>
            <p>
              Anchal Kharbanda<br />
              Lovely Vibes Only (lovely.diy)<br />
              Jaipur, Rajasthan, India<br />
              Email: <Mail />
            </p>
          </Section>
        </div>
      </div>
    </section>
  );
}
