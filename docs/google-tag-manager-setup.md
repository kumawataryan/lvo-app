# Google Tag Manager setup for Lovely

The site already sends these events to Tag Manager:

- `sign_up`
- `download_craft`
- `begin_checkout`
- `purchase`

Tag Manager has to be told to forward them to Google Analytics. Until that's done, GA only sees page views.

The events are sent only after a visitor accepts the cookie banner.

- Tag Manager container: **GTM-MHBK24TX**
- Google Analytics ID: **G-H3EKQ9B1B1**
- Both are set in `components/analytics-consent.tsx`.

Do this after the latest code is deployed. It takes about 15 minutes.

---

## Step 0: Get into the right Tag Manager account

1. Open https://tagmanager.google.com.
2. If it asks you to **create an account**, you're signed in with a Google account that doesn't have access to GTM-MHBK24TX. Try these in order:
   - **Switch Google account.** Click your profile picture at the top right and try your other accounts. Start with the one you used for Google Analytics. When you see a container named GTM-MHBK24TX, you're in.
   - **Ask whoever set it up** to add you. In Tag Manager they go to Admin → User Management → **+** → Add users. They enter your email and give you **Publish** permission.
   - **If nobody can find it, create a new account:**
     1. Account name `Lovely`, container name `lovely.diy`, platform **Web**.
     2. Copy the new ID (it looks like `GTM-XXXXXXX`) and replace `GTM_ID` in `components/analytics-consent.tsx`, then deploy.
     3. In the new container, go to **Tags → New → Google tag**. Set Tag ID to `G-H3EKQ9B1B1` and the trigger to **Initialization – All Pages**. Save it.
     4. Carry on with Step 1.

---

## Step 1: Turn on the built-in "Event" variable

1. Go to **Variables**. Under Built-In Variables, click **Configure**.
2. Tick **Event** if it isn't ticked already.

---

## Step 2: Make the trigger

1. Go to **Triggers → New**. Name it `Lovely events`.
2. Click Trigger Configuration and choose **Custom Event**.
3. Event name: `sign_up|download_craft|begin_checkout|purchase`
4. Tick **Use regex matching**.
5. Leave "This trigger fires on" set to **All Custom Events**.
6. Click **Save**.

---

## Step 3: Make the 6 detail variables

These carry extra details, such as which craft was downloaded and which plan was chosen.

Do this once for each name in the list below:

1. Go to **Variables → User-Defined Variables → New**.
2. Choose **Data Layer Variable** as the type.
3. Type the name exactly as shown into **Data Layer Variable Name**.
4. Use the same text as the variable's title (top left).
5. Click **Save**.

The six names:

- [ ] `craft_id`
- [ ] `craft_name`
- [ ] `craft_category`
- [ ] `subscribed`
- [ ] `plan`
- [ ] `payment_method`

---

## Step 4: Make the tag

1. Go to **Tags → New**. Name it `GA4 – Lovely events`.
2. Click Tag Configuration and choose **Google Analytics → Google Analytics: GA4 Event**.
3. Measurement ID: `G-H3EKQ9B1B1`
4. Event Name: click the small variable icon and pick **{{Event}}**.
5. Open **Event Parameters** and add these 6 rows:

   | Event parameter | Value            |
   |-----------------|------------------|
   | craft_id        | {{craft_id}}       |
   | craft_name      | {{craft_name}}     |
   | craft_category  | {{craft_category}} |
   | subscribed      | {{subscribed}}     |
   | plan            | {{plan}}           |
   | payment_method  | {{payment_method}} |

6. Open **More Settings → Ecommerce**. Tick **Send Ecommerce data** and leave Data source as **Data Layer**. This sends the purchase amount.
7. Under **Triggering**, pick `Lovely events`.
8. Click **Save**.

---

## Step 5: Test it

1. Click **Preview** at the top right and enter `https://lovely.diy`.
2. On the site that opens, **accept the cookie banner**. Nothing is tracked until you do.
3. Download a craft.
4. Go back to the Tag Assistant tab. A `download_craft` event should appear in the left column.
5. Click it. **GA4 – Lovely events** should be listed under "Tags Fired".

If the tag shows under "Tags Not Fired" instead, check that the trigger name in Step 2 is spelled exactly right.

---

## Step 6: Publish

1. Click **Submit** at the top right.
2. Version name: `Lovely events`.
3. Click **Publish**.

Nothing goes live until you publish.

---

## Step 7: In Google Analytics (optional, but worth it)

Open https://analytics.google.com and select the Lovely property.

1. **Check events are arriving.** Go to Reports → **Realtime** and download a craft on the site. The event shows within about a minute. Normal reports take 24–48 hours.
2. **Mark key events.** About a day after events start arriving, go to Admin → Data display → **Events**. Turn on "Mark as key event" for `sign_up` and `begin_checkout`. `purchase` is already a key event.
3. **Show craft names in reports.** Go to Admin → Data display → Custom definitions → **Create custom dimension**. Do it twice:
   - Name `Craft name`, scope **Event**, parameter `craft_name`
   - Name `Craft category`, scope **Event**, parameter `craft_category`

---

## What each event means

| Event | When it's sent | Details sent |
|---|---|---|
| `sign_up` | A new account is created | `method` (`google` or `email`) |
| `download_craft` | A craft is downloaded | craft_id, craft_name, craft_category, subscribed |
| `begin_checkout` | Someone presses pay on a plan | plan, payment_method |
| `purchase` | A payment succeeds | transaction id, amount, currency, plan (as ecommerce data) |
