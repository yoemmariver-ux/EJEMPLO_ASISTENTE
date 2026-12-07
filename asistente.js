const $ = (id) => document.getElementById(id);
const chat = $('chat'), texto = $('texto'), orb = $('orb'), estado = $('estado');
let base = [], vozOn = true;

const limpiar = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\s]/g, ' ');
const vacias = new Set('el la los las un una unos unas del que como cual cuales por para con una uno son ser esta este esto eso sus mas'.split(' '));
const tokens = (s) => limpiar(s).split(/\s+/).filter((w) => w.length > 2 && !vacias.has(w)).map((w) => w.slice(0, 5));

function agregar(t, clase) {
  const d = document.createElement('div');
  d.className = 'msg ' + clase;
  d.textContent = t;
  chat.appendChild(d);
  chat.scrollTop = chat.scrollHeight;
}

function buscar(q) {
  const t = tokens(q);
  let mejor = null, max = 0;
  for (const e of base) {
    let pts = 0;
    for (const w of t) pts += e._k.has(w) ? 2 : e._p.has(w) ? 1 : 0;
    if (pts > max) { max = pts; mejor = e; }
  }
  return max >= 2 ? mejor : null;
}

function hablar(t) {
  if (!vozOn || !('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(t);
  const voces = speechSynthesis.getVoices();
  const v = ['es-AR', 'es-419', 'es-MX', 'es-US', 'es'].map((l) => voces.find((x) => x.lang.startsWith(l))).find(Boolean);
  if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'es-AR';
  u.rate = 1.02;
  u.onstart = () => { orb.className = 'orb habla'; estado.textContent = 'Hablando…'; };
  u.onend = u.onerror = () => { orb.className = 'orb'; estado.textContent = 'En línea'; };
  speechSynthesis.speak(u);
}

function preguntar(q) {
  q = q.trim();
  if (!q) return;
  agregar(q, 'yo');
  texto.value = '';
  let r;
  if (/^(hola|buen|hey|que tal)/.test(limpiar(q).trim())) r = '¡Hola! Soy Nova. Preguntame sobre los temas del módulo de Informática, por ejemplo qué es un byte o qué hace un sistema operativo.';
  else {
    const e = buscar(q);
    r = e ? e.r : 'No encontré eso en el material. Probá con otras palabras o elegí una de las sugerencias.';
  }
  setTimeout(() => { agregar(r, 'bot'); hablar(r); }, 350);
}

$('enviar').onclick = () => preguntar(texto.value);
texto.onkeydown = (e) => { if (e.key === 'Enter') preguntar(texto.value); };
$('voz').onclick = () => {
  vozOn = !vozOn;
  $('voz').textContent = vozOn ? '🔊' : '🔇';
  $('voz').setAttribute('aria-pressed', vozOn);
  if (!vozOn) speechSynthesis.cancel();
};

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
if (!SR) $('mic').hidden = true;
else {
  const rec = new SR();
  rec.lang = 'es-AR';
  rec.onstart = () => { orb.className = 'orb escucha'; estado.textContent = 'Escuchando…'; };
  rec.onend = () => { if (!orb.classList.contains('habla')) { orb.className = 'orb'; estado.textContent = 'En línea'; } };
  rec.onresult = (e) => preguntar(e.results[0][0].transcript);
  rec.onerror = () => { estado.textContent = 'No pude escucharte. Revisá el permiso del micrófono.'; };
  $('mic').onclick = () => {
    speechSynthesis.cancel();
    try { rec.start(); } catch (_) {}
  };
}

fetch('conocimiento.json')
  .then((r) => r.json())
  .then((d) => {
    base = d.map((e) => ({ ...e, _k: new Set(tokens(e.k.join(' '))), _p: new Set(tokens(e.p)) }));
    agregar('Hola, soy Nova, tu asistente de Informática. Escribime o tocá el micrófono y preguntame.', 'bot');
    base.slice().sort(() => Math.random() - 0.5).slice(0, 5).forEach((e) => {
      const b = document.createElement('button');
      b.textContent = e.p;
      b.onclick = () => preguntar(e.p);
      $('sugerencias').appendChild(b);
    });
  })
  .catch(() => agregar('No pude cargar conocimiento.json. Abrí la página desde GitHub Pages o un servidor, no haciendo doble clic en el archivo.', 'bot'));
