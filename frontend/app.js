// Dashboard de monitoramento ambiental. Lê /api/leituras a cada 5 s.
// Se o servidor não responder, usa dados simulados (modo demonstração).

const INTERVALO_MS = 5000;
const OFFLINE_APOS_S = 60;

// Faixas de cada sensor: [aviso_min, aviso_max, perigo_min, perigo_max].
// Ajuste conforme os sensores usados (tipo = o mesmo texto que o cliente envia).
const SENSORES = {
  temperatura: { unid: "°C", faixa: [10, 32, 0, 38], casas: 1 },
  umidade: { unid: "%", faixa: [30, 75, 20, 85], casas: 0 },
  qualidade_ar: { unid: "ppm", faixa: [0, 250, 0, 400], casas: 0 },
  luminosidade: { unid: "lux", faixa: [0, 5000, 0, 20000], casas: 0 },
};

const $ = (id) => document.getElementById(id);
let leituras = [];
let tipoAtual = null;
let demo = false;

function info(tipo) {
  return SENSORES[tipo] || { unid: "", faixa: [-Infinity, Infinity, -Infinity, Infinity], casas: 1 };
}

function nivel(tipo, v) {
  const [wmin, wmax, bmin, bmax] = info(tipo).faixa;
  if (v < bmin || v > bmax) return "bad";
  if (v < wmin || v > wmax) return "warn";
  return "ok";
}

function fmt(tipo, v) {
  return v.toFixed(info(tipo).casas);
}

function ha(ts) {
  const s = Math.max(0, Math.round(Date.now() / 1000 - ts));
  if (s < 60) return `há ${s}s`;
  if (s < 3600) return `há ${Math.round(s / 60)} min`;
  return `há ${Math.round(s / 3600)} h`;
}

function esc(t) {
  const d = document.createElement("div");
  d.textContent = t;
  return d.innerHTML;
}

// ---------- dados ----------
async function buscar() {
  try {
    const r = await fetch("/api/leituras?limite=1000", { cache: "no-store" });
    if (!r.ok) throw new Error(r.status);
    leituras = await r.json();
    demo = false;
  } catch {
    if (!demo || !leituras.length) leituras = gerarDemo();
    else leituras = avancarDemo(leituras);
    demo = true;
  }
  render();
}

function gerarDemo() {
  const agora = Date.now() / 1000;
  const out = [];
  for (let i = 120; i >= 0; i--) {
    out.push(...amostra(agora - i * 30, i));
  }
  return out;
}

function amostra(ts, i) {
  const f = ts / 600;
  return [
    { dispositivo: "ESP32_Cliente1", tipo: "temperatura", valor: 27 + 4 * Math.sin(f) + Math.random() - 0.5, ts },
    { dispositivo: "ESP32_Cliente1", tipo: "umidade", valor: 55 + 15 * Math.cos(f) + Math.random() * 2, ts },
    { dispositivo: "Arduino_Serial", tipo: "qualidade_ar", valor: 180 + 90 * Math.sin(f / 2) + Math.random() * 20, ts },
  ];
}

function avancarDemo(arr) {
  return arr.concat(amostra(Date.now() / 1000, 0)).slice(-1000);
}

// ---------- render ----------
function render() {
  $("demoBanner").hidden = !demo;
  $("dot").className = "dot " + (demo ? "off" : "on");
  $("statusTxt").textContent = demo ? "demonstração" : "ao vivo";

  const tipos = [...new Set(leituras.map((l) => l.tipo))];
  if (!tipoAtual || !tipos.includes(tipoAtual)) tipoAtual = tipos[0] || null;

  renderCards(tipos);
  renderTabs(tipos);
  renderDispositivos();
  renderAlertas(tipos);
  desenhar();
}

function ultima(filtro) {
  for (let i = leituras.length - 1; i >= 0; i--) if (filtro(leituras[i])) return leituras[i];
  return null;
}

function renderCards(tipos) {
  const el = $("cards");
  if (!tipos.length) {
    el.innerHTML = '<div class="card"><div class="nome">Sem leituras ainda</div></div>';
    return;
  }
  el.innerHTML = tipos
    .map((t) => {
      const l = ultima((x) => x.tipo === t);
      return `<div class="card ${nivel(t, l.valor)}">
        <div class="nome">${esc(t.replace("_", " "))}</div>
        <div class="valor">${fmt(t, l.valor)} <small>${esc(info(t).unid)}</small></div>
        <div class="quando">${ha(l.ts)} · ${esc(l.dispositivo)}</div>
      </div>`;
    })
    .join("");
}

