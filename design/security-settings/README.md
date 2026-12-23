# Ecrin · Backup, private key and Settings

[Open the preview](index.html) from a checkout. Use the top controls for screen, dimensions, language, light and dark. On a password screen, tap the simulated password field, then Continue. The field cannot receive real credentials. Selecting a protected example still opens its password step first. All sample words are invented. The demonstration key is invalid. Copy feedback is simulated and never writes to the clipboard.

| Backup | Paper copy | Settings |
|---|---|---|
| ![First backup](screens/first.png) | ![Example only](screens/words.png) | ![Settings](screens/settings.png) |

## Claude review route

1. **First backup** → View my 12 words → password → sample words → I wrote it down → Check my paper copy. Later stays available. Use the numbered order from left to right and top to bottom. Paper comes first, Copy is a quiet secondary action and the warning appears once. Keep “Ecrin will never ask for them.”
2. **Paper check.** First time, use six choices in two columns for each of three positions. The design uses fixed demonstration positions 3, 7 and 11. The matching sample choices are brinor, orenza and calune. A mismatch keeps the question in place and asks for another look. A match includes a check and enables Continue. Only the last successful check produces the confirmed receipt. The quiz is a visual proposal. Preserve production verification strength, random positions, retries and authentication. Compare [one third](screens/correct.png), [two thirds](screens/second.png) and [confirmed](screens/done.png).
3. **Returning user.** The unchecked state leads to the paper flow or a check of an existing copy. Checked → Check my paper copy → password → type one sample word at a time. Test the [short keyboard](screens/typedCheck-short-keyboard.png) and [wrong word in French](screens/typedWrong-short-fr-light-keyboard.png). Use your physical keyboard in the prototype. Never enter real words. Revealing the words always goes through the password screen. Confirming moves the attention row into Security. No reliance on colour alone.
4. **Private key.** Security → Export private key → password → key for the named network and account. Warn once with “Anyone with this key can use this account. Never paste it on a website.” Keep the account-specific key separate from wallet recovery. Show one uninterrupted code value, with safe visual wrapping. For multiple networks repeat the network heading and key panel. Never truncate. Preserve the exact characters when copying. Production should say Copied only after the clipboard write succeeds. Swap the label in place for 1.7 s. Keep imported-key and separate-phrase account warnings from the wallet.
5. **Errors and privacy.** [Wrong password](screens/keywrong-short-fr-light-keyboard.png) stays in context with focus above the keyboard. A new attempt clears the error. [Wrong word](screens/mistake.png) never reveals the correct choice. Back and tab hiding discard preview reveal state. Keep production authentication and lifecycle protections. No password handling, clipboard access, persistence, wallet connection or destructive action is implemented here.

## Settings inventory

The base is Ecrin 0.30.179, extension/src/popup.js, settingsView. The brief counts 31 visible rows. The source has different rows by platform, account and store mode. This gallery shows the union of those destinations so every option can be reviewed. In production preserve existing visibility conditions, values, navigation and toggles.

| Destination | Existing choices |
|---|---|
| Security | Recovery phrase, auto-lock, Face ID or biometric unlock, Lock now, Safety including limits and freeze, Export private key |
| Accounts and apps | Switch account, contacts, monthly report, token permissions, connected sites, connected apps via WalletConnect, networks, Safe on Mainnet early access |
| Preferences | Currency, numbers, language, appearance, price alerts, notifications, sounds, haptics, collectibles, hide balances of $1 or less, coin order, open in tab, open as popup, open in side panel |
| Help and about | Help and support, report an issue or idea, What’s new with version and build, Safe guide, security and audits, crash reporting, website, privacy, terms |
| Separate removal path | All security settings → Remove wallet from this device → review. Keep the current device-specific copy, backup checks and final confirmation. The preview stops before removal. |

Keep the original options under each control, including time intervals, theme choices, language, precision and network modes. Chrome shortcuts are context-specific. Connected sites and WalletConnect are separate paths. The top level has two groups plus a conditional attention row. Direct security shortcuts stay visible. Some rows end at the design boundary. Keep the release version and “Not audited” in the shipped footer.

Review [Preferences](screens/prefs.png) and [French light](screens/prefs-fr-light.png). Show a trailing current value for choices, a switch for binary settings and a chevron for destinations. Actions have no invented selection. Switches change preview state only. Keep authentication, eligibility and permission checks in the app.

## Build sheet

- The Ecrin outline is 10 units on a 180-unit square around the filled inner diamond. At rest use 104 px, 80 on short phones, 64 above the keyboard. Ink #DFEBFF or #274FD6 on light. The track uses 22% opacity. Draw each third once over 360 ms with cubic-bezier(.2,.75,.2,1). Hold the last third until Finish opens confirmation. A wrong answer preserves completed segments. Reduced motion updates instantly. No loop.
- Six choices use a 10 px gap, 16 px corners and 58 px minimum height, 48 on short phones. Switches measure 44 × 26 with a 20 px thumb moving 18 px in 150 ms ease-out. The entire row toggles. Blue #3562FB indicates on. No movement under reduced motion.


- IBM Plex Sans 400, 500 and 600. IBM Plex Mono 500 for private material. Titles 27/31 px, header 17 px, body 15/22 px, rows 15 px, secondary 13 px, labels 11 px with 1.5 px spacing. Words 18 px on 48 px rows, 17 on 39 for 640 height. Key 17 px at 1.8 line height. The sample is divided into 23-character display runs. No spaces or line breaks are inserted into its underlying value.
- Current Ecrin blue light over #0C1A5A, #08134A and #071038. Text #FFFFFF and #C3CDF2. Warm warning #FFDA91, error #FFBABA, confirmed #78EDC6. Light #F7F9FF with #0B1537 and #425472, error #AB2B38 and confirmed #07644C.
- Horizontal padding 20 px, 16 at 360. Groups 20 px radius, words 22, field 16. Main pills 50 high, 46 compact. Minimum controls 44 × 44. Header 54 or 48 compact. Rows 56 or 52 compact. Stroke 1.6 px.
- Scroll the centre independently with the heading, decision and disclosure fixed. Keep the keyboard inside the available viewport, below Continue. Reduce illustration and spacing before letting the form scroll. Restore list position on Back. System keyboard drawings are for sizing only.
- Press 85 ms and release 150 ms ease-out. Open from 6 px below over 240 ms, return from 4 px above over 200 ms, cubic-bezier(.2,.75,.2,1). Interrupt on the next tap. No shaking, auto-advance or looping animation. Reduce motion to an instant state change with opacity feedback. Keep the copy label visible for the same interval.

## Review limits

26 presets × four sizes × English/French × dark/light = 416 Chromium layout checks. Phone sizes are 360 × 640, 360 × 780, 393 × 852 and 430 × 932. Short password and typed check screens include a simulated keyboard. Checked bounds, horizontal overflow, target sizes and field/error position. 64 scripted steps cover the first backup, error, completion and key routes. 22 protected preset checks cover both languages. Native keyboard behaviour, screen readers, device security and actual clipboard results still require testing in the implemented app.
