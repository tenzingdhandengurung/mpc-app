# MPC Member App: Build Plan

This is the build brief for the Meltdown Performance Center (MPC) member app. Claude Code should read this file before starting any work.

**Designs:** "MPC App Designs" canvas, https://claude.ai/artifact/BhpmF3HzsU15VH4gisgG7T (13 screens at 390 × 844, phone size). Match the layout, colours, fonts and wording exactly.

**The owner is not a coder.** Explain every step in plain English, ask before installing anything, and tell him what he needs to click or sign up for himself.

---

## 1. What the app is

The app is for MPC members. They book coach-led classes (HYROX, strength and conditioning, athlete conditioning), check in when they turn up, and earn coins. They choose which partner brand's wallet the coins go into, such as Nike, Puma, Huawei or Himalayan Java, and spend those coins on that brand's rewards. Coins are **earned, not bought**. Members can also compete on a leaderboard, join challenges and chat in the MPC Crew group. Coaches get their own view to see the day's roster and mark people in.

**Accounts:** members cannot sign up in the app. The front desk creates each account and the login details are emailed to the member.

## 1a. Brand look

- **Logo:** `assets/brand/meltdown-logo-filled.svg` is the main logo. `meltdown-logo-outline.svg` is a lighter version for big backgrounds. PNG copies of both are included.
- **Colours from the logo:** Meltdown gold `#FCB017` on near-black `#121212`. Use the gold for main buttons, coins and highlights. Where the designs use other colours, keep them only if they suit gold on black.

## 1b. How check-in and coins work (decided)

Coaches are busy during class, so they confirm attendance **after their classes for the day**, not on the spot.

1. The member taps **Check in** on a booked class, within a window around the class time (start with 15 minutes before to 30 minutes after).
2. They pick the brand wallet for their coins. The coins show as **pending (+10)**, not yet in the wallet.
3. When their classes are over, the coach opens **Today's roster** and ticks who actually came. They can also untick no-shows and add walk-ins.
4. Once ticked, the coins go into the chosen wallet and the streak updates. The member gets a push notification: "Coach confirmed your 6 AM HYROX. +10 coins added to Puma."
5. **Deadline:** coaches confirm by **11:59 PM the same day**. The admin portal shows any classes that weren't confirmed, and an admin can confirm them the next day. Nothing is approved automatically.
6. Only coins that have been confirmed count toward rewards, leaderboards and challenges.

## 2. Tech choices

| Part | Tool | Why |
| --- | --- | --- |
| App | Expo (React Native) + TypeScript | One codebase for iPhone and Android, with live preview on a phone through Expo Go |
| Logins | Firebase Authentication (email + password) | Simple and free to start |
| Data | Cloud Firestore | Real-time updates for the leaderboard, chat and class spots |
| Coin logic | Firebase Cloud Functions | Coins can only be added or spent on the server, so members can't cheat |
| Images | Firebase Storage | Class photos, brand logos, reward photos |
| Analytics | Firebase Analytics | Sign-ins, bookings, check-ins, rewards claimed |
| Store builds | Expo EAS Build + EAS Submit | Builds and uploads to both stores without Xcode |
| Backup | Private GitHub repository | Code is never lost and any developer can take over later |

## 3. Screens (from the designs)

