<p align="center">
  <img src="public/og.png" alt="Daha Yakın. Closer across the distance." width="100%" />
</p>

# Daha Yakın

**English** · [Türkçe](README.tr.md) · [Play the live demo](https://aramizda-iki-kalp.melih-02031.chatgpt.site/) · [Privacy](https://aramizda-iki-kalp.melih-02031.chatgpt.site/gizlilik)

[![CI](https://img.shields.io/github/actions/workflow/status/melih-kck/daha-yakin/ci.yml?branch=main&label=CI)](https://github.com/melih-kck/daha-yakin/actions/workflows/ci.yml)
[![MIT license](https://img.shields.io/github/license/melih-kck/daha-yakin)](LICENSE)

Daha Yakın is a mobile web game for long-distance couples. Two players join a private room from separate phones and play a mix of drawing games, word duels, guessing rounds and shared challenges. No account is required.

<details>
  <summary>Preview the mobile interface</summary>
  <p align="center"><img src="docs/mobile.png" width="320" alt="Create or join a room on a phone" /></p>
</details>

## Play on two phones

1. Open the demo on the first phone and select **Bir oda aç** to create a room.
2. Choose 4, 8, 12 or 16 rounds. Pick a preset or build a game pool. Choose a mixed, playful, romantic, reflective or bold mood.
3. On the second phone, select **Kodum var, katıl** and enter the short room code.
4. Play the shuffled rounds. Both phones share the turn order, timers, answers and results. Players can return to the same room after a disconnect.
5. Reveal the personal message at the end. The host can delete the room data from the final screen.

The host controls the game pool and competitive settings. Casual mode leaves room for conversation. Competitive mode adjusts scoring by game and adds double points, extra time, answer prediction and end-of-match awards.

## All 18 games

The table uses the Turkish names shown in the app.

| Category | Games |
| --- | --- |
| Quick decisions | Ne Kadar Uyumluyuz?, Hangimiz Daha Çok?, 5 Saniyede Cevapla, Hızlı Tur |
| Know your partner | Partnerini Tanıyor musun?, Beni Tahmin Et, Sıralamanı Karşılaştır |
| Conversation and stories | Gece Sohbeti, Bizim Arşiv, Bir Gün Biz, Emoji Şifresi |
| Shared challenges | Uzakta Ama Birlikte, Çiz ve Tahmin Et, Gizli Görev |
| Words and memory | Yasak Kelime, Kelime Zinciri, Hafıza Kartları |
| Custom questions and challenges | Bizim Gizli Paketimiz |

In **Kelime Zinciri**, each word starts with the last letter of the previous word. The first player to run out of time loses. In **Çiz ve Tahmin Et**, only the person drawing sees the prompt. **Yasak Kelime** asks players to describe a target without using the forbidden words.

**Gizli Görev** gives each player a different task to review together. In **Hafıza Kartları**, fewer moves win and time breaks ties.

## Architecture

```mermaid
flowchart LR
    A["Host phone"] <--> API["Cloudflare Worker API"]
    B["Partner phone"] <--> API
    API <--> DB["Cloudflare D1"]
```

| Layer | Implementation |
| --- | --- |
| Client | React 19, TypeScript and Vinext |
| Layout | Tailwind CSS 4 and custom responsive CSS |
| API | Cloudflare Workers-compatible routes |
| Storage | Cloudflare D1, Drizzle ORM and SQLite migrations |
| Mobile | Installable PWA with a web app manifest, icons, touch targets and responsive typography |

## Run locally

Use Node.js 22.13 or later.

```bash
git clone https://github.com/melih-kck/daha-yakin.git
cd daha-yakin
npm install
npm run dev
```

## Tests

```bash
npm test
npm run lint
```

The test command checks TypeScript types, builds the production bundle and runs the Node.js tests. GitHub Actions repeats these checks on updates to `main`. The v1.0.0 release also went through an end-to-end test on two physical phones. See the [changelog](CHANGELOG.md).

## Project layout

```text
app/      Screens, pages and room API routes
db/       D1 access and room state
drizzle/  Database migrations
lib/      Game catalog, scoring and shared rules
public/   Fonts, icons, PWA assets and social previews
tests/    Behavior checks and two-player flows
worker/   Background cleanup tasks
```

## Privacy and room lifecycle

The app asks for no email address, phone number or location. It stores answers for the shared game session and automatically clears rooms after 30 days of inactivity. Usage metrics exclude room codes, names, answers and device identifiers. See the [privacy and usage guide in Turkish](https://aramizda-iki-kalp.melih-02031.chatgpt.site/gizlilik).

## Contributing

Use the GitHub issue templates for bugs and suggestions. Read the [contribution guide](CONTRIBUTING.md) before submitting code.

Developed by [Melih Küçük](https://github.com/melih-kck). Released under the [MIT license](LICENSE).
