// Synthesises the hit sounds, so no third-party audio has to be licensed or shipped.
import fs from "node:fs";
import path from "node:path";

const RATE = 44100;
const OUT = path.resolve(import.meta.dirname, "../addon/content/sounds/aim_reflex");

/** Each partial is [frequency Hz, level, decay s]. A pitch drop at the start gives the sound its knock. */
function render(duration, partials, { knock = 0, noise = 0 } = {}) {
    const samples = new Float64Array(Math.round(RATE * duration));
    const phases = partials.map(() => 0);
    let seed = 1;
    for (let i = 0; i < samples.length; i++) {
        const t = i / RATE;
        partials.forEach(([frequency, level, decay], k) => {
            phases[k] += (2 * Math.PI * frequency * (1 + knock * Math.exp(-t / 0.008))) / RATE;
            samples[i] += Math.sin(phases[k]) * level * Math.exp(-t / decay);
        });
        seed = (seed * 16807) % 2147483647;
        samples[i] += (seed / 1073741823.5 - 1) * noise * Math.exp(-t / 0.003);
        // Both ends are faded: a waveform that starts or stops abruptly clicks.
        samples[i] *= Math.min(1, t / 0.0008, (duration - t) / 0.01);
    }
    const peak = samples.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    const wav = Buffer.alloc(44 + samples.length * 2);
    wav.write("RIFF", 0, "latin1");
    wav.writeUInt32LE(36 + samples.length * 2, 4);
    wav.write("WAVEfmt ", 8, "latin1");
    wav.writeUInt32LE(16, 16);
    wav.writeUInt16LE(1, 20);
    wav.writeUInt16LE(1, 22);
    wav.writeUInt32LE(RATE, 24);
    wav.writeUInt32LE(RATE * 2, 28);
    wav.writeUInt16LE(2, 32);
    wav.writeUInt16LE(16, 34);
    wav.write("data", 36, "latin1");
    wav.writeUInt32LE(samples.length * 2, 40);
    samples.forEach((v, i) => wav.writeInt16LE(Math.round((v / peak) * 0.8 * 32767), 44 + i * 2));
    return wav;
}

fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(`${OUT}/hit.wav`, render(0.07, [[720, 1, 0.014], [1450, 0.35, 0.008]], { knock: 0.5, noise: 0.25 }));
fs.writeFileSync(`${OUT}/headshot.wav`, render(0.22, [[165, 1, 0.045], [1180, 0.5, 0.05], [2360, 0.22, 0.035]], { knock: 1.2, noise: 0.35 }));