function renderTabs(tipos) {
  const el = $("tabs");
  el.innerHTML = tipos
    .map((t) => `<button role="tab" data-t="${esc(t)}" aria-selected="${t === tipoAtual}">${esc(t.replace("_", " "))}</button>`)
    .join("");
  el.querySelectorAll("button").forEach((b) =>
    b.addEventListener("click", () => {
      tipoAtual = b.dataset.t;
      render();
    })
  );
}

function renderDispositivos() {
  const ids = [...new Set(leituras.map((l) => l.dispositivo))];
  $("dispositivos").innerHTML = ids.length
    ? ids
        .map((d) => {
          const l = ultima((x) => x.dispositivo === d);
          const on = Date.now() / 1000 - l.ts < OFFLINE_APOS_S;
          return `<li><span>${esc(d)}<br><small class="vazio">${ha(l.ts)}</small></span><span class="tag ${on ? "on" : "off"}">${on ? "online" : "offline"}</span></li>`;
        })
        .join("")
    : '<li class="vazio">Nenhum dispositivo ainda</li>';
}

function renderAlertas(tipos) {
  const itens = [];
  tipos.forEach((t) => {
    const l = ultima((x) => x.tipo === t);
    const n = nivel(t, l.valor);
    if (n !== "ok")
      itens.push(`<li><span>${esc(t.replace("_", " "))}: ${fmt(t, l.valor)} ${esc(info(t).unid)}<br><small class="vazio">${esc(l.dispositivo)} · ${ha(l.ts)}</small></span><span class="tag ${n}">${n === "bad" ? "perigo" : "atenção"}</span></li>`);
  });
  $("alertas").innerHTML = itens.length ? itens.join("") : '<li class="vazio">Tudo dentro do normal</li>';
}

// ---------- gráfico (canvas, sem dependências) ----------
function css(v) {
  return getComputedStyle(document.documentElement).getPropertyValue(v).trim();
}

function desenhar() {
  const c = $("grafico");
  const dpr = window.devicePixelRatio || 1;
  const w = c.clientWidth, h = 280;
  c.width = w * dpr; c.height = h * dpr;
  const g = c.getContext("2d");
  g.scale(dpr, dpr);
  g.clearRect(0, 0, w, h);

  const pts = leituras.filter((l) => l.tipo === tipoAtual);
  g.font = "12px system-ui";
  if (pts.length < 2) {
    g.fillStyle = css("--mut");
    g.fillText("Aguardando mais leituras…", 16, 30);
    return;
  }

  const pad = { l: 44, r: 12, t: 12, b: 24 };
  const vs = pts.map((p) => p.valor);
  let min = Math.min(...vs), max = Math.max(...vs);
  if (min === max) { min -= 1; max += 1; }
  const margem = (max - min) * 0.1; min -= margem; max += margem;
  const t0 = pts[0].ts, t1 = pts[pts.length - 1].ts;
  const X = (t) => pad.l + ((t - t0) / (t1 - t0 || 1)) * (w - pad.l - pad.r);
  const Y = (v) => pad.t + (1 - (v - min) / (max - min)) * (h - pad.t - pad.b);

  g.strokeStyle = css("--line"); g.fillStyle = css("--mut"); g.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const v = min + ((max - min) * i) / 4, y = Y(v);
    g.beginPath(); g.moveTo(pad.l, y); g.lineTo(w - pad.r, y); g.stroke();
    g.fillText(v.toFixed(info(tipoAtual).casas), 6, y + 4);
  }
  const hora = (t) => new Date(t * 1000).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  g.fillText(hora(t0), pad.l, h - 6);
  const f1 = hora(t1);
  g.fillText(f1, w - pad.r - g.measureText(f1).width, h - 6);

  g.strokeStyle = css("--acc"); g.lineWidth = 2; g.lineJoin = "round";
  g.beginPath();
  pts.forEach((p, i) => (i ? g.lineTo(X(p.ts), Y(p.valor)) : g.moveTo(X(p.ts), Y(p.valor))));
  g.stroke();
}

window.addEventListener("resize", desenhar);
buscar();
setInterval(buscar, INTERVALO_MS);
