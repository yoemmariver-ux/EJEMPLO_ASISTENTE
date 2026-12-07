const $ = (id) => document.getElementById(id);
const chat = $('chat'), texto = $('texto'), orb = $('orb'), estado = $('estado');
let base = [], vozOn = true, ultimo = null, sig = 0, hist = [];

/* ---------- Texto: limpieza, sinónimos y tolerancia a errores ---------- */
const sinon = [[/\b(compu|computador|ordenador|pc)\b/g, 'computadora'], [/\binfo\b/g, 'informacion'], [/\bso\b/g, 'sistema operativo'], [/\bsoft\b/g, 'software'], [/\bhard\b/g, 'hardware'], [/\bkb\b/g, 'kilobyte'], [/\bmb\b/g, 'megabyte'], [/\bgb\b/g, 'gigabyte'], [/\btb\b/g, 'terabyte']];
const limpiar = (s) => sinon.reduce((t, [r, v]) => t.replace(r, v), s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\s]/g, ' '));
const vacias = new Set('el la los las un una unos unas del que como cual cuales por para con uno son ser esta este esto eso sus mas quiero saber decime dime sobre acerca sabes podes puedes explicame explica hablame contame cuentame quisiera algo'.split(' '));
const tokens = (s) => limpiar(s).split(/\s+/).filter((w) => w.length > 2 && !vacias.has(w)).map((w) => w.slice(0, 5));

