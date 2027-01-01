// «8 бит» для записей гостя: держим каждый отсчёт подольше (частота) и округляем его до ступенек (разрядность).
// Каналы обрабатываются порознь, поэтому стерео остаётся стерео. Файл грузит drop.js через audioWorklet.addModule.
registerProcessor('zos-crush', class extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [{ name: 'bits', defaultValue: 5, minValue: 1, maxValue: 16, automationRate: 'k-rate' },
      { name: 'rate', defaultValue: 9000, minValue: 500, maxValue: 96000, automationRate: 'k-rate' }];
  }
  constructor() {
    super();
    this.phase = 1; this.held = []; this.on = true;
    this.port.onmessage = () => { this.on = false; };        // окно закрыли: процессор можно выбросить
  }
  process([input], [output], { bits, rate }) {
    const step = Math.min(1, rate[0] / sampleRate), levels = 2 ** (bits[0] - 1);
    for (let i = 0; i < output[0].length; i++) {
      this.phase += step;
      const take = this.phase >= 1;
      if (take) this.phase -= 1;
      for (let c = 0; c < output.length; c++) {
        const src = input[c] || input[0];
        if (take) this.held[c] = src ? Math.round(src[i] * levels) / levels : 0;
        output[c][i] = this.held[c] || 0;
      }
    }
    return this.on;
  }
});
