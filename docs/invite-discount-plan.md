# Invite discount plan (not built yet)

This plan replaces the current invite reward ("5 extra downloads") with 50% off. Nothing here is built yet. The current invite feature is hidden in the code until this ships (see "Current invite feature" below).

## The offer

**Friend (joins through an invite link)**
- Gets 50% off their first payment: the first month of Monthly, the first year of Yearly, or Lifetime.
- The offer lasts 30 days from the day they join.

**Inviter (the person who shared the link)**
- If they are on the free plan, they get 50% off their own first payment.
- This is unlocked when the friend pays, not when the friend signs up. This is the usual approach and it stops people from creating fake accounts to get the discount.
- The offer lasts 30 days from when it is unlocked.
- Offers do not stack. Inviting more friends never takes the discount past 50%. Each new friend who pays restarts the 30 days.
- Inviters who already pay (Monthly, Yearly or Lifetime) get nothing extra. Their friends still get 50% off.

**Other rules**
- Extra downloads that people have already earned stay usable. No new extra downloads are given.
- Not decided yet: an email reminder a few days before an offer expires.

## How it works

### Data
- Add a `discounts` table with one row per offer: user id, reason (`invited` or `inviter`), the invite it came from, `expires_at`, `redeemed_at`.
- At checkout, the server looks for an active discount (not expired, not redeemed) and applies it. The discount is marked redeemed only after the payment succeeds (from the webhook), so a failed payment does not use it up.
- Use the friend's first successful payment webhook to create or extend the inviter's offer.

### Lifetime (one-time order)
- Create the Razorpay order (or PayPal order) at half the price. No dashboard setup is needed.

### Razorpay subscriptions in INR (India)
Create one subscription offer in the Razorpay dashboard (Offers → Create Offer). One offer covers both Monthly and Yearly INR plans.

| Field | Value |
|---|---|
| Offer type | Subscription offer |
| Offer name | Invite 50% off |
| Display text | 50% off your first payment |
| Terms | 50% off the first billing cycle for invited friends and inviters. One per customer. |
| Coupon based | No |
| Redemption type | Single use |
| Discount type | Percentage, 50 |
| Minimum order | ₹1 |
| Maximum order | Leave empty |
| Maximum discount | At least ₹1,125 if a cap is required (half the yearly price) |
| Applicable on | UPI and Card, all banks and networks. Max per card: 1. If only one method is allowed, see the fallback below. |
| Validity | Start now, end far ahead (for example 31 Dec 2030). Our app enforces the 30 days. |
| On payment failure | Do not allow |

Then:
1. Copy the offer id (`offer_...`) into an env var, for example `RAZORPAY_OFFER_ID_INVITE`, locally and on Vercel.
2. When creating a subscription for someone with an active discount, pass `offer_id` in the create subscription call.
3. Test by creating a subscription through the API with the offer attached and checking the first invoice amount. Creating a subscription does not charge anyone.

### Razorpay subscriptions in USD (outside India)
Razorpay offers are most likely INR only, so they probably will not apply to the USD plans. Fallback that works for any currency:
1. Charge the discounted first period as a one-time order (half of $2.99 or $24.99).
2. After it is paid, create the normal subscription with `start_at` set to the start of the next period, so the full price begins after the discounted period.

The same fallback also works in INR if the dashboard offer cannot be set up for both UPI and cards.

### PayPal (outside India)
- Create two more PayPal plans (Monthly and Yearly), each with one TRIAL billing cycle at half price, followed by the normal REGULAR cycle.
- Use these plans for people with an active discount.

## Also update
- Terms and Conditions §3 (invites): describe the 50% offer instead of extra downloads.
- Invite copy wherever it appears: home card, category tile, Profile row, tips sheet, download limit paywall, shared collection page.

## Current invite feature (hidden for now)
The current invite feature (5 extra downloads) is commented out, not deleted. Every place is marked with:

```
INVITE FEATURE HIDDEN (see docs/invite-discount-plan.md): uncomment to bring it back.
```

Search for `INVITE FEATURE HIDDEN` to find each place:
- `components/craft-app.tsx`: home invite card, category invite tile, Profile invite row, imports.
- `components/download-limit-paywall.tsx`: `canInvite` is forced to `false`.
- `components/tips-sheet.tsx`: the invite tip.
- `app/c/[slug]/shared-collection-screen.tsx`: the reward text.
- `app/api/onboarding/complete/route.ts`: accepting the invite and the bonus (now returns `bonus: 0`).

Invite links still work: people who open one are still sent to the right page after signup. They just do not earn a reward.
