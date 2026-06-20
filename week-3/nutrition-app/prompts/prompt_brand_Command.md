# Prompt 2: Create Your Own `/my-brand` Command

Copy and paste the following into Claude Code:

```
Context: I run a tech training company called "Clouducate" specializing in Cloud, Data, and AI training. I want to create a reusable slash command called /clouducate-brand so that every time I use Claude, it already knows my brand identity and applies it to everything it creates for me.

Instruction: Create a /clouducate-brand command that stores my full brand identity. Whenever I or Claude use this command, it should apply my brand colors, fonts, tone of voice, and vocabulary rules to any content — emails, social posts, web pages, documents, course brochures, anything.

Input:
- Business name: Clouducate
- Tagline: "Elevating Minds, Empowering Futures in the Cloud and Beyond"
- Brand colors: Sky Blue #4FC3F7 (primary — headings, icons, accents), Deep Navy #1A237E (backgrounds, section headers), Red Accent #E53935 (CTAs, highlights, links), Clean White #FFFFFF (backgrounds, cards)
- Fonts: Montserrat for headings, Open Sans for body text
- Tone of voice: Energetic, confident, approachable — like a tech expert who makes complex topics simple and exciting. We call ourselves "EnterT(r)ainers" — expert trainers who make learning entertaining.
- Words we use: upskill, transform, hands-on, real-world, career-ready, future-proof, cloud-native, data-driven, AI-powered
- Words we avoid: boring, lectures, theoretical, outdated, cheap, basic, easy money, get rich quick
- Closing phrases: "Let's build your cloud career.", "Your future is data-driven.", "Upskill. Transform. Lead."
- Key differentiators to weave into content: 20+ certifications across AWS/Azure/GCP, EnterT(r)ainer teaching method, Corporate + Individual training, In-person / Virtual / Hybrid formats, TechLaunch campus program for college students

Output: A working /clouducate-brand command that I can use in any project going forward.
```

---

## After Claude creates it

Exit and relaunch Claude Code so it picks up the new command:

```
/exit
```

```bash
claude
```

Then verify by typing:

```
/my-brand
```

You should see `my-brand` listed. Now it's available in every project you open.