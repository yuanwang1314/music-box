export const MIDI_MIN = 48; // C3
export const MIDI_MAX = 83; // B5
export const TOOTH_COUNT = MIDI_MAX - MIDI_MIN + 1;

// 音名映射
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

/**
 * 转换MIDI编号为音名
 * @param {number} midi - MIDI编号
 * @returns {string} 音名，如'C4'
 */
export function noteName(midi) {
  if (midi < MIDI_MIN || midi > MIDI_MAX) return '';
  const octave = Math.floor(midi / 12) - 1;
  const note = NOTE_NAMES[midi % 12];
  return `${note}${octave}`;
}

/**
 * 转换MIDI编号为频率
 * @param {number} midi - MIDI编号
 * @returns {number} 频率，单位Hz
 */
export function freqOf(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// 曲目定义
// 每首曲目结构：{ id, name, en, loopSeconds, notes: [{t, midi, vel}, ...] }
// 所有t升序排列，t ∈ [0.2, loopSeconds-0.2]，midi ∈ [48,83]，vel ∈ [0.6, 1]
export const TUNES = [
  // 1. 铃儿响叮当 / Jingle Bells
  // 主旋律：E E E | E E E | E G C D E | F F F F | F E E E | E D D E | D G |
  // 伴奏：低音C、G、F和弦根音
  {
    id: 'jingle',
    name: '铃儿响叮当',
    en: 'JINGLE BELLS',
    loopSeconds: 24,
    notes: [
      // 第1小节
      { t: 0.3, midi: 76, vel: 0.9 }, // E5
      { t: 0.3, midi: 48, vel: 0.7 }, // C3 低音
      { t: 0.45, midi: 60, vel: 0.65 }, // C4 和声
      { t: 0.8, midi: 76, vel: 0.9 },
      { t: 0.95, midi: 64, vel: 0.65 }, // E4 和声
      { t: 1.3, midi: 76, vel: 0.95 },
      { t: 1.45, midi: 67, vel: 0.65 }, // G4 和声
      // 第2小节
      { t: 2.3, midi: 76, vel: 0.9 },
      { t: 2.3, midi: 55, vel: 0.7 }, // G3 低音
      { t: 2.45, midi: 67, vel: 0.65 }, // G4 和声
      { t: 2.8, midi: 76, vel: 0.9 },
      { t: 2.95, midi: 71, vel: 0.65 }, // B4 和声
      { t: 3.3, midi: 76, vel: 0.95 },
      { t: 3.45, midi: 74, vel: 0.65 }, // D5 和声
      // 第3小节
      { t: 4.3, midi: 76, vel: 0.9 },
      { t: 4.3, midi: 60, vel: 0.7 }, // C4 低音
      { t: 4.45, midi: 60, vel: 0.65 }, // C4 和声
      { t: 4.8, midi: 79, vel: 0.9 }, // G5
      { t: 4.95, midi: 67, vel: 0.65 }, // G4 和声
      { t: 5.3, midi: 72, vel: 0.85 }, // C5
      { t: 5.45, midi: 64, vel: 0.65 }, // E4 和声
      { t: 5.8, midi: 74, vel: 0.85 }, // D5
      { t: 5.95, midi: 62, vel: 0.65 }, // D4 和声
      { t: 6.3, midi: 76, vel: 0.95 },
      { t: 6.45, midi: 64, vel: 0.65 }, // E4 和声
      // 第4小节
      { t: 7.3, midi: 77, vel: 0.9 }, // F5
      { t: 7.3, midi: 53, vel: 0.7 }, // F3 低音
      { t: 7.45, midi: 65, vel: 0.65 }, // F4 和声
      { t: 7.8, midi: 77, vel: 0.9 },
      { t: 7.95, midi: 69, vel: 0.65 }, // A4 和声
      { t: 8.3, midi: 77, vel: 0.9 },
      { t: 8.45, midi: 72, vel: 0.65 }, // C5 和声
      { t: 8.8, midi: 77, vel: 0.95 },
      { t: 8.95, midi: 65, vel: 0.65 }, // F4 和声
      // 第5小节
      { t: 9.8, midi: 77, vel: 0.9 },
      { t: 9.8, midi: 55, vel: 0.7 }, // G3 低音
      { t: 9.95, midi: 67, vel: 0.65 }, // G4 和声
      { t: 10.3, midi: 76, vel: 0.9 },
      { t: 10.45, midi: 64, vel: 0.65 }, // E4 和声
      { t: 10.8, midi: 76, vel: 0.9 },
      { t: 10.95, midi: 67, vel: 0.65 }, // G4 和声
      { t: 11.3, midi: 76, vel: 0.85 },
      { t: 11.45, midi: 71, vel: 0.65 }, // B4 和声
      { t: 11.8, midi: 76, vel: 0.85 },
      { t: 11.95, midi: 74, vel: 0.65 }, // D5 和声
      // 第6小节
      { t: 12.8, midi: 74, vel: 0.9 }, // D5
      { t: 12.8, midi: 48, vel: 0.7 }, // C3 低音
      { t: 12.95, midi: 62, vel: 0.65 }, // D4 和声
      { t: 13.3, midi: 74, vel: 0.9 },
      { t: 13.45, midi: 67, vel: 0.65 }, // G4 和声
      { t: 13.8, midi: 76, vel: 0.9 },
      { t: 13.95, midi: 64, vel: 0.65 }, // E4 和声
      { t: 14.3, midi: 74, vel: 0.95 },
      { t: 14.45, midi: 62, vel: 0.65 }, // D4 和声
      { t: 14.8, midi: 79, vel: 0.9 }, // G5
      { t: 14.95, midi: 67, vel: 0.65 }, // G4 和声
      // 第7小节 - 正确旋律：F E E E
      { t: 15.8, midi: 77, vel: 0.9 }, // F5
      { t: 15.8, midi: 53, vel: 0.7 }, // F3 低音
      { t: 15.95, midi: 65, vel: 0.65 }, // F4 和声
      { t: 16.3, midi: 76, vel: 0.9 }, // E5
      { t: 16.45, midi: 64, vel: 0.65 }, // E4 和声
      { t: 16.8, midi: 76, vel: 0.9 }, // E5
      { t: 16.95, midi: 64, vel: 0.65 }, // E4 和声
      { t: 17.3, midi: 76, vel: 0.9 }, // E5
      { t: 17.45, midi: 67, vel: 0.65 }, // G4 和声
      // 第8小节 - 正确旋律：G G F D
      { t: 18.3, midi: 79, vel: 0.9 }, // G5
      { t: 18.3, midi: 55, vel: 0.7 }, // G3 低音
      { t: 18.45, midi: 67, vel: 0.65 }, // G4 和声
      { t: 18.8, midi: 79, vel: 0.9 }, // G5
      { t: 18.95, midi: 71, vel: 0.65 }, // B4 和声
      { t: 19.3, midi: 77, vel: 0.9 }, // F5
      { t: 19.45, midi: 65, vel: 0.65 }, // F4 和声
      { t: 19.8, midi: 74, vel: 0.9 }, // D5
      { t: 19.95, midi: 62, vel: 0.65 }, // D4 和声
      // 第9小节 - 正确旋律：C 结束重复段前半
      { t: 20.8, midi: 72, vel: 0.95 }, // C5
      { t: 20.8, midi: 48, vel: 0.7 }, // C3 低音
      { t: 20.95, midi: 60, vel: 0.65 }, // C4 和声
      // 重复段后半，接回主歌
      { t: 21.8, midi: 76, vel: 0.9 },
      { t: 21.8, midi: 48, vel: 0.7 },
      { t: 21.95, midi: 60, vel: 0.65 },
      { t: 22.3, midi: 76, vel: 0.9 },
      { t: 22.45, midi: 64, vel: 0.65 },
      { t: 22.8, midi: 76, vel: 0.95 },
      { t: 22.95, midi: 67, vel: 0.65 },
      { t: 23.3, midi: 74, vel: 0.85 },
      { t: 23.45, midi: 62, vel: 0.65 },
    ]
  },

  // 2. 欢乐颂 / Ode to Joy
  // 主旋律：E E F G | G F E D | C C D E | E D D |
  // 伴奏：C、G、Am、F和弦
  {
    id: 'ode',
    name: '欢乐颂',
    en: 'ODE TO JOY',
    loopSeconds: 24,
    notes: [
      // 第1小节
      { t: 0.3, midi: 76, vel: 0.9 }, // E5
      { t: 0.3, midi: 48, vel: 0.7 }, // C3
      { t: 0.45, midi: 64, vel: 0.65 }, // E4 和声
      { t: 1.0, midi: 76, vel: 0.9 },
      { t: 1.15, midi: 64, vel: 0.65 }, // E4 和声
      { t: 1.7, midi: 77, vel: 0.9 }, // F5
      { t: 1.85, midi: 65, vel: 0.65 }, // F4 和声
      { t: 2.4, midi: 79, vel: 0.95 }, // G5
      { t: 2.55, midi: 67, vel: 0.65 }, // G4 和声
      // 第2小节
      { t: 3.4, midi: 79, vel: 0.9 },
      { t: 3.4, midi: 55, vel: 0.7 }, // G3
      { t: 3.55, midi: 67, vel: 0.65 }, // G4 和声
      { t: 4.1, midi: 77, vel: 0.9 },
      { t: 4.25, midi: 65, vel: 0.65 }, // F4 和声
      { t: 4.8, midi: 76, vel: 0.9 },
      { t: 4.95, midi: 64, vel: 0.65 }, // E4 和声
      { t: 5.5, midi: 74, vel: 0.9 }, // D5
      { t: 5.65, midi: 62, vel: 0.65 }, // D4 和声
      // 第3小节
      { t: 6.5, midi: 72, vel: 0.9 }, // C5
      { t: 6.5, midi: 57, vel: 0.7 }, // A3
      { t: 6.65, midi: 60, vel: 0.65 }, // C4 和声
      { t: 7.2, midi: 72, vel: 0.9 },
      { t: 7.35, midi: 60, vel: 0.65 }, // C4 和声
      { t: 7.9, midi: 74, vel: 0.9 },
      { t: 8.05, midi: 62, vel: 0.65 }, // D4 和声
      { t: 8.6, midi: 76, vel: 0.95 },
      { t: 8.75, midi: 64, vel: 0.65 }, // E4 和声
      // 第4小节
      { t: 9.6, midi: 76, vel: 0.9 },
      { t: 9.6, midi: 53, vel: 0.7 }, // F3
      { t: 9.75, midi: 64, vel: 0.65 }, // E4 和声
      { t: 10.3, midi: 74, vel: 0.9 },
      { t: 10.45, midi: 62, vel: 0.65 }, // D4 和声
      { t: 11.0, midi: 74, vel: 0.85 },
      { t: 11.15, midi: 62, vel: 0.65 }, // D4 和声
      // 重复段
      { t: 12.0, midi: 76, vel: 0.9 },
      { t: 12.0, midi: 48, vel: 0.7 },
      { t: 12.15, midi: 64, vel: 0.65 },
      { t: 12.7, midi: 76, vel: 0.9 },
      { t: 12.85, midi: 64, vel: 0.65 },
      { t: 13.4, midi: 77, vel: 0.9 },
      { t: 13.55, midi: 65, vel: 0.65 },
      { t: 14.1, midi: 79, vel: 0.95 },
      { t: 14.25, midi: 67, vel: 0.65 },
      { t: 15.1, midi: 79, vel: 0.9 },
      { t: 15.1, midi: 55, vel: 0.7 },
      { t: 15.25, midi: 67, vel: 0.65 },
      { t: 15.8, midi: 77, vel: 0.9 },
      { t: 15.95, midi: 65, vel: 0.65 },
      { t: 16.5, midi: 76, vel: 0.9 },
      { t: 16.65, midi: 64, vel: 0.65 },
      { t: 17.2, midi: 74, vel: 0.9 },
      { t: 17.35, midi: 62, vel: 0.65 },
      { t: 18.2, midi: 72, vel: 0.9 },
      { t: 18.2, midi: 57, vel: 0.7 },
      { t: 18.35, midi: 60, vel: 0.65 },
      { t: 18.9, midi: 72, vel: 0.9 },
      { t: 19.05, midi: 60, vel: 0.65 },
      { t: 19.6, midi: 74, vel: 0.9 },
      { t: 19.75, midi: 62, vel: 0.65 },
      { t: 20.3, midi: 76, vel: 0.95 },
      { t: 20.45, midi: 64, vel: 0.65 },
      { t: 21.3, midi: 74, vel: 0.9 },
      { t: 21.3, midi: 55, vel: 0.7 },
      { t: 21.45, midi: 67, vel: 0.65 },
      { t: 22.0, midi: 72, vel: 0.9 },
      { t: 22.15, midi: 60, vel: 0.65 },
      { t: 22.7, midi: 72, vel: 0.85 },
      { t: 22.85, midi: 60, vel: 0.65 },
    ]
  },

  // 3. 平安夜 / Silent Night
  // 主旋律：G A G E | G A G E | C C B | D C G |
  // 伴奏：C、G、F和弦，舒缓
  {
    id: 'silent',
    name: '平安夜',
    en: 'SILENT NIGHT',
    loopSeconds: 26,
    notes: [
      // 第1小节
      { t: 0.4, midi: 79, vel: 0.85 }, // G5
      { t: 0.4, midi: 48, vel: 0.6 }, // C3
      { t: 0.55, midi: 67, vel: 0.6 }, // G4 和声
      { t: 1.4, midi: 81, vel: 0.85 }, // A5
      { t: 1.55, midi: 69, vel: 0.6 }, // A4 和声
      { t: 2.4, midi: 79, vel: 0.9 },
      { t: 2.55, midi: 67, vel: 0.6 }, // G4 和声
      { t: 3.4, midi: 76, vel: 0.9 }, // E5
      { t: 3.55, midi: 64, vel: 0.6 }, // E4 和声
      // 第2小节
      { t: 4.4, midi: 79, vel: 0.85 },
      { t: 4.4, midi: 55, vel: 0.6 }, // G3
      { t: 4.55, midi: 67, vel: 0.6 }, // G4 和声
      { t: 5.4, midi: 81, vel: 0.85 },
      { t: 5.55, midi: 69, vel: 0.6 }, // A4 和声
      { t: 6.4, midi: 79, vel: 0.9 },
      { t: 6.55, midi: 67, vel: 0.6 }, // G4 和声
      { t: 7.4, midi: 76, vel: 0.9 },
      { t: 7.55, midi: 64, vel: 0.6 }, // E4 和声
      // 第3小节 - 正确旋律：D D B（all is calm, all is bright）
      { t: 8.4, midi: 74, vel: 0.85 }, // D5
      { t: 8.4, midi: 55, vel: 0.6 }, // G3 低音
      { t: 8.55, midi: 62, vel: 0.6 }, // D4 和声
      { t: 9.4, midi: 74, vel: 0.85 }, // D5
      { t: 9.55, midi: 67, vel: 0.6 }, // G4 和声
      { t: 10.4, midi: 71, vel: 0.8 }, // B4
      { t: 10.55, midi: 59, vel: 0.6 }, // B3 和声
      // 第4小节
      { t: 11.4, midi: 72, vel: 0.85 }, // C5（all is bright：C C G）
      { t: 11.4, midi: 48, vel: 0.6 }, // C3
      { t: 11.55, midi: 64, vel: 0.6 }, // E4 和声
      { t: 12.4, midi: 72, vel: 0.9 }, // C5
      { t: 12.55, midi: 60, vel: 0.6 }, // C4 和声
      { t: 13.4, midi: 67, vel: 0.85 }, // G4
      { t: 13.55, midi: 55, vel: 0.6 }, // G3 和声
      // 重复段
      { t: 14.4, midi: 79, vel: 0.85 },
      { t: 14.4, midi: 55, vel: 0.6 },
      { t: 14.55, midi: 67, vel: 0.6 },
      { t: 15.4, midi: 81, vel: 0.85 },
      { t: 15.55, midi: 69, vel: 0.6 },
      { t: 16.4, midi: 79, vel: 0.9 },
      { t: 16.55, midi: 67, vel: 0.6 },
      { t: 17.4, midi: 76, vel: 0.9 },
      { t: 17.55, midi: 64, vel: 0.6 },
      { t: 18.4, midi: 79, vel: 0.85 },
      { t: 18.4, midi: 53, vel: 0.6 }, // F3
      { t: 18.55, midi: 65, vel: 0.6 }, // F4 和声
      { t: 19.4, midi: 81, vel: 0.85 },
      { t: 19.55, midi: 69, vel: 0.6 },
      { t: 20.4, midi: 79, vel: 0.9 },
      { t: 20.55, midi: 67, vel: 0.6 },
      { t: 21.4, midi: 76, vel: 0.9 },
      { t: 21.55, midi: 64, vel: 0.6 },
      { t: 22.4, midi: 72, vel: 0.85 },
      { t: 22.4, midi: 48, vel: 0.6 },
      { t: 22.55, midi: 60, vel: 0.6 },
      { t: 23.4, midi: 74, vel: 0.85 },
      { t: 23.55, midi: 62, vel: 0.6 },
      { t: 24.4, midi: 76, vel: 0.9 },
      { t: 24.55, midi: 64, vel: 0.6 },
      { t: 25.2, midi: 72, vel: 0.8 },
      { t: 25.35, midi: 60, vel: 0.6 },
      { t: 25.6, midi: 48, vel: 0.6 }, // 结束低音C
    ]
  }
];
