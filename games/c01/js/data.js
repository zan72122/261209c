/* c01 — pages (scenes), the sentence pattern of each page, and where every picture sits */
window.DATA = {
  pages: [
    { id: 'park', scene: 'park', frame: 'its', colors: true, items: [
      { id: 'red',    art: 'balloon', x: 250,  y: 170, s: 0.95, paint: '#ff5d5d' },
      { id: 'yellow', art: 'chick',   x: 400,  y: 590, s: 0.72, paint: '#ffd93b' },
      { id: 'green',  art: 'frog',    x: 1050, y: 600, s: 0.75, paint: '#7bd35a' },
      { id: 'blue',   art: 'car',     x: 640,  y: 790, s: 0.86, paint: '#4aa3ff' },
      { id: 'pink',   art: 'flower',  x: 880,  y: 430, s: 0.82, paint: '#ff8cc6' },
    ] },
    { id: 'farm', scene: 'farm', frame: 'itsa', items: [
      { id: 'cat',    art: 'cat',    x: 150,  y: 382, s: 0.8,  paint: '#ffa24c' },
      { id: 'dog',    art: 'dog',    x: 740,  y: 430, s: 0.85, paint: '#d9a066' },
      { id: 'rabbit', art: 'rabbit', x: 1150, y: 660, s: 0.8,  paint: '#e3b98f' },
      { id: 'pig',    art: 'pig',    x: 560,  y: 650, s: 0.88, paint: '#ffb0c4' },
    ] },
    { id: 'picnic', scene: 'picnic', frame: 'ilike', items: [
      { id: 'apples',   art: 'apples',   x: 200,  y: 560, s: 1.1,  paint: '#ff5d5d' },
      { id: 'bananas',  art: 'bananas',  x: 480,  y: 500, s: 1.1,  paint: '#ffd93b' },
      { id: 'cookies',  art: 'cookies',  x: 760,  y: 600, s: 1.05, paint: '#e8b373' },
      { id: 'icecream', art: 'icecream', x: 1040, y: 500, s: 1.1,  paint: '#ff9ec7' },
    ] },
    { id: 'sea', scene: 'sea', frame: 'isee', items: [
      { id: 'whale',  art: 'whale',  x: 280,  y: 370, s: 1.3,  paint: '#5aa9e6' },
      { id: 'fish',   art: 'fish',   x: 1080, y: 420, s: 0.8,  paint: '#ff9f43' },
      { id: 'turtle', art: 'turtle', x: 790,  y: 560, s: 0.9,  paint: '#4caf50' },
      { id: 'crab',   art: 'crab',   x: 520,  y: 760, s: 0.8,  paint: '#ff6b5b' },
    ] },
    { id: 'play', scene: 'play', frame: 'ican', items: [
      { id: 'jump',  art: 'jump',  x: 290,  y: 500, s: 0.92, paint: '#c3a6ff' },
      { id: 'run',   art: 'run',   x: 420,  y: 760, s: 0.9,  paint: '#ff8cc6' },
      { id: 'dance', art: 'dance', x: 700,  y: 560, s: 0.92, paint: '#8fd3ff' },
      { id: 'sing',  art: 'sing',  x: 1040, y: 470, s: 0.9,  paint: '#ffd93b' },
    ] },
    { id: 'home', scene: 'home', frame: 'im', items: [
      { id: 'sleepy', art: 'sleepy', x: 480, y: 360, s: 1.1,  paint: '#7fb2ff' },
      { id: 'cold',   art: 'cold',   x: 760, y: 372, s: 1.1,  paint: '#ff5d5d' },
      { id: 'hungry', art: 'hungry', x: 380, y: 650, s: 1.05, paint: '#ffd93b' },
      { id: 'happy',  art: 'happy',  x: 790, y: 650, s: 1.05, paint: '#ff8cc6' },
    ] },
    // the picture train: one sentence from every page, mixed (chosen when the page opens)
    { id: 'train', scene: 'train', frame: 'mix', mix: true, items: [],
      slots: [[243, 548], [403, 548], [563, 548], [723, 548], [883, 548], [1043, 548]], slotScale: 0.62 },
  ],
};
// every item knows its own sentence start (badge) and whether it is a colour sentence
window.DATA.pages.forEach((p) => p.items.forEach((it) => { it.frame = p.frame; it.colors = !!p.colors; it.page = p.id; }));
