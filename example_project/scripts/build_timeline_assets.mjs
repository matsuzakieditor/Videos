import fs from 'node:fs';

// 46 exact PCM-aligned speech segments from ElevenLabs narration (86.99s)
const PHRASES = [
  [0.07, 2.47, "Nessa cidade, no dia anterior à sua morte,"],
  [2.73, 3.87, "a sua sombra vai embora."],
  [4.40, 5.17, "Todo mundo vê,"],
  [5.50, 6.23, "menos você."],
  [6.80, 8.47, "Por isso a cidade tem uma regra só:"],
  [8.93, 10.40, "nunca conta pra pessoa."],
  [10.90, 13.60, "Você só dá pra ela o melhor último dia que conseguir."],
  [14.30, 16.60, "Eu tinha quinze anos quando desci pro café da manhã."],
  [16.97, 20.67, "Meu pai tava parado no sol da janela e não tinha nada no chão atrás dele."],
  [21.20, 23.87, "O Paçoca não parava de chorar olhando pro chão vazio."],
  [24.33, 25.27, "Meu pai nem percebeu."],
  [25.67, 26.80, "Ninguém nunca percebe."],
  [27.33, 28.90, "Então eu fiz o que tinha que fazer."],
  [29.43, 30.47, "Bora pra represa, pai?"],
  [30.77, 31.23, "eu falei."],
  [31.73, 33.07, "Ele ficou me olhando um tempão,"],
  [33.43, 34.00, "depois falou:"],
  [34.47, 34.73, "Bora."],
  [35.27, 37.60, "Ele me deixou dirigir a caminhonete o caminho inteiro."],
  [37.90, 39.07, "Ele nunca deixa eu dirigir."],
  [39.63, 40.93, "A gente pescou o dia todo,"],
  [41.20, 41.97, "não pegou nada."],
  [42.37, 43.33, "Ele riu mesmo assim."],
  [43.87, 45.27, "Ele me abraçava toda hora,"],
  [45.60, 46.67, "demorado demais."],
  [47.10, 48.83, "Parecia que tava decorando alguma coisa."],
  [49.30, 50.47, "Achei que ele tinha sacado."],
  [50.80, 51.80, "Pai sempre saca."],
  [52.23, 55.10, "Na vendinha de isca eu chorei no banheiro onde ele não via."],
  [55.63, 57.97, "Quando eu saí, o olho dele também tava vermelho."],
  [58.43, 59.50, "O sol começou a baixar."],
  [59.93, 62.10, "Bora pra casa, eu falei, e peguei a chave."],
  [62.63, 64.03, "Meu pai tirou a chave da minha mão."],
  [64.53, 65.43, "Fica mais um pouquinho."],
  [65.83, 67.77, "Aí um menino passou do nosso lado no píer,"],
  [68.00, 69.03, "parou e apontou:"],
  [69.47, 69.73, "Ué,"],
  [70.07, 71.17, "cadê a sombra de vocês?"],
  [71.63, 73.73, "Meu pai não tava me dando o melhor último dia."],
  [74.10, 75.50, "Eu também não tava dando pra ele."],
  [75.83, 77.67, "A gente tava fazendo isso um pelo outro."],
  [78.33, 80.10, "A gente não voltou pra casa aquela noite."],
  [80.40, 82.97, "Ficamos sentados naquele píer até o sol nascer."],
  [83.40, 84.20, "E quando nasceu,"],
  [84.50, 85.87, "a gente andou direto pra luz."],
  [86.43, 86.78, "Junto."],
];

const HIGHLIGHT_RE = /^(cidade|morte|sombra|regra|nunca|melhor|último|pai|janela|chão|Paçoca|chorar|represa|Bora|caminhonete|pescou|abraçava|decorando|sacado|banheiro|vermelho|sol|chave|menino|píer|vocês|outro|noite|nascer|luz|Junto)[.,!?:]*$/i;

const words = [];
for (const [start, end, text] of PHRASES) {
  const parts = text.split(/\s+/).filter(Boolean);
  const weights = parts.map((w) => Math.max(2, w.replace(/[^a-zA-ZÀ-ÿ0-9]/g, '').length));
  const totalW = weights.reduce((a, b) => a + b, 0);
  let cur = start;
  for (let i = 0; i < parts.length; i++) {
    const dur = ((end - start) * weights[i]) / totalW;
    const nxt = i === parts.length - 1 ? end : cur + dur;
    words.push({
      word: parts[i],
      start: Number(cur.toFixed(3)),
      end: Number(nxt.toFixed(3)),
      highlight: HIGHLIGHT_RE.test(parts[i]),
    });
    cur = nxt;
  }
}

