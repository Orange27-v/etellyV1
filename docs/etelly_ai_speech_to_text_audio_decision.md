# Etelly AI — Speech-to-Text & Audio Decision

## Direct Choice

* **Use Deepgram for Speech-to-Text (STT):** Make Deepgram the primary streaming transcription engine rather than relying on built-in Windows/C# speech libraries (`System.Speech` or WinRT dictation).
* **Skip Text-to-Speech (TTS):** Etelly is a visual teleprompter overlay; reading responses on-screen avoids audio playback risk during live AI interviews and saves engineering effort.

## Why Deepgram Fits Etelly

* **Accuracy on Technical Terms & Fast Speech:** AI-training screening interviews and technical assessments (such as Mercor, coding, STEM, and RLHF) frequently include rapid delivery, acronyms, and domain vocabulary where native Windows speech engines tend to struggle.
* **Consistent Behavior Across Machines:** Cloud streaming avoids differences in installed Windows speech packs, locales, and OS dictation settings across user devices.
* **Low Cost Relative to Plan Pricing:** Pay-as-you-go streaming STT costs only a fraction of a dollar per 30-minute session compared to **Starter (₦15,000)** and **Standard (₦25,000)** credit plans.

## Margin Guardrails for STT Usage

* **Stream Only When Active:** Open and stream audio only during active interview/listening sessions rather than continuously in the background.
* **Meter Audio Alongside Tokens:** Factor active STT streaming minutes into credit consumption alongside LLM input/output tokens so long sessions stay profitable.