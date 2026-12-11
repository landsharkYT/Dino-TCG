# Account UI wording for approval

Status: approved as the implementation baseline. Approved design decisions are in accounts-and-saved-decks-plan.md. No application implementation is included. The HTML mockup uses fictional accounts and decks.

## Navigation and authentication

| Surface | Text |
| --- | --- |
| Navigation | Card database · Deck builder · My decks · Account · Editor · Manage accounts · Citations · Log out |
| Visibility | Editor appears for designers and owners with designer access. Manage accounts appears only for owners. Guests see Log in and Create account. |
| Login | Log in |
| Login fields | Username · Password |
| Password visibility | Show password · Hide password |
| Login actions | Log in · Create account · Forgot password? |
| Login failure | Invalid username or password. |
| Suspended login | This account is suspended. |
| Registration | Create account |
| Registration fields | Username · Display name · Email · Password · Confirm password |
| Registration explanation | Your email stays private. Verify it to save decks to your account. |
| Registration actions | Create account · Back to login |
| Registration success | Check your email to verify your account. |
| Username collision | That username is taken. |
| Email collision / registration rejection | Unable to create this account. Try logging in or resetting your password. |
| Password mismatch | Passwords do not match. |
| Verification screen | Verify your email |
| Verification explanation | Check your inbox for a verification link. |
| Verification actions | Resend email · Change email · Log out |
| Verification sent | Verification email sent. |
| Verification complete | Email verified. You can now save decks to your account. |
| Invalid verification | This verification link is invalid or has expired. Request another email. |
| Unverified deck save | Verify your email before saving decks to your account. |
| Recovery screen | Reset password |
| Recovery fields/actions | Email · Send reset link · Back to login |
| Recovery response | If an account uses that email, a reset link will arrive shortly. |
| New password fields/actions | New password · Confirm new password · Reset password |
| Invalid reset | This reset link is invalid or has expired. Request another link. |
| Reset success | Password changed. Log in with your new password. |

## Shared validation and service messages

| Situation | Text |
| --- | --- |
| Required field | Enter {field}. |
| Invalid email | Enter a valid email address. |
| Username rules | Use 3–30 letters, numbers or underscores. |
| Display name rules | Use 1–40 characters. |
| Password rules | Use 15–128 characters. |
| Deck name limit | Use no more than 40 characters. |
| Display defaults | Use the username as the initial display name. Untitled deck remains the empty deck-name default. |
| Request in progress | Logging in… · Creating account… · Sending… · Saving… · Deleting… |
| Request throttled | Too many attempts. Try again later. |
| Unexpected failure | Something went wrong. Try again. |
| Lost session | Your session expired. Log in again. |
| Permission failure | You do not have permission to do this. |
| Reauthentication | Confirm your password to continue. |
| Email delivery failure | We could not send the email. Try again. |

Field constraints above are proposals for approval. Display errors beside the affected field. Translate library errors into these messages; never expose raw provider errors, reset tokens or credentials.

## My decks and saving

| Surface | Text |
| --- | --- |
| Library heading | My decks |
| Library summary | {count} of 100 decks |
| Library actions | New deck · Import JSON · Export decks · Import browser decks |
| Empty library | You have no saved decks. |
| Deck list columns | Name · Cards · Status · Updated · Actions |
| Deck status | Legal · Incomplete · Needs changes |
| Deck actions | Open · Rename · Duplicate · Export JSON · Delete |
| Editor actions | Save deck · Back to my decks |
| Save state | Unsaved changes · Saved |
| Save success | Deck saved. |
| Local draft state | Unsaved changes are stored in this browser for this account. |
| Offline message | You are offline. Your changes are stored in this browser. Save again when connected. |
| Capacity | You have reached the 100-deck limit. Delete a deck before adding another. |
| Conflict heading | This deck changed on another device |
| Conflict message | Your changes have not been saved. Save them as a new deck or load the latest saved version. |
| Conflict actions | Save as new deck · Load latest · Cancel |
| Load latest confirmation | Discard your unsaved changes and load the latest saved version? |
| Missing card | {name} is unavailable. Replace or remove it to make this deck legal. |
| Invalid deck | This deck can be saved, but it is not legal for play. |
| Delete confirmation | Delete “{name}”? |
| Delete explanation | This removes the deck from your account. |
| Delete actions | Delete deck · Cancel |
| Delete success | Deck deleted. |
| Rename form | Rename deck · Name · Save · Cancel |
| Browser import heading | Import browser decks |
| Browser import explanation | Choose decks to copy into your account. The originals will stay in this browser. |
| Browser import actions | Select all/Clear Selection · Import selected · Skip |
| Import success | Imported {count} decks. |
| Import failure | No decks were imported. Try again. |
| Import capacity | These decks exceed your 100-deck limit. Select fewer decks. |
| Repeat browser import | These decks were already imported into this account. Import again as copies? |
| Import actions | Import copies · Cancel |
| Invalid JSON | This file is not a supported deck export. |
| Sharing action | Copy share link |
| Sharing success | Share link copied. |
| Sharing failure | Could not copy the link. Copy it from the field below. |
| Shared snapshot action | Save a copy |
| Leave with changes | Your deck has unsaved changes. Are you sure you want to leave? |
| Leave actions | Stay · Discard changes |
| Logout with changes | You have unsaved deck changes. Save them before logging out, or discard them and log out. |
| Logout actions | Save and log out · Discard and log out · Cancel |
| Browser storage failure | Your browser could not store this draft. Export it before leaving. |