| # | Screen | Design file | What it does | Data it reads / saves |
| --- | --- | --- | --- | --- |
| 1 | Log in | Login | Email + password, forgot password | Firebase Auth |
| 2 | Home: book a class | Main | Greeting, streak / coins / check-ins, current reward goal, brand challenge progress, class list by day (Book / Check in / Waitlist) | member, classes, bookings, goal |
| 3 | Class detail | ClassDetail | Time, coach, spots left, who's in, what to expect, free cancel cut-off, Book my spot | class, bookings |
| 4 | Check-in: pick a brand | CheckIn | After check-in: choose the brand wallet. Show +10 coins as **pending until the coach confirms** (see 1b) | checkins, wallets |
| 5 | Rewards: brand wallets | Rewards | Total coins and one card per brand wallet | wallets, brands |
| 6 | Brand rewards | BrandStore | One brand's rewards: claim, set as goal, sold out | rewards, wallet |
| 7 | Reward unlocked | Voucher | Celebration and stats, share to Instagram Story, post to group chat, voucher QR | claims |
| 8 | Leaderboard | Leaderboard | Monthly check-ins / streaks, top 3, your rank, Challenge button | monthly stats |
| 9 | Challenges | Challenges | Brand challenges to join, 1-on-1 member challenges, accept / decline | challenges |
| 10 | New challenge | NewChallenge | Pick opponent, stake 10–200 coins, pick wallet, send | challenges, wallets |
| 11 | Group chat | Feed | Notices, milestone posts, messages, Respect / Congratulate | messages |
| 12 | Coach: today's roster | Trainer | Coach's classes for the day. After class, tick who came (pending check-ins pre-ticked), untick no-shows, add walk-ins, then **Confirm class**, which releases the coins. Remind the coach in the evening if anything isn't confirmed | classes, bookings, checkins |
| — | Tab bar | TabBar | Book · Rewards · Leaders · Challenge · Chat | — |

## 4. Data (Firestore collections)

- **members**: name, initials, photo, role (member / coach / admin), streak, total check-ins, current goal (reward id)
- **classes**: type, coach, start and end time, capacity, photo, "what to expect" lines, cancel cut-off
- **bookings**: member, class, status (booked / waitlist / cancelled / attended)
- **coaches**: name, photo, bio. Added and edited from the admin portal only, never typed into the app's code
- **checkins**: member, class, time, brand wallet chosen, coins, status (pending / confirmed / rejected), confirmed by, confirmed at
- **brands**: name, logo, colour, active. Added from the admin portal, so partner brands can change without an app update. **Sample brands for now:** Puma, Huawei, Himalayan Java, BYD (logos in `assets/partners/`). Use these instead of Nike in the designs.
- **wallets**: member + brand → coin balance (changed by Cloud Functions only)
- **rewards**: brand, name, photo, coin price, stock, end date
- **claims**: member, reward, voucher code / QR, collected yes / no
- **challenges**: type (brand / member), rules, stake, wallet, players, scores, start / end, status
- **messages**: author, text, type (message / notice / milestone / challenge result), reactions

## 5. Build in phases (ship Phase 1 first)

**Phase 1: Book and check in.** Screens 1, 2, 3, 4 and 12, plus the tab bar. This is already a useful gym app.
**Phase 2: Earn and claim.** Screens 5, 6 and 7, with brand wallets and vouchers.
**Phase 3: Compete and share.** Screens 8, 9, 10 and 11.

Show each phase on the owner's phone through Expo Go before starting the next one.

## 6. Missing pieces, not in the designs yet

1. **Admin portal (web page for staff).** It covers members (create, send login), coaches (add, edit, photo), the class timetable, brands (name and logo upload), rewards and stock, confirmations that are still pending, and vouchers collected. Build the parts each phase needs: members, coaches, timetable and pending confirmations in Phase 1, then brands and rewards in Phase 2.
2. **Chat safety.** Apple and Google both require a way to report messages and block users in any chat, so add both to the group chat.
3. **Delete account.** Add a "delete my account" request in profile or settings. Apple expects this.
4. **Privacy policy page.** Both stores require one.
5. **Placeholders in the designs.** "Coach Name" comes from the coaches data. The "LOGO" boxes use the brand logos from the brands data. Class photos stay as placeholders until real photos are uploaded.
6. **Logo cleanup.** `byd.jpg` has a fake checkerboard "transparent" background baked into the image. Remove it, or show the logo on a white tile, until a clean file arrives. Show every brand logo on a white tile so it reads on the black background.

## 7. Prompt to start Claude Code

> Read BUILD_PLAN.md in this folder. Set up a new Expo app for the MPC member app and build Phase 1 to match my designs. Use sample data for now. Explain each step simply, and tell me when I need to do something myself, like scanning a QR code with Expo Go.
