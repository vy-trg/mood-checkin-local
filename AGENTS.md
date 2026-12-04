# Mood Check-in Local — Project Guidelines

- Stack: React + TypeScript (`strict: true`), Vite, IndexedDB (`mood-checkin-local`, version 1).
- Architecture: Local-first, no backend, no AI, no user accounts. Separate Presentation, Domain (pure functions), and Data layers.
- Principles: Reflect, not interpret. Never analyze free text, diagnose mental health, or claim causal relationships.
- Data & Licensing: GoEmotions (Apache 2.0), VnEmoLex (CC BY 4.0), Wiktionary (CC BY-SA), NRC VAD + Warriner. Never commit raw NRC VAD dataset files or derived restricted files to GitHub. Document sources and limitations on the About page.
- Safety & Demo Mode: Keep the support button always visible (Lifeline 13 11 14, Beyond Blue 1300 22 4636, 13YARN 13 92 76; emergency in Australia: 000) using Mindframe-aligned copy. Keep Demo Mode strictly in RAM, clearly labeled, and completely discarded on exit/reload.
- Language & Attribution: All architecture/system diagrams, code comments, and technical docs must be in English. Never add AI co-author lines, AI attribution, or session links to commits, PRs, or code.
