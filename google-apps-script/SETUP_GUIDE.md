# TS-FLD Billing System — Google Apps Script Setup & Deployment Guide

## 1. Create the Apps Script Project
1. Sign in to the **single designated central Google account** (`fld.ts27@gmail.com`).
2. Go to [https://script.google.com](https://script.google.com) and click **New Project**.
3. Rename the project to **TS-FLD Billing System**.

## 2. Add the Project Files
1. Replace the default `Code.gs` content with the downloaded `Code.gs` file.
2. Click the **+** icon next to **Files** → choose **HTML** and create each file with the exact name (without `.html`):
   - `Index`
   - `Styles`
   - `JavaScript`
   - `Admin`
3. Paste each corresponding file's contents and press **Save (Ctrl/Cmd + S)**.

## 3. Initialize Google Sheets & Google Drive
1. In the top toolbar of Apps Script, select the function **`setupSystem`**.
2. Click **Run** and approve the Google permissions prompt for the central owner account.
3. This automatically creates:
   - A private Google Spreadsheet with all 6 tabs: `Members`, `Bills`, `Bill Assignments`, `Transactions`, `Settings`, `Activity Logs`
   - Private Google Drive folders: `TS-FLD Billing System / Payment Proofs / Year / Month / Bill Type /`
   - Private `Official QR Codes` folder
4. Time zone is automatically set to `Asia/Bangkok` and currency to Thai Baht (`฿ / THB`).

## 4. Deploy as a Web App
1. Click **Deploy** → **New deployment**.
2. Click the gear icon → choose **Web app**.
3. Configure:
   - **Execute as**: `Me` (the designated central account owner)
   - **Who has access**: `Anyone` *(so department members do not need to sign in to personal Google accounts)*
4. Click **Deploy** and copy the Web App URL to share with members.

## 5. First-Run Administrator Configuration
1. Open the Web App URL → **Settings** → **Open Admin Portal**.
2. On the first visit, create your strong administrator password (minimum 8 characters).
3. Inside Admin Settings:
   - Update your real **Bank Name**, **Account Holder**, and **Account Number**.
   - Upload your official **PromptPay / Bank Payment QR Code**.
   - Add department members (nicknames only) and create monthly bills.

## 6. Testing Checklist
- [ ] Run `setupSystem()` and verify all 6 tabs appear in Google Sheets.
- [ ] Open the Web App URL in an incognito window without signing into Google — confirm dashboard loads cleanly.
- [ ] Toggle `EN | TH` and refresh — confirm selected language persists locally.
- [ ] Submit a Cash payment with a camera photo — confirm file is saved privately in `Payment Proofs/Year/Month/BillType/`.
- [ ] Submit a Bank Transfer payment — confirm account copy button and real uploaded QR code appear.
- [ ] Confirm pending payments do **not** increase total verified collections until approved by the admin.
- [ ] Test rejecting a submission — confirm a rejection reason is required and visible in Payment Status lookup.
- [ ] Verify ordinary members cannot access Google Sheets or private Google Drive receipt links directly.
