/* ==========================================================================
   BLACKWATER — procedural audio engine
   Every sound in the game is synthesized with the Web Audio API.
   ========================================================================== */

(function () {
  "use strict";

  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const rand = (min, max) => min + Math.random() * (max - min);

  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.ready = false;
      this.masterVolume = 0.8;
      this.muted = false;
      this.creakTimer = 9;
      this.heartbeatTimer = 0;
      this.heartbeatBpm = 0;
      this.heartbeatVolume = 0;
      this.tension = 0;
      this.rainMood = "title";
      this.noiseBuffer = null;
      this.intensity = 0;
    }

    /* ------------------------------------------------------------------ */
    /* Setup                                                               */
    /* ------------------------------------------------------------------ */

    init() {
      if (this.ctx) {
        this.resume();
        return;
      }
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        const ctx = new AC();
        this.ctx = ctx;

        // Master chain
        this.master = ctx.createGain();
        this.master.gain.value = this.masterVolume;
        this.compressor = ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -16;
        this.compressor.knee.value = 22;
        this.compressor.ratio.value = 6;
        this.compressor.attack.value = 0.004;
        this.compressor.release.value = 0.22;
        this.master.connect(this.compressor);
        this.compressor.connect(ctx.destination);

        // Effects / sub-buses
        this.sfxBus = ctx.createGain();
        this.sfxBus.gain.value = 1.0;
        this.sfxBus.connect(this.master);

        this.ambBus = ctx.createGain();
        this.ambBus.gain.value = 1.0;
        this.ambBus.connect(this.master);

        this.reverb = ctx.createConvolver();
        this.reverb.buffer = this._makeImpulse(2.9, 2.6);
        this.reverbGain = ctx.createGain();
        this.reverbGain.gain.value = 0.55;
        this.reverb.connect(this.reverbGain);
        this.reverbGain.connect(this.master);

        // Shared noise buffer
        const len = Math.floor(ctx.sampleRate * 2.5);
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        this.noiseBuffer = buf;

        this._buildAmbient();
        this.ready = true;
        this.setRainMood(this.rainMood, 0.05);
        this.resume();
      } catch (err) {
        console.warn("Audio unavailable:", err);
        this.ctx = null;
        this.ready = false;
      }
    }

    resume() {
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
    }

    setMasterVolume(v) {
      this.masterVolume = clamp(v, 0, 1);
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(this.muted ? 0 : this.masterVolume, this.ctx.currentTime, 0.05);
      }
    }

    toggleMute() {
      this.muted = !this.muted;
      this.setMasterVolume(this.masterVolume);
      return this.muted;
    }

    _makeImpulse(seconds, decay) {
      const ctx = this.ctx;
      const rate = ctx.sampleRate;
      const length = Math.floor(rate * seconds);
      const impulse = ctx.createBuffer(2, length, rate);
      for (let ch = 0; ch < 2; ch++) {
        const data = impulse.getChannelData(ch);
        for (let i = 0; i < length; i++) {
          const t = i / length;
          data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay);
        }
      }
      return impulse;
    }

    _noiseSource(offset) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;
      src.loopStart = 0;
      src.loopEnd = this.noiseBuffer.duration;
      if (offset && this.ctx && this.noiseBuffer) src.loopEnd = this.noiseBuffer.duration;
      return src;
    }

    _panNode(pan) {
      const p = clamp(pan || 0, -1, 1);
      if (this.ctx.createStereoPanner) {
        const node = this.ctx.createStereoPanner();
        node.pan.value = p;
        return node;
      }
      const g = this.ctx.createGain();
      g.gain.value = 1;
      return g;
    }

    _route(node, opts) {
      const o = opts || {};
      node.connect(this.sfxBus);
      if (o.wet) {
        const send = this.ctx.createGain();
        send.gain.value = o.wet;
        node.connect(send);
        send.connect(this.reverb);
      }
      return node;
    }

    /* ------------------------------------------------------------------ */
    /* Persistent ambient layers                                           */
    /* ------------------------------------------------------------------ */

    _buildAmbient() {
      const ctx = this.ctx;
      const now = ctx.currentTime;

      // --- Rain: high hiss layer ---
      this.rainSrc = this._noiseSource(true);
      this.rainHighpass = ctx.createBiquadFilter();
      this.rainHighpass.type = "highpass";
      this.rainHighpass.frequency.value = 850;
      this.rainLowpass = ctx.createBiquadFilter();
      this.rainLowpass.type = "lowpass";
      this.rainLowpass.frequency.value = 5600;
      this.rainGain = ctx.createGain();
      this.rainGain.gain.value = 0;
      this.rainSrc.connect(this.rainHighpass);
      this.rainHighpass.connect(this.rainLowpass);
      this.rainLowpass.connect(this.rainGain);
      this.rainGain.connect(this.ambBus);
      this.rainSrc.start(0);

      // --- Rain: low gutter rumble ---
      this.rainRumbleSrc = this._noiseSource(true);
      this.rainRumbleFilter = ctx.createBiquadFilter();
      this.rainRumbleFilter.type = "lowpass";
      this.rainRumbleFilter.frequency.value = 320;
      this.rainRumbleGain = ctx.createGain();
      this.rainRumbleGain.gain.value = 0;
      this.rainRumbleSrc.connect(this.rainRumbleFilter);
      this.rainRumbleFilter.connect(this.rainRumbleGain);
      this.rainRumbleGain.connect(this.ambBus);
      this.rainRumbleSrc.start(0);

      // --- Wind ---
      this.windSrc = this._noiseSource(true);
      this.windFilter = ctx.createBiquadFilter();
      this.windFilter.type = "bandpass";
      this.windFilter.frequency.value = 240;
      this.windFilter.Q.value = 0.9;
      this.windGain = ctx.createGain();
      this.windGain.gain.value = 0;
      this.windLfo = ctx.createOscillator();
      this.windLfo.frequency.value = 0.11;
      this.windLfoGain = ctx.createGain();
      this.windLfoGain.gain.value = 0.018;
      this.windLfo.connect(this.windLfoGain);
      this.windLfoGain.connect(this.windGain.gain);
      this.windSrc.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.ambBus);
      this.windSrc.start(0);
      this.windLfo.start(0);

      // --- Sub drone ---
      this.droneGain = ctx.createGain();
      this.droneGain.gain.value = 0;
      this.droneFilter = ctx.createBiquadFilter();
      this.droneFilter.type = "lowpass";
      this.droneFilter.frequency.value = 190;
      this.droneFilter.Q.value = 2.2;
      this.droneFilter.connect(this.droneGain);
      this.droneGain.connect(this.ambBus);
      this.droneOscs = [];
      [41.2, 55.0, 61.7, 82.4].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        osc.type = i === 3 ? "sine" : "triangle";
        osc.frequency.value = freq;
        const g = ctx.createGain();
        g.gain.value = i === 3 ? 0.12 : 0.3;
        osc.connect(g);
        g.connect(this.droneFilter);
        osc.start(0);
        this.droneOscs.push(osc);
      });
      this.droneLfo = ctx.createOscillator();
      this.droneLfo.frequency.value = 0.045;
      this.droneLfoGain = ctx.createGain();
      this.droneLfoGain.gain.value = 0.012;
      this.droneLfo.connect(this.droneLfoGain);
      this.droneLfoGain.connect(this.droneGain.gain);
      this.droneLfo.start(0);

      // --- Electrical hum (after power is restored) ---
      this.humGain = ctx.createGain();
      this.humGain.gain.value = 0;
      this.humGain.connect(this.ambBus);
      [60, 120, 180].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        osc.type = i === 0 ? "sine" : "triangle";
        osc.frequency.value = freq;
        const g = ctx.createGain();
        g.gain.value = i === 0 ? 0.5 : 0.12 / i;
        osc.connect(g);
        g.connect(this.humGain);
        osc.start(0);
      });

      // --- Enemy breath / presence layer ---
      this.enemyPanner = this._panNode(0);
      this.enemyPanner.connect(this.sfxBus);
      this.enemyBreathGain = ctx.createGain();
      this.enemyBreathGain.gain.value = 0;
      this.enemyBreathGain.connect(this.enemyPanner);

      this.enemyBreathSrc = this._noiseSource(true);
      this.enemyBreathFilter = ctx.createBiquadFilter();
      this.enemyBreathFilter.type = "bandpass";
      this.enemyBreathFilter.frequency.value = 540;
      this.enemyBreathFilter.Q.value = 0.75;
      this.enemyBreathSrc.connect(this.enemyBreathFilter);
      this.enemyBreathFilter.connect(this.enemyBreathGain);
      this.enemyBreathSrc.start(0);

      this.enemyLowOsc = ctx.createOscillator();
      this.enemyLowOsc.type = "sawtooth";
      this.enemyLowOsc.frequency.value = 43;
      this.enemyLowFilter = ctx.createBiquadFilter();
      this.enemyLowFilter.type = "lowpass";
      this.enemyLowFilter.frequency.value = 150;
      this.enemyLowGain = ctx.createGain();
      this.enemyLowGain.gain.value = 0.26;
      this.enemyLowOsc.connect(this.enemyLowFilter);
      this.enemyLowFilter.connect(this.enemyLowGain);
      this.enemyLowGain.connect(this.enemyBreathGain);
      this.enemyLowOsc.start(0);

      this.enemyBreathLfo = ctx.createOscillator();
      this.enemyBreathLfo.frequency.value = 0.34;
      this.enemyBreathLfoGain = ctx.createGain();
      this.enemyBreathLfoGain.gain.value = 0.014;
      this.enemyBreathLfo.connect(this.enemyBreathLfoGain);
      this.enemyBreathLfoGain.connect(this.enemyBreathGain.gain);
      this.enemyBreathLfo.start(0);

      // --- Chase / tension layer ---
      this.chaseGain = ctx.createGain();
      this.chaseGain.gain.value = 0;
      this.chaseFilter = ctx.createBiquadFilter();
      this.chaseFilter.type = "lowpass";
      this.chaseFilter.frequency.value = 420;
      this.chaseFilter.Q.value = 3.5;
      this.chaseFilter.connect(this.chaseGain);
      this.chaseGain.connect(this.ambBus);

      [73.42, 77.78, 110.0, 146.83].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        osc.type = i === 3 ? "triangle" : "sawtooth";
        osc.frequency.value = freq;
        osc.detune.value = (i % 2 === 0 ? -1 : 1) * 8;
        const g = ctx.createGain();
        g.gain.value = i === 3 ? 0.08 : 0.16;
        osc.connect(g);
        g.connect(this.chaseFilter);
        osc.start(0);
      });

      this.chasePulse = ctx.createOscillator();
      this.chasePulse.type = "sine";
      this.chasePulse.frequency.value = 1.6;
      this.chasePulseGain = ctx.createGain();
      this.chasePulseGain.gain.value = 0.13;
      this.chasePulse.connect(this.chasePulseGain);
      this.chasePulseGain.connect(this.chaseFilter);
      this.chasePulse.start(0);
    }

    setRainMood(mood, fade) {
      this.rainMood = mood;
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      const f = fade === undefined ? 1.5 : fade;
      let rain = 0.135;
      let rumble = 0.085;
      let wind = 0.05;
      let drone = 0.045;
      let cutoff = 5600;
      let rumbleFreq = 320;
      if (mood === "basement") {
        rain = 0.024;
        rumble = 0.035;
        wind = 0.018;
        drone = 0.072;
        cutoff = 520;
        rumbleFreq = 110;
      } else if (mood === "title") {
        rain = 0.12;
        rumble = 0.08;
        wind = 0.04;
        drone = 0.036;
      } else if (mood === "silent") {
        rain = 0;
        rumble = 0;
        wind = 0;
        drone = 0;
      }
      this.rainGain.gain.setTargetAtTime(rain, t, f / 3);
      this.rainRumbleGain.gain.setTargetAtTime(rumble, t, f / 3);
      this.rainLowpass.frequency.setTargetAtTime(cutoff, t, f / 3);
      this.rainRumbleFilter.frequency.setTargetAtTime(rumbleFreq, t, f / 3);
      this.windGain.gain.setTargetAtTime(wind, t, f / 3);
      this.droneGain.gain.setTargetAtTime(drone, t, f / 3);
    }

    setPower(on) {
      if (!this.ctx) return;
      this.humGain.gain.setTargetAtTime(on ? 0.03 : 0, this.ctx.currentTime, 0.4);
    }

    setEnemyAudio(gain, pan, pitch) {
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      this.enemyBreathGain.gain.setTargetAtTime(clamp(gain, 0, 0.5), t, 0.12);
      this.enemyPanner.pan.setTargetAtTime(clamp(pan, -1, 1), t, 0.1);
      this.enemyLowOsc.frequency.setTargetAtTime(43 * (pitch || 1), t, 0.2);
      this.enemyBreathLfo.frequency.setTargetAtTime(0.34 * (pitch || 1), t, 0.2);
    }

    setTension(level) {
      this.tension = clamp(level, 0, 1);
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      this.chaseGain.gain.setTargetAtTime(this.tension * 0.1, t, 0.45);
      this.chaseFilter.frequency.setTargetAtTime(280 + this.tension * 640, t, 0.5);
      if (this.chasePulse) {
        this.chasePulse.frequency.setTargetAtTime(1.3 + this.tension * 1.4, t, 0.4);
      }
    }

    setHeartbeat(bpm, volume) {
      this.heartbeatBpm = bpm;
      this.heartbeatVolume = volume;
      if (bpm <= 0) this.heartbeatTimer = 0;
    }

    update(dt) {
      if (!this.ctx) return;
      // Sparse house creaks
      this.creakTimer -= dt;
      if (this.creakTimer <= 0) {
        this.creakTimer = rand(11, 27);
        const sounds = ["creak", "settle", "drip", "creak"];
        this._ambientEvent(sounds[Math.floor(Math.random() * sounds.length)]);
      }
      // Heartbeat scheduling
      if (this.heartbeatBpm > 0) {
        this.heartbeatTimer -= dt;
        if (this.heartbeatTimer <= 0) {
          this.heartbeatTimer = 60 / this.heartbeatBpm;
          this.heartbeat(this.heartbeatVolume);
        }
      }
    }

    _ambientEvent(kind) {
      const pan = rand(-0.8, 0.8);
      if (kind === "creak") {
        this._creak(rand(0.7, 1.5), rand(0.55, 0.95), rand(0.025, 0.05), pan, 0.25);
      } else if (kind === "settle") {
        this.thump(rand(-0.5, 0.5), rand(0.05, 0.09));
      } else if (kind === "drip") {
        this.drip(pan);
      }
    }

    /* ------------------------------------------------------------------ */
    /* Primitive builders                                                  */
    /* ------------------------------------------------------------------ */

    _tone(opts) {
      const ctx = this.ctx;
      if (!ctx) return;
      const t0 = ctx.currentTime + (opts.delay || 0);
      const dur = opts.dur || 0.2;
      const osc = ctx.createOscillator();
      osc.type = opts.type || "sine";
      osc.frequency.setValueAtTime(opts.freq, t0);
      if (opts.freqEnd) {
        if (opts.exp === false) osc.frequency.linearRampToValueAtTime(opts.freqEnd, t0 + dur);
        else osc.frequency.exponentialRampToValueAtTime(Math.max(1, opts.freqEnd), t0 + dur);
      }
      const g = ctx.createGain();
      const attack = opts.attack === undefined ? 0.005 : opts.attack;
      const vol = opts.vol === undefined ? 0.1 : opts.vol;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(vol, t0 + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      let out = osc;
      if (opts.filter) {
        const f = ctx.createBiquadFilter();
        f.type = opts.filter;
        f.frequency.value = opts.filterFreq || 800;
        f.Q.value = opts.q || 1;
        osc.connect(f);
        out = f;
      }
      out.connect(g);
      if (opts.pan !== undefined) {
        const p = this._panNode(opts.pan);
        g.connect(p);
        p.connect(this.sfxBus);
      } else {
        g.connect(this.sfxBus);
      }
      if (opts.wet) {
        const send = ctx.createGain();
        send.gain.value = opts.wet;
        out.connect(send);
        send.connect(this.reverb);
      }
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    }

    _noise(opts) {
      const ctx = this.ctx;
      if (!ctx) return;
      const t0 = ctx.currentTime + (opts.delay || 0);
      const dur = opts.dur || 0.2;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;
      const offset = Math.random() * (this.noiseBuffer.duration - 0.1);
      let out = src;
      if (opts.filter) {
        const f = ctx.createBiquadFilter();
        f.type = opts.filter;
        f.frequency.setValueAtTime(opts.freq || 1000, t0);
        if (opts.freqEnd) f.frequency.exponentialRampToValueAtTime(opts.freqEnd, t0 + dur);
        f.Q.value = opts.q === undefined ? 0.8 : opts.q;
        src.connect(f);
        out = f;
      }
      const g = ctx.createGain();
      const attack = opts.attack === undefined ? 0.005 : opts.attack;
      const vol = opts.vol === undefined ? 0.1 : opts.vol;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(vol, t0 + attack);
      if (opts.hold) g.gain.setValueAtTime(vol, t0 + attack + opts.hold);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      out.connect(g);
      let finalOut = g;
      if (opts.pan !== undefined) {
        const p = this._panNode(opts.pan);
        g.connect(p);
        finalOut = p;
      }
      finalOut.connect(this.sfxBus);
      if (opts.wet) {
        const send = ctx.createGain();
        send.gain.value = opts.wet;
        finalOut.connect(send);
        send.connect(this.reverb);
      }
      src.start(t0, offset);
      src.stop(t0 + dur + 0.05);
    }

    _creak(dur, pitch, vol, pan, wet) {
      const ctx = this.ctx;
      if (!ctx) return;
      const t0 = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      const base = 95 * pitch;
      osc.frequency.setValueAtTime(base, t0);
      const steps = Math.max(4, Math.floor(dur * 18));
      for (let i = 1; i <= steps; i++) {
        const p = i / steps;
        const wobble = Math.sin(p * Math.PI * 3.2) * 0.25 + (Math.random() - 0.5) * 0.1;
        osc.frequency.linearRampToValueAtTime(base * (1 + wobble + p * 0.2), t0 + dur * p);
      }
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(620 * pitch, t0);
      filter.frequency.linearRampToValueAtTime(880 * pitch, t0 + dur * 0.55);
      filter.frequency.linearRampToValueAtTime(480 * pitch, t0 + dur);
      filter.Q.value = 5.5;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(vol, t0 + 0.09);
      g.gain.setValueAtTime(vol * 0.85, t0 + dur * 0.7);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(filter);
      filter.connect(g);
      const panner = this._panNode(pan || 0);
      g.connect(panner);
      panner.connect(this.sfxBus);
      if (wet) {
        const send = ctx.createGain();
        send.gain.value = wet;
        panner.connect(send);
        send.connect(this.reverb);
      }
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
      // Dry stick-slip layer
      this._noise({
        filter: "bandpass",
        freq: 780 * pitch,
        q: 3,
        vol: vol * 0.55,
        dur: dur * 0.9,
        attack: 0.04,
        pan: pan || 0,
        wet: wet || 0
      });
    }

    _bell(freq, delay, dur, vol, wet) {
      const ctx = this.ctx;
      if (!ctx) return;
      const t0 = ctx.currentTime + delay;
      const partials = [
        { mult: 1, gain: 1, decay: 1 },
        { mult: 2.01, gain: 0.42, decay: 0.55 },
        { mult: 2.98, gain: 0.22, decay: 0.4 },
        { mult: 4.2, gain: 0.1, decay: 0.25 }
      ];
      partials.forEach((p) => {
        const osc = ctx.createOscillator();
        osc.type = "sine";
        osc.frequency.value = freq * p.mult;
        const g = ctx.createGain();
        const d = dur * p.decay;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(vol * p.gain, t0 + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
        osc.connect(g);
        g.connect(this.sfxBus);
        if (wet) {
          const send = ctx.createGain();
          send.gain.value = wet;
          g.connect(send);
          send.connect(this.reverb);
        }
        osc.start(t0);
        osc.stop(t0 + d + 0.05);
      });
    }

    /* ------------------------------------------------------------------ */
    /* Public sound effects                                                */
    /* ------------------------------------------------------------------ */

    click() {
      this._tone({ type: "sine", freq: 780, freqEnd: 460, dur: 0.06, vol: 0.05 });
    }

    uiMove() {
      this._tone({ type: "triangle", freq: 420, dur: 0.05, vol: 0.025 });
    }

    pickup() {
      this._tone({ type: "triangle", freq: 520, freqEnd: 760, dur: 0.16, vol: 0.06, wet: 0.5 });
      this._tone({ type: "sine", freq: 1040, delay: 0.09, dur: 0.24, vol: 0.04, wet: 0.6 });
    }

    paper() {
      this._noise({ filter: "bandpass", freq: 2300, freqEnd: 1500, q: 0.8, dur: 0.22, vol: 0.05, attack: 0.03 });
      this._noise({ filter: "highpass", freq: 3200, dur: 0.12, vol: 0.028, delay: 0.1 });
    }

    locked() {
      this._tone({ type: "sine", freq: 82, freqEnd: 46, dur: 0.18, vol: 0.22 });
      this._noise({ filter: "lowpass", freq: 420, dur: 0.14, vol: 0.13, attack: 0.002 });
      for (let i = 0; i < 3; i++) {
        this._noise({ filter: "bandpass", freq: 1500 + i * 280, q: 4, delay: 0.05 + i * 0.075, dur: 0.06, vol: 0.055 });
      }
    }

    unlock() {
      this._noise({ filter: "bandpass", freq: 2600, q: 5, dur: 0.035, vol: 0.11 });
      this._noise({ filter: "bandpass", freq: 1900, q: 5, delay: 0.11, dur: 0.045, vol: 0.13 });
      this._tone({ type: "triangle", freq: 1480, freqEnd: 1220, delay: 0.11, dur: 0.32, vol: 0.045, wet: 0.7 });
      this._tone({ type: "sine", freq: 110, freqEnd: 60, delay: 0.1, dur: 0.2, vol: 0.16 });
    }

    drawerOpen() {
      this._noise({ filter: "bandpass", freq: 520, freqEnd: 340, q: 1.2, dur: 0.34, vol: 0.11, attack: 0.05 });
      this._noise({ filter: "lowpass", freq: 260, delay: 0.32, dur: 0.16, vol: 0.16 });
      this._tone({ type: "sine", freq: 95, freqEnd: 58, delay: 0.32, dur: 0.16, vol: 0.1 });
      this._creak(0.34, 1.6, 0.022, 0, 0.1);
    }

    doorCreak(dur, pan) {
      this._creak(dur || 0.9, rand(0.8, 1.05), 0.085, pan || 0, 0.35);
    }

    doorUnlockCreak(pan) {
      this.unlock();
      setTimeout(() => this._creak(1.15, 0.72, 0.07, pan || 0, 0.4), 160);
    }

    doorSlam() {
      this._noise({ filter: "lowpass", freq: 340, freqEnd: 80, dur: 0.55, vol: 0.42, attack: 0.003, wet: 0.5 });
      this._tone({ type: "sine", freq: 72, freqEnd: 34, dur: 0.6, vol: 0.34, wet: 0.25 });
      this._noise({ filter: "bandpass", freq: 900, q: 2, dur: 0.08, vol: 0.1, wet: 0.6 });
    }

    thump(pan, vol) {
      const p = pan === undefined ? 0 : pan;
      const v = vol === undefined ? 0.08 : vol;
      this._tone({ type: "sine", freq: 68, freqEnd: 36, dur: 0.28, vol: v * 2.2, pan: p });
      this._noise({ filter: "lowpass", freq: 160, dur: 0.2, vol: v, pan: p, wet: 0.5 });
    }

    drip(pan) {
      const p = pan === undefined ? rand(-0.5, 0.5) : pan;
      this._tone({ type: "sine", freq: rand(1100, 1500), freqEnd: rand(520, 760), dur: 0.1, vol: 0.028, pan: p, wet: 0.9 });
    }

    fuseInstall() {
      this._noise({ filter: "bandpass", freq: 2100, q: 3, dur: 0.05, vol: 0.13 });
      this._tone({ type: "square", freq: 120, dur: 0.06, vol: 0.05, filter: "lowpass", filterFreq: 500 });
      this._noise({ filter: "highpass", freq: 2400, delay: 0.1, dur: 0.5, vol: 0.055, attack: 0.01 });
    }

    powerOn() {
      const ctx = this.ctx;
      if (!ctx) return;
      const t0 = ctx.currentTime;
      // Relay clunk
      this._tone({ type: "sine", freq: 110, freqEnd: 42, dur: 0.3, vol: 0.4 });
      this._noise({ filter: "lowpass", freq: 800, dur: 0.15, vol: 0.18 });
      // Electrical crackle
      this._noise({ filter: "highpass", freq: 1800, delay: 0.12, dur: 0.45, vol: 0.07, attack: 0.01 });
      // Rising buzz
      this._tone({ type: "sawtooth", freq: 45, freqEnd: 92, delay: 0.15, dur: 0.9, vol: 0.07, filter: "lowpass", filterFreq: 380 });
      // Flickering surge
      [0.4, 0.62, 0.94, 1.15].forEach((d, i) => {
        this._noise({ filter: "highpass", freq: 2500, delay: d, dur: 0.04 + i * 0.01, vol: 0.035 });
      });
      this._tone({ type: "sine", freq: 120, delay: 0.5, dur: 1.4, vol: 0.05, wet: 0.5 });
    }

    clockChime() {
      const notes = [196, 164.81, 146.83, 130.81];
      notes.forEach((f, i) => this._bell(f, i * 0.52, 2.1, 0.13, 0.9));
      this._tone({ type: "sine", freq: 55, delay: 0.05, dur: 0.4, vol: 0.15 });
      this._noise({ filter: "bandpass", freq: 700, q: 2, delay: 2.15, dur: 0.5, vol: 0.05 });
    }

    clockTick() {
      this._noise({ filter: "bandpass", freq: 1900, q: 6, dur: 0.025, vol: 0.055 });
      this._tone({ type: "sine", freq: 210, dur: 0.03, vol: 0.02 });
    }

    gunshot() {
      this._noise({ filter: "lowpass", freq: 3600, freqEnd: 340, dur: 0.42, vol: 0.68, attack: 0.001, wet: 0.75 });
      this._noise({ filter: "highpass", freq: 1600, dur: 0.07, vol: 0.28, attack: 0.001, wet: 0.3 });
      this._tone({ type: "sine", freq: 125, freqEnd: 38, dur: 0.32, vol: 0.6, wet: 0.2 });
      this._tone({ type: "square", freq: 70, freqEnd: 42, dur: 0.1, vol: 0.08, filter: "lowpass", filterFreq: 220 });
    }

    dryFire() {
      this._noise({ filter: "bandpass", freq: 2400, q: 4, dur: 0.035, vol: 0.08 });
      this._tone({ type: "triangle", freq: 620, dur: 0.04, vol: 0.025 });
    }

    reload() {
      this._noise({ filter: "bandpass", freq: 1500, q: 3, dur: 0.06, vol: 0.1, delay: 0.1 });
      this._tone({ type: "triangle", freq: 480, freqEnd: 320, dur: 0.07, vol: 0.04, delay: 0.1 });
      this._noise({ filter: "bandpass", freq: 1900, q: 2, dur: 0.08, vol: 0.11, delay: 0.8 });
      this._tone({ type: "triangle", freq: 700, freqEnd: 510, dur: 0.09, vol: 0.045, delay: 0.8 });
      this._noise({ filter: "bandpass", freq: 2600, q: 4, dur: 0.04, vol: 0.09, delay: 1.15 });
    }

    shellDrop() {
      this._tone({ type: "triangle", freq: rand(2100, 2600), freqEnd: rand(1500, 1800), dur: 0.09, vol: 0.016, wet: 0.4 });
    }

    enemyStep(pan, gain) {
      const g = gain === undefined ? 0.12 : gain;
      this._tone({ type: "sine", freq: 74, freqEnd: 36, dur: 0.23, vol: g * 1.7, pan: pan || 0, wet: 0.4 });
      this._noise({ filter: "lowpass", freq: 460, freqEnd: 180, dur: 0.22, vol: g * 0.9, pan: pan || 0, wet: 0.35 });
      this._noise({ filter: "bandpass", freq: 1450, q: 1.4, dur: 0.16, vol: g * 0.32, pan: pan || 0, delay: 0.06 });
    }

    enemyGrowl(pan) {
      const ctx = this.ctx;
      if (!ctx) return;
      const t0 = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(68, t0);
      osc.frequency.linearRampToValueAtTime(46, t0 + 1.5);
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 17;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 14;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      const f = ctx.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = 420;
      f.Q.value = 3;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.22, t0 + 0.2);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.7);
      osc.connect(f);
      f.connect(g);
      const p = this._panNode(pan || 0);
      g.connect(p);
      p.connect(this.sfxBus);
      const send = ctx.createGain();
      send.gain.value = 0.5;
      p.connect(send);
      send.connect(this.reverb);
      const noise = this._noiseSource(true);
      const nf = ctx.createBiquadFilter();
      nf.type = "bandpass";
      nf.frequency.value = 340;
      nf.Q.value = 1.2;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, t0);
      ng.gain.linearRampToValueAtTime(0.09, t0 + 0.3);
      ng.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.4);
      noise.connect(nf);
      nf.connect(ng);
      ng.connect(p);
      osc.start(t0);
      lfo.start(t0);
      osc.stop(t0 + 1.8);
      lfo.stop(t0 + 1.8);
      noise.start(t0);
      noise.stop(t0 + 1.5);
    }

    enemyScreech(pan) {
      const ctx = this.ctx;
      if (!ctx) return;
      const t0 = ctx.currentTime;
      // Filtered noise shriek
      this._noise({
        filter: "bandpass",
        freq: 950,
        freqEnd: 1700,
        q: 2.4,
        dur: 1.05,
        vol: 0.28,
        attack: 0.04,
        pan: pan || 0,
        wet: 0.8
      });
      // Bending saw cluster
      [1, 1.012, 0.5].forEach((mult, i) => {
        const osc = ctx.createOscillator();
        osc.type = i === 2 ? "square" : "sawtooth";
        osc.frequency.setValueAtTime(420 * mult, t0);
        osc.frequency.exponentialRampToValueAtTime(980 * mult, t0 + 0.22);
        osc.frequency.exponentialRampToValueAtTime(260 * mult, t0 + 1.0);
        const f = ctx.createBiquadFilter();
        f.type = "bandpass";
        f.frequency.value = 1100;
        f.Q.value = 1.8;
        const g = ctx.createGain();
        const vol = i === 2 ? 0.05 : 0.1;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(vol, t0 + 0.05);
        g.gain.setValueAtTime(vol, t0 + 0.4);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.05);
        osc.connect(f);
        f.connect(g);
        const p = this._panNode(pan || 0);
        g.connect(p);
        p.connect(this.sfxBus);
        const send = ctx.createGain();
        send.gain.value = 0.8;
        p.connect(send);
        send.connect(this.reverb);
        osc.start(t0);
        osc.stop(t0 + 1.1);
      });
    }

    enemyHit(pan) {
      this._tone({ type: "sine", freq: 160, freqEnd: 48, dur: 0.22, vol: 0.3, pan: pan || 0 });
      this._noise({ filter: "bandpass", freq: 700, q: 1.2, dur: 0.22, vol: 0.16, pan: pan || 0, wet: 0.4 });
      this.enemyGrowl(pan);
    }

    enemyStagger(pan) {
      this._tone({ type: "sine", freq: 90, freqEnd: 34, dur: 0.65, vol: 0.34, pan: pan || 0, wet: 0.3 });
      this._creak(0.8, 0.5, 0.075, pan || 0, 0.5);
    }

    playerHurt() {
      this._noise({ filter: "lowpass", freq: 900, freqEnd: 180, dur: 0.4, vol: 0.36, wet: 0.3 });
      this._tone({ type: "sine", freq: 125, freqEnd: 42, dur: 0.42, vol: 0.38 });
      this._tone({ type: "sawtooth", freq: 1750, freqEnd: 1300, dur: 0.5, vol: 0.022, wet: 0.4 });
    }

    heartbeat(volume) {
      if (!this.ctx) return;
      const v = volume === undefined ? 0.3 : volume;
      this._tone({ type: "sine", freq: 64, freqEnd: 34, dur: 0.17, vol: v, filter: "lowpass", filterFreq: 130 });
      this._tone({ type: "sine", freq: 56, freqEnd: 30, delay: 0.19, dur: 0.2, vol: v * 0.72, filter: "lowpass", filterFreq: 110 });
    }

    footstep(surface, gain) {
      const g = gain === undefined ? 1 : gain;
      if (surface === "concrete") {
        this._noise({ filter: "lowpass", freq: 360, freqEnd: 150, dur: 0.09, vol: 0.075 * g, attack: 0.003, wet: 0.25 });
        this._noise({ filter: "bandpass", freq: rand(1500, 2100), q: 1.3, dur: 0.05, vol: 0.028 * g, attack: 0.002 });
        this._tone({ type: "sine", freq: rand(85, 105), freqEnd: 52, dur: 0.08, vol: 0.085 * g });
      } else {
        this._noise({ filter: "bandpass", freq: rand(260, 360), q: 2.2, dur: 0.09, vol: 0.075 * g, attack: 0.004, wet: 0.2 });
        this._noise({ filter: "bandpass", freq: rand(650, 900), q: 1.4, dur: 0.07, vol: 0.042 * g, attack: 0.003 });
        this._tone({ type: "sine", freq: rand(86, 108), freqEnd: 50, dur: 0.1, vol: 0.095 * g });
        // Slight boards creak
        if (Math.random() < 0.22) this._noise({ filter: "bandpass", freq: rand(380, 520), q: 5, delay: 0.04, dur: 0.2, vol: 0.016 * g });
      }
    }

    thunder(delay, strength) {
      if (!this.ctx) return;
      const ctx = this.ctx;
      const d = delay || 0;
      const s = strength === undefined ? 1 : strength;
      const t0 = ctx.currentTime + d;
      const dur = 3.8;
      // Low rumble
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.setValueAtTime(320, t0);
      f.frequency.exponentialRampToValueAtTime(90, t0 + dur * 0.7);
      f.Q.value = 0.7;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.32 * s, t0 + 0.09);
      g.gain.exponentialRampToValueAtTime(0.11 * s, t0 + 0.9);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(f);
      f.connect(g);
      g.connect(this.ambBus);
      const send = ctx.createGain();
      send.gain.value = 0.35;
      g.connect(send);
      send.connect(this.reverb);
      src.start(t0);
      src.stop(t0 + dur + 0.1);
      // Crack layer
      const src2 = ctx.createBufferSource();
      src2.buffer = this.noiseBuffer;
      src2.loop = true;
      const f2 = ctx.createBiquadFilter();
      f2.type = "bandpass";
      f2.frequency.value = 520;
      f2.Q.value = 0.6;
      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(0.0001, t0);
      g2.gain.linearRampToValueAtTime(0.16 * s, t0 + 0.03);
      g2.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.8);
      src2.connect(f2);
      f2.connect(g2);
      g2.connect(this.ambBus);
      src2.start(t0);
      src2.stop(t0 + 0.9);
      // Sub boom
      this._tone({ type: "sine", freq: 48, freqEnd: 28, delay: d, dur: 1.7, vol: 0.26 * s, wet: 0.2 });
      if (d < 0.45) {
        this._noise({ filter: "highpass", freq: 1800, delay: d, dur: 0.14, vol: 0.08 * s, wet: 0.4 });
      }
    }

    stinger(pan) {
      // Sharp strings + boom
      const ctx = this.ctx;
      if (!ctx) return;
      const t0 = ctx.currentTime;
      [622.25, 659.25, 932.33, 1244.5].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        osc.type = "sawtooth";
        osc.frequency.value = freq;
        const f = ctx.createBiquadFilter();
        f.type = "bandpass";
        f.frequency.value = 1400 + i * 150;
        f.Q.value = 2;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(0.055, t0 + 0.06);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.1 + i * 0.15);
        osc.connect(f);
        f.connect(g);
        const p = this._panNode(pan || 0);
        g.connect(p);
        p.connect(this.sfxBus);
        const send = ctx.createGain();
        send.gain.value = 0.7;
        p.connect(send);
        send.connect(this.reverb);
        osc.start(t0);
        osc.stop(t0 + 1.5 + i * 0.15);
      });
      this._tone({ type: "sine", freq: 78, freqEnd: 32, dur: 1.2, vol: 0.34, wet: 0.25 });
      this._noise({ filter: "lowpass", freq: 500, freqEnd: 120, dur: 0.8, vol: 0.15, wet: 0.4 });
    }

    jumpscare() {
      this._noise({ filter: "bandpass", freq: 1400, freqEnd: 3200, q: 1.1, dur: 0.7, vol: 0.32, attack: 0.01, wet: 0.5 });
      this._tone({ type: "sawtooth", freq: 180, freqEnd: 70, dur: 0.9, vol: 0.2, filter: "lowpass", filterFreq: 600 });
      this._tone({ type: "sine", freq: 90, freqEnd: 34, dur: 0.7, vol: 0.4 });
      this._noise({ filter: "highpass", freq: 2200, dur: 0.3, vol: 0.12 });
    }

    whisper(pan) {
      this._noise({ filter: "bandpass", freq: 1850, freqEnd: 1200, q: 3.5, dur: 1.5, vol: 0.045, attack: 0.35, pan: pan || 0, wet: 0.8 });
      this._noise({ filter: "bandpass", freq: 2600, q: 5, delay: 0.25, dur: 0.9, vol: 0.022, attack: 0.2, pan: pan || 0, wet: 0.8 });
    }

    cameraSting() {
      if (!this.ctx) return;
      // Power-down sweep
      this._tone({ type: "sawtooth", freq: 320, freqEnd: 28, dur: 1.8, vol: 0.12, filter: "lowpass", filterFreq: 520, wet: 0.3 });
      this._noise({ filter: "lowpass", freq: 1400, freqEnd: 120, dur: 1.5, vol: 0.12, wet: 0.3 });
      this._tone({ type: "sine", freq: 60, freqEnd: 30, dur: 1.8, vol: 0.3 });
      // Camera shutter
      this._noise({ filter: "bandpass", freq: 3000, q: 3, delay: 0.05, dur: 0.05, vol: 0.1 });
      this._noise({ filter: "bandpass", freq: 2400, q: 3, delay: 0.14, dur: 0.06, vol: 0.08 });
      // Distant shriek
      setTimeout(() => this.enemyScreech(0.3), 850);
      setTimeout(() => this.whisper(-0.4), 1400);
    }

    hatchOpen() {
      // Chain snip + metal hatch
      this._noise({ filter: "bandpass", freq: 2900, q: 4, dur: 0.08, vol: 0.16 });
      this._noise({ filter: "bandpass", freq: 2200, q: 4, delay: 0.16, dur: 0.1, vol: 0.18 });
      this._tone({ type: "triangle", freq: 1700, freqEnd: 1100, delay: 0.16, dur: 0.45, vol: 0.055, wet: 0.6 });
      setTimeout(() => {
        this._creak(1.1, 0.55, 0.13, 0.15, 0.5);
        this._tone({ type: "sine", freq: 90, freqEnd: 36, delay: 0.95, dur: 0.7, vol: 0.4 });
        this._noise({ filter: "lowpass", freq: 500, freqEnd: 100, delay: 0.95, dur: 0.6, vol: 0.25, wet: 0.5 });
        this.thunder(0.5, 1.1);
      }, 430);
    }

    powerDown() {
      this._tone({ type: "sawtooth", freq: 95, freqEnd: 28, dur: 1.1, vol: 0.11, filter: "lowpass", filterFreq: 420 });
      this._noise({ filter: "lowpass", freq: 900, freqEnd: 80, dur: 0.9, vol: 0.12 });
    }

    relief() {
      this._tone({ type: "sine", freq: 220, dur: 2.2, vol: 0.05, wet: 0.9 });
      this._tone({ type: "sine", freq: 329.6, delay: 0.5, dur: 2.6, vol: 0.04, wet: 0.9 });
      this._tone({ type: "sine", freq: 440, delay: 1.1, dur: 2.8, vol: 0.03, wet: 0.9 });
    }

    deathToll() {
      this._bell(110, 0, 4.5, 0.2, 1.0);
      this._bell(82.4, 0.05, 5.5, 0.18, 1.0);
      this._noise({ filter: "lowpass", freq: 220, dur: 2.2, vol: 0.18, attack: 0.05, wet: 0.6 });
    }

    titleMotif() {
      if (!this.ctx) return;
      const notes = [293.66, 349.23, 440, 349.23, 523.25, 440, 329.63, 293.66];
      notes.forEach((freq, i) => {
        const delay = i * 0.72 + (i > 4 ? 0.5 : 0);
        this._bell(freq, delay, 2.6, 0.035, 1.1);
      });
    }
  }

  window.AudioEngine = AudioEngine;
})();