Existing card-count and copy-limit validation remains. Incomplete decks and unavailable selections are retained. Import is atomic, including the capacity check. Server conflicts never overwrite silently. Logout proceeds only after successful saving or explicit discard.

## Account settings

| Surface | Text |
| --- | --- |
| Page heading | Account |
| Sections | Profile · Email · Password · Two-factor authentication · Active sessions · Export and delete |
| Profile fields/actions | Username · Display name · Save display name |
| Username explanation | Your login username cannot be changed here. |
| Profile success | Display name saved. |
| Email fields/actions | Email · New email · Current password · Change email |
| Email status | Verified · Not verified · Verification pending |
| Email change response | Check your new email address to confirm this change. |
| Password fields/actions | Current password · New password · Confirm new password · Change password |
| Incorrect current password | Current password is incorrect. |
| Password change success | Password changed. |
| Session columns | Device · Last active · Actions |
| Session labels/actions | This device · Unknown device · Log out session · Log out everywhere |
| Session result | Session logged out. |
| Global logout confirmation | Log out all devices, including this one? |
| Global logout actions | Log out everywhere · Cancel |
| Export action | Export my decks |
| Deletion action | Delete account |
| Deletion heading | Delete your account? |
| Deletion message | This deletes your account and all decks saved to it. Shared deck links remain usable. |
| Backup explanation | Deleted data may remain in retained backups until those backups expire. |
| Deletion fields/actions | Current password · Delete account · Cancel |
| Deletion result | Account deleted. |
| Last owner protection | Assign another owner before deleting this account or removing its owner access. |

The backup explanation needs an actual approved retention period before launch. A design approval does not change Pi backup retention. Security-sensitive changes follow the approved recent-authentication requirement.

## Two-factor authentication

| Surface | Text |
| --- | --- |
| Challenge heading | Two-factor authentication |
| Challenge fields/actions | Authentication code · Verify · Use a recovery code · Back to login |
| Invalid challenge | That code is invalid or has expired. |
| Recovery challenge | Recovery code · Verify · Use an authentication code |
| Setup heading | Set up two-factor authentication |
| Setup explanation | Scan this code with your authenticator app, then enter its six-digit code. |
| Setup alternative | Enter setup key manually |
| Setup fields/actions | Authentication code · Enable two-factor authentication |
| Mandatory setup | Owners and designers must enable two-factor authentication. |
| Backup heading | Save your recovery codes |
| Backup explanation | Each code can be used once if you lose access to your authenticator app. |
| Backup actions | Download recovery codes · I have saved my recovery codes |
| Status/actions | Enabled · Not enabled · Set up · Replace recovery codes · Disable |
| Disable confirmation | Disable two-factor authentication? |
| Privileged disable restriction | Remove owner and designer access before disabling two-factor authentication. |
| Replace confirmation | Replace your recovery codes? Your previous codes will stop working. |
| No recovery method | If you have lost your authenticator and recovery codes, contact the site owner. |

Recovery-code setup and verification must complete before privileged access is usable. Showing an Enable button does not grant privileges. Owner recovery needs a separately reviewed operator procedure; email recovery alone must not bypass the second factor.

## Owner administration

| Surface | Text |
| --- | --- |
| Page heading | Manage accounts |
| Search | Search username or display name |
| Columns | Username · Display name · Access · Status · Created · Actions |
| Roles/status | Player · Designer · Owner · Active · Suspended |
| Actions | Suspend · Restore access · Log out all sessions · Grant designer access · Remove designer access |
| Suspension confirmation | Suspend {username}? They will be logged out and unable to sign in. |
| Suspension actions | Suspend account · Cancel |
| Suspension success | Account suspended. |
| Restore confirmation | Restore access for {username}? |
| Restore actions | Restore access · Cancel |
| Restore success | Account access restored. |
| Designer grant confirmation | Grant designer access to {username}? They will be able to change the card catalog after enabling two-factor authentication. |
| Designer removal confirmation | Remove designer access from {username}? |
| Role actions | Grant designer access · Remove designer access · Cancel |
| Role success | Account permissions updated. |
| Session revocation confirmation | Log out all sessions for {username}? |
| Empty search | No accounts match this search. |

Do not show password hashes, credentials or email addresses in the account table. Owner grants and emergency owner recovery remain controlled operator actions in this release. Suspension and role removal take effect on existing sessions. These administrative behaviors are proposals requiring approval with the wording.

## Transactional emails

| Email | Subject and body |
| --- | --- |
| Verification | **Verify your DinoTCG email** — Verify your email address to save decks to your account. **Verify email**. If you did not create this account, you can ignore this email. |
| Password reset | **Reset your DinoTCG password** — Use this link to choose a new password. **Reset password**. If you did not request this, you can ignore this email. |
| Email change, new address | **Confirm your DinoTCG email change** — Confirm this email address for your DinoTCG account. **Confirm email**. If you did not request this change, do not confirm it. |
| Email change, old address | **Your DinoTCG email was changed** — The email address for your account was changed. If you did not make this change, contact the site owner. |

Link lifetimes must match the configured library behavior. Emails and logs must not contain passwords or recovery codes. Sender address and the site-owner contact address remain configuration prerequisites.
