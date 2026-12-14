# dsh-focus-pomodoro

[English](README.md) · [简体中文](README.zh-CN.md)

**Deep-Work Pomodoro Timer, Procedural Web Audio Ambient Soundscapes & Automatic Agent Turn-End Chime for DeepSeek Harness (`0.2.2-rc.5+`).**

Zero bundled MP3s or third-party assets—all ambient soundscapes (Warm Brown Noise, Soft Rain, Harmonic Drone) and completion chimes are synthesized live via the Web Audio API.

## Features

- **Right-Sidebar Focus Studio & 28px Toolbar Modal**: `25/5`, `50/10`, and `15/3` presets, goal label, progress bar, and automatic break transitions.
- **100% Procedural Web Audio Synthesizer**: Brown noise, soft rain, and warm harmonic drone with volume slider—zero audio file bloat.
- **Automatic Agent Turn-End Chime**: Plays a subtle harmonic cue when an active DSH session finishes running (`running: true -> false`), so you can step back during long agent runs without polling the screen.
- **Persistent 7-Day Focus & Streak Tracker**: Stored locally under `$DSH_HOME/customizations/focus-pomodoro/sessions.json`.
- **Zero-Token Native Slash Commands**: `/focus-stats` and `/focus-log <minutes> [label]`.

## Install

Download `dsh-focus-pomodoro-0.1.0.tgz` from [Releases](https://github.com/kiive357q/dsh-focus-pomodoro/releases):

```bash
dsh plugin --profile desktop add ./dsh-focus-pomodoro-0.1.0.tgz
```

## License

MIT © 2026 kiive357q