fs.writeFileSync('assets/transcript.json', JSON.stringify({ duration: 86.99, language: 'pt-BR', words }, null, 2));

// Dynamic, varied, polite SFX cues referencing ../sfx/ (swoosh, pling, chime, pop, footsteps, clock, door, riser, boom!)
const sfxEvents = [
  { time: 0.15, sfx: 'swoosh_deep', volumeDb: -21 },
  { time: 2.65, sfx: 'whoosh_soft', volumeDb: -21 },
  { time: 3.10, sfx: 'footstep_soft', volumeDb: -24 },
  { time: 3.48, sfx: 'footstep_soft', volumeDb: -24 },
  { time: 3.85, sfx: 'pop_soft', volumeDb: -22 },
  { time: 4.35, sfx: 'swoosh_fast', volumeDb: -22 },
  { time: 6.60, sfx: 'ding_idea', volumeDb: -21 },
  { time: 8.85, sfx: 'pop_01', volumeDb: -22 },
  { time: 10.90, sfx: 'sparkle_chime', volumeDb: -21 },
  { time: 14.15, sfx: 'whoosh_whip', volumeDb: -20 },
  { time: 14.60, sfx: 'footstep_wood', volumeDb: -23 },
  { time: 15.05, sfx: 'footstep_wood', volumeDb: -23 },
  { time: 15.50, sfx: 'footstep_wood', volumeDb: -23 },
  { time: 17.00, sfx: 'chime_reveal', volumeDb: -22 },
  { time: 19.30, sfx: 'uh_oh_slide', volumeDb: -22 },
  { time: 21.10, sfx: 'swoosh_fast', volumeDb: -22 },
  { time: 24.20, sfx: 'clock_tick', volumeDb: -22 },
  { time: 27.30, sfx: 'pop_02', volumeDb: -21 },
  { time: 29.40, sfx: 'boop_alert', volumeDb: -22 },
  { time: 31.70, sfx: 'clock_tick', volumeDb: -23 },
  { time: 34.45, sfx: 'ding_idea', volumeDb: -21 },
  { time: 35.15, sfx: 'whoosh_whip', volumeDb: -20 },
  { time: 37.80, sfx: 'pop_bubble', volumeDb: -22 },
  { time: 39.55, sfx: 'swoosh_deep', volumeDb: -21 },
  { time: 42.35, sfx: 'pop_soft', volumeDb: -22 },
  { time: 43.85, sfx: 'sparkle_chime', volumeDb: -22 },
  { time: 47.05, sfx: 'swoosh_fast', volumeDb: -23 },
  { time: 49.30, sfx: 'ding_idea', volumeDb: -22 },
  { time: 52.10, sfx: 'door_close', volumeDb: -21 },
  { time: 55.55, sfx: 'door_close', volumeDb: -22 },
  { time: 58.35, sfx: 'swoosh_deep', volumeDb: -21 },
  { time: 60.40, sfx: 'click_ui', volumeDb: -20 },
  { time: 62.60, sfx: 'pop_soft', volumeDb: -21 },
  { time: 65.75, sfx: 'footstep_wood', volumeDb: -22 },
  { time: 66.20, sfx: 'footstep_wood', volumeDb: -22 },
  { time: 66.65, sfx: 'footstep_wood', volumeDb: -22 },
  { time: 68.00, sfx: 'riser_short', volumeDb: -21 },
  { time: 69.95, sfx: 'boom_dramatic', volumeDb: -19 },
  { time: 71.60, sfx: 'chime_reveal', volumeDb: -21 },
  { time: 75.80, sfx: 'sparkle_chime', volumeDb: -21 },
  { time: 78.30, sfx: 'swoosh_deep', volumeDb: -22 },
  { time: 83.25, sfx: 'chime_reveal', volumeDb: -20 },
  { time: 84.55, sfx: 'footstep_wood', volumeDb: -23 },
  { time: 85.00, sfx: 'footstep_wood', volumeDb: -23 },
  { time: 85.45, sfx: 'footstep_wood', volumeDb: -23 },
  { time: 86.10, sfx: 'sparkle_chime', volumeDb: -20 },
];

fs.writeFileSync('sfx_events.json', JSON.stringify(sfxEvents, null, 2));
console.log(`Built ${words.length} words and ${sfxEvents.length} varied SFX cues.`);
