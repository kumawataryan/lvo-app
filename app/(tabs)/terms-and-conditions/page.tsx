"use client";

import Link from "next/link";
import type { ReactNode } from "react";

import { TemplateTopBar, useAppShell } from "@/components/craft-app";
import { FREE_DAILY_DOWNLOADS, PLAN_DAILY_DOWNLOADS } from "@/lib/downloads/quota-shared";
import { INSTAGRAM_HANDLE } from "@/lib/instagram/config";
import { INVITE_BONUS, INVITE_MAX_REWARDS } from "@/lib/invites/shared";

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

export default function TermsAndConditionsPage() {
  const { subscribed } = useAppShell();

  return (
    <section className="flex min-h-0 flex-1 flex-col bg-white text-black">
      <TemplateTopBar activeCategory="" onCategoryChange={() => undefined} subscribed={subscribed} />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-4xl px-5 pb-16 pt-2">
          <h1 className="mt-6 text-3xl font-semibold tracking-tight">Terms &amp; Conditions</h1>
          <p className="mt-2 text-sm text-black/60">Last updated: December 15, 2026</p>

          <p className="mt-6 text-base leading-7 text-black/70">
            These Terms &amp; Conditions (“Terms”) govern your use of lovely.diy (the “Service”), operated by Anchal Kharbanda, an individual proprietor doing business as “Lovely Vibes Only,” based in Jaipur, Rajasthan, India (“we,” “us,” or “our”). By creating an account, downloading templates, or buying a plan, you agree to these Terms and to our <Link prefetch={false} href="/privacy-policy" className="underline">Privacy Policy</Link>. If you do not agree, please do not use the Service.
          </p>

          <Section title="1. Eligibility and Accounts">
            <p>You must be at least 18 years old, or the age of majority where you live, to create an account or buy a plan. The Service is for adults, such as parents, guardians, and teachers. Children do not create accounts, sign in, or use the Service on their own.</p>
            <p>Give accurate information when you sign up and keep your login details private. You are responsible for everything that happens under your account, whether you sign in by email or with Google. Tell us right away at <Mail /> if you think someone else has used your account.</p>
            <p><Label>Device limit.</Label> An account can be in use on 2 devices at a time. If you sign in on a third device, it cannot be used until you sign out of one of the others, which you can do from the Devices page.</p>
          </Section>

          <Section title="2. Kids Profiles">
            <p>Your account may include up to 5 Kids Profiles to organize templates for your children. Each one holds only a first name, birth year, gender (boy or girl), and an illustrated avatar you choose. Kids Profiles are not separate accounts and do not let a child sign in.</p>
            <p>By creating a Kids Profile, you confirm that you are the child’s parent or lawful guardian and that you may provide this information. You are responsible for its accuracy and for adding, editing, or removing Kids Profiles. See Section 4 of our Privacy Policy for how this information is handled.</p>
          </Section>

          <Section title="3. Free Access">
            <p><Label>Free templates.</Label> Some templates are marked free. A free account can download up to {FREE_DAILY_DOWNLOADS} free templates a day; the count resets daily at midnight India time (IST). Downloading the same template again on the same day does not use another download. Visitors without an account may download a free template by giving their email address, which adds them to our mailing list (they can unsubscribe at any time).</p>
            <p><Label>Invites and extra downloads.</Label> If someone new joins through your invite or shared link and finishes setting up their account, you each get {INVITE_BONUS} extra downloads, up to {INVITE_MAX_REWARDS} rewards for the person who invited. Extra downloads are used after the day’s free downloads, do not expire, have no cash value, and cannot be transferred. Inviting yourself, using fake or duplicate accounts, or otherwise gaming the program is not allowed, and we may remove extra downloads earned that way. We may change or end the invite program at any time; extra downloads you already have will stay usable while the Service offers free downloads.</p>
            <p><Label>Free trial.</Label> We may offer eligible accounts a one-time free month of full access. Eligibility is decided by us (for example, based on how many free templates you have downloaded and whether you have paid or had a trial before), and each account can have only one trial. A trial needs no payment details, is never charged, and simply ends after 30 days unless you buy a plan.</p>
          </Section>

          <Section title="4. Plans, Prices, and Billing">
            <p>We offer Monthly and Yearly plans, which renew automatically, and a Lifetime plan, which is a single payment and does not renew. In India, prices are in Indian rupees and paid through Razorpay. Elsewhere, prices are in US dollars and paid by card through Razorpay or through PayPal. We decide which applies from the country your connection appears to come from. Stripe is used for some existing subscriptions. Prices may include or exclude taxes as shown at checkout, and your bank may add currency-conversion or foreign-transaction fees.</p>
            <p><Label>Automatic renewal.</Label> By buying a Monthly or Yearly plan, you authorize us and our payment processor to charge your payment method at the start of each renewal period at the then-current price until you cancel. Recurring payments may need extra approval or authentication from your bank, payment provider, or card network, or under applicable law (including the Reserve Bank of India’s rules on recurring payments), and you may need to complete these steps to keep your plan active.</p>
            <p><Label>Price changes.</Label> If your plan’s price goes up, we will tell you before the renewal at which the new price applies, where required by law or the payment provider’s rules.</p>
            <p><Label>Lifetime plan.</Label> “Lifetime” means access for as long as we operate the Service and your account remains in good standing. It is not tied to your own lifetime, and it cannot be transferred to another account.</p>
            <p><Label>Daily download limits on plans.</Label> To prevent bulk downloading and account sharing, each plan, including Lifetime and free trials, allows up to {PLAN_DAILY_DOWNLOADS} premium templates and, counted separately, {PLAN_DAILY_DOWNLOADS} free templates a day. These limits reset daily at midnight India time (IST). Templates you have downloaded before can be downloaded again at any time and do not count toward the limit. Within these limits, you have access to every template in the library.</p>
            <p><Label>Failed payments.</Label> If a renewal payment fails, we will email you. Your access may stop until the payment goes through or you update your payment details.</p>
          </Section>

          <Section title="5. Instagram Subscription Access">
            <p>You may also unlock the Service by subscribing to our Instagram account, @{INSTAGRAM_HANDLE}, through Instagram’s paid subscription feature. That subscription is sold, billed, renewed, cancelled, and refunded by Instagram (Meta) under Instagram’s own terms, not by us.</p>
            <p>To link it, you give us your Instagram username and send us the code we show you by direct message from that account. We check each request by hand, which may take some time. We may decline a request if we cannot confirm an active subscription, we did not receive the code, or the username does not match. Each approval gives access for 35 days, which we renew while your Instagram subscription stays active. One Instagram account can unlock only one lovely.diy account. If your Instagram subscription ends, your access here ends when the current period runs out.</p>
          </Section>

          <Section title="6. Cancellation">
            <p>You can cancel a Monthly or Yearly plan at any time from the Manage Subscription screen in your account. Cancelling stops future charges and does not refund amounts already paid (see Section 7). When your access ends depends on how you paid:</p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li><Label>Razorpay or Stripe:</Label> access continues until the end of the period you have already paid for.</li>
              <li><Label>PayPal:</Label> PayPal ends the subscription right away, so access ends when you cancel.</li>
            </ul>
            <p>We show you which applies before you confirm. Instagram subscriptions are cancelled on Instagram (Section 5). Cancelling does not delete your account; see Section 18 to delete it.</p>
          </Section>

          <Section title="7. Refunds">
            <p>Because templates are digital content available to download as soon as you pay, all purchases, including Monthly and Yearly charges and the Lifetime plan, are final and non-refundable, except where the law requires a refund and that right cannot be waived, including under Indian consumer protection law. If you believe you were charged in error, charged twice, or could not access what you paid for, email <Mail /> within 30 days of the charge and we will look into it and put it right where appropriate. Please contact us before disputing a charge with your bank.</p>
          </Section>

          <Section title="8. Downloading and Printing">
            <p>Templates are digital files. Your access depends on a free template, an active plan or trial, approved Instagram access, or extra downloads. Files are delivered through short-lived download links; if one expires, request it again from the Service.</p>
            <p>Files you have downloaded may stay on your device after your plan ends or your account is deleted, but your right to use them is still limited by Section 9 and does not grow beyond it.</p>
          </Section>

          <Section title="9. License to Use Templates">
            <p>As long as you follow these Terms, we give you a limited, non-exclusive, non-transferable, revocable license to download and print templates for your own personal, non-commercial use within your Household. “Household” means the people who usually live with you at your home, including your children.</p>
            <p>You may not, and may not let anyone else: sell, redistribute, sublicense, or share template files (digital or printed) with anyone outside your Household; upload templates to other websites, marketplaces, or file-sharing services; use templates in any commercial product or service; claim you made a template; or remove or change any branding or credit on a template. Sharing a link to a template or collection through the Service’s own share features is allowed.</p>
          </Section>

          <Section title="10. Intellectual Property">
            <p>All templates, designs, videos, text, graphics, software, and the “Lovely” and “Lovely Vibes Only” names and logos are owned by us or our contributors and licensors and are protected by copyright, trademark, and other laws. Apart from the license in Section 9, these Terms do not give you any ownership or intellectual property rights.</p>
          </Section>

          <Section title="11. Contributor Content">
            <p>Some templates are made by authorized contributors under a separate agreement with us (a “Contributor Agreement”), which covers ownership, the license granted to us, originality, use of third-party or AI-generated material, indemnities, and any payment. These Terms do not grant contributor rights or set contributor pay. Template descriptions and other text may be drafted with the help of AI tools and are reviewed by us before publishing.</p>
            <p>By submitting a template, a contributor confirms that they own or have the rights to it and that it does not infringe anyone else’s rights. We may remove, edit, or decline any content that we believe infringes someone’s rights or breaks these Terms or a Contributor Agreement.</p>
          </Section>

          <Section title="12. Copyright Complaints">
            <p>If you believe something on the Service infringes your copyright or other rights, email <Mail /> with a description of your work, where the content appears on the Service, and your contact details. We will investigate and, where appropriate, remove or disable access to it.</p>
          </Section>

          <Section title="13. Acceptable Use">
            <p>You agree not to: scrape, bulk-download, or use automated tools to access templates or data; share your login with anyone outside your Household; get around download limits, the device limit, subscription checks, or download links; create multiple accounts to get extra free downloads, trials, or invite rewards; reverse-engineer or interfere with the Service’s security or systems; upload malicious code; misuse search, likes, shares, collections, or the contact form; or pretend to be someone else, including on Instagram when requesting access.</p>
          </Section>

          <Section title="14. Craft Activity and Safety">
            <p>Templates are meant to be printed and used for crafts such as cutting, folding, gluing, and colouring. These may involve scissors, small parts, or other materials that can cause choking or injury, especially for young children. Crafts should be done by, or under the close supervision of, a responsible adult, and are not suitable for children under 3 unless a template says otherwise. Suggested ages, difficulty, times, and supply lists are guides only; use your own judgment for your child.</p>
            <p>To the extent the law allows, we are not responsible for injury, loss, or damage from using templates or materials obtained through the Service, except where caused by our negligence or wilful misconduct, or where liability cannot legally be excluded.</p>
          </Section>

          <Section title="15. Shopping Links">
            <p>Some template pages suggest craft supplies with links to other shops. Some are affiliate links, which means we may earn a small commission if you buy something, at no extra cost to you. We do not sell these products and are not responsible for them, their prices, delivery, or the shops’ terms. Comparisons we make with other marketplaces describe typical prices and are for general information.</p>
          </Section>

          <Section title="16. Changes to the Service">
            <p>We may add, change, suspend, or remove parts of the Service, including templates, features, categories, download limits, offers, and payment methods, subject to applicable law. We will try not to disrupt active paid plans, and if we make a change that significantly reduces what a paid plan includes, we will tell you in advance. We do not guarantee that any particular template or feature will always be available.</p>
          </Section>

          <Section title="17. Third-Party Services">
            <p>The Service relies on other providers, including Supabase (accounts, database, and storage), Vercel (hosting), Brevo (email), Razorpay, PayPal, and Stripe (payments), Dropbox (file delivery), Google (optional sign-in), Instagram (optional subscription access), and Vimeo and YouTube (videos). Using features that involve them is also subject to their terms. We are not responsible for their acts, failures, or availability.</p>
          </Section>

          <Section title="18. Suspension, Termination, and Account Deletion">
            <p>We may suspend or close your account, without refunding amounts already paid, if you break these Terms, commit fraud or abuse chargebacks, or misuse the Service. Where reasonable, we will tell you why and give you a chance to respond. You may stop using the Service and cancel your plan at any time (Section 6).</p>
            <p>You can ask us to delete your account at any time by emailing <Mail />, as described in our Privacy Policy. Once deleted, you lose access to your account, collections, Kids Profiles, extra downloads, and any plan, trial, or Instagram access tied to it. Deletion does not entitle you to a refund. Cancel any active subscription first so you are not charged again.</p>
          </Section>

          <Section title="19. Disclaimer of Warranties">
            <p>Except as the law requires, the Service and all templates are provided “as is” and “as available,” without warranties of any kind, express or implied, including merchantability, fitness for a particular purpose, and non-infringement. We do not promise that the Service will always be available or error-free, or that templates will print the same on every printer or paper size.</p>
          </Section>

          <Section title="20. Limitation of Liability">
            <p>To the extent the law allows, we are not liable for indirect, incidental, special, consequential, or punitive damages arising from your use of the Service. Our total liability for any claim relating to these Terms or the Service is limited to the amount you paid us in the 12 months before the event that gave rise to the claim.</p>
            <p>Nothing in these Terms limits liability that cannot legally be limited, including for fraud, wilful misconduct, death or personal injury caused by our negligence, or your statutory consumer rights.</p>
          </Section>

          <Section title="21. Indemnification">
            <p>You agree to cover our losses, damages, and reasonable legal costs arising from your breach of these Terms, your misuse of the Service, or your violation of someone else’s rights.</p>
          </Section>

          <Section title="22. Electronic Communications">
            <p>You agree that we may communicate with you electronically about your account, purchases, plans, security, and the Service, by email or within the Service, and that these communications meet any legal requirement for communications in writing. You can opt out of promotional emails as described in our Privacy Policy.</p>
          </Section>

          <Section title="23. Events Beyond Our Control">
            <p>We are not responsible for delays or failures caused by events beyond our reasonable control, such as internet or hosting outages, payment-provider failures, natural disasters, or government action.</p>
          </Section>

          <Section title="24. Assignment">
            <p>You may not transfer your rights or obligations under these Terms without our written consent. We may transfer these Terms as part of a sale, merger, restructuring, or transfer of the Service or its assets.</p>
          </Section>

          <Section title="25. Governing Law and Disputes">
            <p>These Terms are governed by the laws of India. Please contact us first at <Mail /> so we can try to resolve any problem informally. Subject to any consumer protection rights you have under the law where you live, the courts in Jaipur, Rajasthan, India have exclusive jurisdiction over disputes about these Terms or the Service.</p>
          </Section>

          <Section title="26. Changes to These Terms">
            <p>We may update these Terms from time to time and will post the new version here with a new “Last updated” date. If a change is significant, we will tell you by email or with a notice on the website before it takes effect. If you keep using the Service after the change takes effect, you accept the updated Terms. If you do not agree, you can stop using the Service and cancel your plan.</p>
          </Section>

          <Section title="27. General">
            <p>If any part of these Terms is found unenforceable, the rest stays in effect. If we do not enforce a provision, we have not waived it. These Terms and our Privacy Policy are the entire agreement between you and us about the Service.</p>
          </Section>

          <Section title="28. Contact Us">
            <p>Questions about these Terms can be sent to:</p>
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
