# ClueCloak

ClueCloak helps people judge suspicious messages and links, and learn safer habits. Paste a message or a web address. It shows common warning signs, the exact words behind each one, and how to check for yourself.

It's an assistant. It can't tell you for certain that something is safe or malicious.

## What it does

| | How it works | Needs an API key |
| --- | --- | --- |
| **Message check** | Fixed rules look for ten kinds of warning sign, quote the words that matched, and explain them. The result is "Low concern", "Needs a closer look" or "High risk", with next steps. | No |
| **Screenshots** | Text is read on your device from PNG, JPG, WebP, GIF or BMP images. You can correct it before checking. | No |
| **Link inspection** | Takes a web address apart and points out misspelled or borrowed brand names, misleading beginnings, bare numbers, shorteners and other unusual structure. | No |
| **Practice** | Six made-up messages, two of them honest. Mark the warning signs, read why, see your score and try again. | No |
| **Explain with AI** | An extra button on a message result. Claude explains the evidence the rules found, in the context of that message. | Yes |

The ten signs are pressure to act fast, impersonation, requests for money, requests for private details, unusual links, unexpected rewards, secrecy, moves to a new contact, risky files or apps, and text aimed at an AI checker.

## Run it

You need Node.js 24.

```bash
npm install
npm run dev
```

Open http://localhost:3030. No key, account or database is needed.

## AI

AI is off unless you set it up. Without it, the button isn't shown and the site says that no AI is used.

To turn it on, copy `.env.example` to `.env.local`, set `ANTHROPIC_API_KEY` and restart. The key comes from the [Claude Console](https://platform.claude.com/settings/keys) and is billed there. The default model, Claude Opus 5.6, needs an account with 30-day data retention.

For local work with the `ant` command line tool, setting `ANTHROPIC_PROFILE` to a signed-in profile also turns AI on. A sign-in alone doesn't, so AI can't start costing money by surprise.

**A Claude subscription can't be used here.** It covers Claude's own apps, and Anthropic [doesn't let](https://code.claude.com/docs/en/legal-and-compliance) other apps send their users' requests through a plan. Max, Ultra and Team plans do include [monthly API credits](https://platform.claude.com/docs/en/about-claude/api-credits-for-subscribers), which you claim by linking a Console account.

### What the AI may and may not do

- It explains evidence that the rules already found. It can't add findings, change the rating or write the next steps.
- It receives the message as quoted, untrusted data and has no tools, so instructions inside a message have nothing to act on.
- Its answer must match a fixed JSON format, with exactly one explanation for each piece of evidence. ClueCloak rejects an answer that quotes words or links that aren't in the message, or that calls the message safe.
- If it fails or is rejected twice, the page says so. The rule-based result doesn't depend on it.

## Privacy

- Messages, links and screenshots aren't saved. They exist in the page until you close or reload it.
- Message, screenshot and link checks run in the browser. Nothing you paste is sent to a server unless you choose **Explain with AI**. Then the text goes to this server and on to Anthropic, which may keep it for up to 30 days. This server doesn't save or log it.
- Links are never opened, fetched, previewed or looked up. The browser is told to connect only to this site.
- There are no accounts, cookies or analytics in the app. The browser stores your light or dark setting, plus practice scores (date and points only) if you choose to save them.
- The API key stays on the server. The build fails if browser code tries to import the AI module.

A host such as Vercel keeps its own request logs, which include visitors' IP addresses but not message text.

## Known limitations

- Rules match patterns. They miss scams with unusual wording and sometimes flag honest messages.
- Because AI only explains what the rules find, it doesn't catch scams that the rules miss.
- The rules understand English and a short list of well-known company names.
- Link inspection reads structure only. A normal-looking address can still lead to a harmful site, and ClueCloak doesn't know whether an address has been reported.
- Working out who controls an address is approximate for some country endings.
- Screenshot text can contain mistakes, especially in links.
- ClueCloak hasn't been measured against a large set of real messages, so it doesn't give an accuracy figure.
- It doesn't replace your bank, the police or your country's fraud reporting service.

## Deploy to Vercel

Vercel detects Next.js, so there is no `vercel.json`, and the free Hobby plan is enough.

**Update a connected project:** push to `main`. Vercel builds and publishes it.

```bash
git push origin main
```

**Set up a new project:** go to [vercel.com/new](https://vercel.com/new), pick the repository, keep the detected settings and choose **Deploy**.

### Environment variables

None are required.

| Name | What it does | Type in Vercel |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | Adds **Explain with AI** | Secret |
| `ANTHROPIC_MODEL` | Changes the model. Defaults to `claude-opus-5-6` | Config |
| `CLUECLOAK_AI` | `off` turns AI off, even with a key | Config |

Add them for **Production** under **Settings > Environment Variables**, then redeploy. Never put `NEXT_PUBLIC_` in front of a name, because that would copy the value into the browser code.

### If you turn on AI, limit how often it can be used

ClueCloak has no sign-in, so anyone with the link can spend your API credit. Set a monthly spend limit in the Claude Console. In the Vercel project, open **Firewall > Configure > + New Rule**:

1. If **Request Path** equals `/api/explain`.
2. Then **Rate Limit**, fixed window, 10 minutes, 20 requests, by IP address.
3. Save the rule, then **Review Changes > Publish**.

## How it's built

One Next.js app with TypeScript and Tailwind CSS, made for the ForgeHacks AI + Cybersecurity track.

```
Browser
   |-- rules.ts      message rules, rating and summary
   |-- signs.ts      explanations and next steps
   |-- links.ts      reads addresses as text
   |-- ocr.ts        screenshot to text (Tesseract, on the device)
   |-- lessons.ts    made-up practice messages
   `-- progress.ts   scores, only if saved
   |
   | only after "Explain with AI"
   v
/api/explain
   `-- ai.ts         finds the evidence again, asks Claude, checks the answer
```

`scripts/copy-ocr.mjs` copies the screenshot reader into `public/ocr/` before each start and build.

## Checks

```bash
npm test
npm run typecheck
npm run lint
npm run build
```

The AI tests use the real SDK against a local stand-in for the Claude API.

## Short demo

1. On **Check**, choose **Parcel fee**, then **Check message**. Read the rating, the next steps and the quoted evidence.
2. Go back and choose **Sign-in code** to see an ordinary message rated "Low concern", without a promise that it's safe.
3. Open the **Link** tab and inspect `https://paypal.com.account-check.example/login`.
4. Open **Practice** and mark the warning signs in the first message.