function cerca(a, b) {
  if (a.length < 4 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
  const [c, d] = a.length > b.length ? [a, b] : [b, a];
  return c.slice(i + 1) === d.slice(i);
}

function ranking(q) {
  const n = limpiar(q), t = tokens(q);
  return base.map((e) => {
    let pts = 0;
    for (const w of t) {
      if (e._k.has(w)) pts += 2;
      else if (e._p.has(w)) pts += 1;
      else if ([...e._k].some((x) => cerca(w, x))) pts += 1.5;
      else if ([...e._p].some((x) => cerca(w, x))) pts += 0.75;
    }
    for (const f of e._f) if (n.includes(f)) pts += 3;
    return { e, pts };
  }).filter((x) => x.pts > 0).sort((a, b) => b.pts - a.pts);
}

/* ---------- Conversación con memoria ---------- */
const lead = ['Claro. ', '¡Buena pregunta! ', 'Te cuento. ', 'Sí, mirá. ', '', ''];
const nombres = ['Primero', 'Segundo', 'Tercero', 'Cuarto', 'Quinto', 'Sexto'];
const ords = ['primer', 'segund', 'tercer', 'cuart', 'quint', 'sext'];
const azar = (a) => a[Math.floor(Math.random() * a.length)];
const mezclar = (a) => a.slice().sort(() => Math.random() - 0.5);
const siguiente = (e) => base[(base.indexOf(e) + 1) % base.length];
const porId = (id) => base.find((e) => e.id === id);

function tema(e) {
  ultimo = e; sig = 0;
  if (hist[hist.length - 1] !== e) hist.push(e);
  if (hist.length > 8) hist.shift();
  const next = siguiente(e);
  return { r: azar(lead) + e.r, sug: [next, ...mezclar(base.filter((x) => x !== e && x !== next)).slice(0, 2)] };
}

function responder(q, forzado) {
  if (forzado) return tema(forzado);
  const n = limpiar(q).trim();
  if (/^(hola|buen|hey|que tal|saludos|ola)/.test(n)) return { r: '¡Hola! Soy Nova. Preguntame lo que quieras sobre el módulo de Informática, como si hablaras con una compañera. Por ejemplo: qué es un byte o para qué sirve un sistema operativo.', sug: mezclar(base).slice(0, 4) };
  if (/\b(gracias|chau|adios|hasta luego)\b/.test(n)) return { r: '¡De nada! Cuando quieras seguimos con otro tema.' };
  if (/(como estas|quien sos|quien eres|como te llamas)/.test(n)) return { r: 'Soy Nova, la asistente virtual de Informática. Respondo con el material del módulo y me acuerdo de lo que venimos hablando.' };
  if (/(que temas|que puedo|ayuda|menu|temas)/.test(n)) return { r: 'Puedo explicarte desde qué es la informática hasta hardware, software, bits y bytes. Elegí uno o preguntame con tus palabras.', sug: mezclar(base).slice(0, 5) };

  const rk = ranking(q), top = rk[0], e = top && (top.pts >= 2 || (top.pts >= 1.5 && (!rk[1] || rk[1].pts < top.pts))) ? top.e : null;
  const hijos = ultimo && ultimo.hijos ? ultimo.hijos.map(porId) : null;
  if (hijos && (!e || e === ultimo)) {
    const num = n.match(/\b([1-6])\b/);
    const ord = ords.findIndex((o) => n.includes(o));
    const i = num ? num[1] - 1 : ord >= 0 ? ord : /siguient|otro|continu|segui/.test(n) ? sig : -1;
    if (i >= hijos.length) return { r: 'Ya repasamos todos. Podés preguntarme otro tema.' };
    if (i >= 0) { sig = i + 1; return { r: hijos[i].r }; }
    if (/cada|todos|tres|explic|detall|\bmas\b/.test(n)) return { r: hijos.map((h, j) => nombres[j] + '. ' + h.r).join(' ') };
  }
  if (ultimo && !e) {
    if (/repeti|de nuevo|otra vez/.test(n)) return { r: ultimo.r };
    if (/ejemplo|no entend|mas simple|mas facil/.test(n)) return { r: ultimo.ej || 'Para este tema no tengo un ejemplo en el material, pero te lo repito: ' + ultimo.r };
    if (/siguient|continu|segui|que mas|adelante|y despues/.test(n)) return tema(siguiente(ultimo));
    if (/anterior|volv|atras/.test(n) && hist.length > 1) return tema(hist[hist.length - 2]);
  }
  if (e) return tema(e);
  if (top) return { r: 'No estoy segura de haberte entendido. ¿Alguno de estos temas es el que buscás?', sug: rk.slice(0, 3).map((x) => x.e) };
  return { r: 'Mmm, eso no lo encuentro en el material de este módulo. Estos son algunos temas que sí puedo explicarte:', sug: mezclar(base).slice(0, 4) };
}

/* ---------- Interfaz ---------- */
function agregar(t, clase) {
  const d = document.createElement('div');
  d.className = 'msg ' + clase;
  d.textContent = t;
  chat.appendChild(d);
  chat.scrollTop = chat.scrollHeight;
}

function chips(lista) {
  const c = $('sugerencias');
  c.innerHTML = '';
  lista.forEach((e) => {
    const b = document.createElement('button');
    b.textContent = e.p;
    b.onclick = () => preguntar(e.p, e);
    c.appendChild(b);
  });
}

function preguntar(q, forzado) {
  q = q.trim();
  if (!q) return;
  agregar(q, 'yo');
  texto.value = '';
  const { r, sug } = responder(q, forzado);
  setTimeout(() => { agregar(r, 'bot'); hablar(r); if (sug) chips(sug); }, 350);
}

/* ---------- Voz ---------- */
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

/* ---------- Carga del conocimiento ---------- */
fetch('conocimiento.json')
  .then((r) => r.json())
  .then((d) => {
    base = d.map((e) => ({ ...e, _k: new Set(tokens(e.k.join(' '))), _p: new Set(tokens(e.p)), _f: e.k.map(limpiar).filter((k) => k.includes(' ')) }));
    agregar('Hola, soy Nova, tu asistente de Informática. Escribime o tocá el micrófono y preguntame con tus palabras, no hace falta que sea exacto.', 'bot');
    chips(mezclar(base).slice(0, 5));
  })
  .catch(() => agregar('No pude cargar conocimiento.json. Abrí la página desde GitHub Pages o un servidor, no haciendo doble clic en el archivo.', 'bot'));
