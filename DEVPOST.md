# ClueCloak: Devpost text

**Tagline:** Check a suspicious message or link, see the evidence, and learn what to look for.

## Inspiration

Scam advice usually comes as a list of tips. That's hard to use when a real message is on your screen telling you to hurry. We wanted to start from the message itself.

## What it does

Paste a message, add a screenshot or inspect a link. ClueCloak gives a calm assessment, quotes the exact words behind it, explains why they matter and suggests how to check another way. A practice mode uses made-up messages, including honest ones, to build the habit.

## How we built it

One Next.js and TypeScript app. The checks are fixed rules that run in the browser, so they work without an account or a key. Links are read as text and never opened. Screenshots are read on the device with Tesseract. If the site has an API key, Claude can explain the evidence in the context of the message.

## Challenges

A scam message can contain instructions aimed at an AI. So the AI can't change the rating, and its answer is rejected if it quotes something that isn't in the message or calls the message safe.

## What we learned

Honest uncertainty matters. "Low concern" isn't the same as "safe", and the app says so.

## Limits

ClueCloak doesn't catch every scam, sometimes flags honest messages, and doesn't replace official fraud reporting.

## What's next

Measuring it against real examples, more languages, and testing it with people who don't work in technology.

**Built with:** Next.js, React, TypeScript, Tailwind CSS, Tesseract.js, Claude API (optional), Vercel
