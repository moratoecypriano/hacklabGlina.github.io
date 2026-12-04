// Abertura do VisuaLina: roda a cada carregamento da página, sem pausa nem repetição,
// e termina com o logo pousando no título do cabeçalho. Animação criada pela equipe;
// adaptada para o site (braço que sai de uma manga redonda, Lina enquadrada da cintura para cima).

(function () {
  const raiz = document.documentElement;
  const palco = document.getElementById("abertura");
  if (!palco || !raiz.classList.contains("com-abertura")) { palco?.remove(); return; }
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  scrollTo(0, 0);

  const DURACAO_TOTAL = 5900; // ms até a página ficar livre
  const POUSO = 4950;         // início do voo do logo até o cabeçalho
  let encerrada = false;

  function encerrar() {
    if (encerrada) return;
    encerrada = true;
    raiz.classList.remove("abertura-ativa", "com-abertura");
    palco.remove();
  }
  // Segurança: a página nunca fica presa atrás da abertura.
  setTimeout(encerrar, DURACAO_TOTAL + 2500);

  palco.innerHTML = `
    <div class="ab-logo" aria-hidden="true"><span class="l">v</span><span class="l">i</span><span class="l ab-cifrao">$</span><span class="l">u</span><span class="l">a</span><span class="l forte">L</span><span class="l forte">i</span><span class="l forte">n</span><span class="l forte">a</span></div>
    <div class="ab-lina" aria-hidden="true"><div class="ab-pose"><div class="ab-rig">
      <img alt="" src="assets/abertura/lina-corpo.webp">
      <svg viewBox="0 0 728 1415" preserveAspectRatio="none">
        <g class="ab-lo"></g><g class="ab-lf"></g>
        <g class="ab-manga">
          <ellipse cx="250" cy="586" rx="44" ry="63" fill="rgb(244,229,223)"/>
          <path d="M262 524 C 226 528, 204 560, 206 592 C 208 622, 222 644, 250 650" fill="none" stroke="rgb(214,192,180)" stroke-width="4" stroke-linecap="round"/>
        </g>
        <g class="ab-mao"><image href="assets/abertura/lina-mao.webp" x="72" y="343" width="163" height="158"/><circle class="ab-pega" cx="150" cy="405" r="2" fill-opacity="0"/></g>
      </svg>
      <img alt="" src="assets/abertura/lina-ombro.webp">
      <img alt="" src="assets/abertura/lina-bolsa.webp">
    </div></div></div>
    <div class="ab-moeda" aria-hidden="true"><div class="disco"></div><div class="simbolo">$</div></div>`;

  const $ = (s) => palco.querySelector(s);
  const moeda = $(".ab-moeda"), disco = $(".ab-moeda .disco"), simbolo = $(".ab-moeda .simbolo");
  const pose = $(".ab-pose"), gLo = $(".ab-lo"), gLf = $(".ab-lf"), mao = $(".ab-mao"), pega = $(".ab-pega");
  const logo = $(".ab-logo"), cifrao = $(".ab-cifrao"), lina = $(".ab-lina");
  const letras = [...palco.querySelectorAll(".ab-logo .l")];

  const SK = "rgb(230,198,176)", OL = "rgb(177,140,118)";
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const eo3 = (x) => 1 - Math.pow(1 - x, 3);
  const eio = (x) => -(Math.cos(Math.PI * x) - 1) / 2;
  const eob = (x) => { const c = 1.70158; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
  const e3 = (x) => (x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const lerp = (a, b, k) => a + (b - a) * k;

  function faisca(x, y, n, dist, tamanho) {
    for (let i = 0; i < n; i++) {
      const el = document.createElement("div");
      el.className = "ab-fx";
      const s = tamanho * (.5 + Math.random() * .8);
      el.style.width = el.style.height = s + "px";
      el.style.background = Math.random() < .7 ? "#e8996a" : "#8fc2d4";
      palco.appendChild(el);
      const a = Math.random() * Math.PI * 2, r = dist * (.5 + Math.random() * .7);
      el.animate([
        { transform: `translate(${x}px,${y}px) translate(-50%,-50%) scale(1)`, opacity: 1 },
        { transform: `translate(${x + Math.cos(a) * r}px,${y + Math.sin(a) * r}px) translate(-50%,-50%) scale(0)`, opacity: 0 },
      ], { duration: 600 + Math.random() * 500, easing: "cubic-bezier(.1,.7,.3,1)" }).onfinish = () => el.remove();
    }
  }
  function anel(x, y, F) {
    const el = document.createElement("div");
    el.className = "ab-fx";
    el.style.width = el.style.height = F * 1.1 + "px";
    el.style.border = "3px solid #e8996a";
    palco.appendChild(el);
    el.animate([
      { transform: `translate(${x}px,${y}px) translate(-50%,-50%) scale(.5)`, opacity: .9 },
      { transform: `translate(${x}px,${y}px) translate(-50%,-50%) scale(2.6)`, opacity: 0 },
    ], { duration: 1000, easing: "cubic-bezier(.1,.7,.3,1)" }).onfinish = () => el.remove();
  }

  // Braço: uma curva de círculos (contorno + pele) do ombro E até o punho.
  const NS = "http://www.w3.org/2000/svg", N = 20, cO = [], cF = [];
  for (let q = 0; q < N; q++) {
    const o = document.createElementNS(NS, "circle"); o.setAttribute("fill", OL); gLo.appendChild(o); cO.push(o);
    const c = document.createElementNS(NS, "circle"); c.setAttribute("fill", SK); gLf.appendChild(c); cF.push(c);
  }
  const E = [256, 579], W0 = [155, 479], LEN = 142;
  let curva = 0, phiAnterior = -135, agoraAnterior = 0, ultimaMao = [0, 0];

  function estadoDoBraco(t) {
    let R = 0;
    if (t >= 1250 && t < 1800) R = e3((t - 1250) / 550);
    else if (t >= 1800 && t < 2000) R = 1;
    else if (t >= 2000 && t < 2500) R = 1 - eob((t - 2000) / 500);
    const Rc = clamp(R);
    let phi = lerp(-135, -260, R), wr = lerp(45, 6, Rc);
    const aceno = (t1) => { const q = (t - t1) / 700; return q > 0 && q < 1 ? Math.sin(4 * Math.PI * q) * Math.min(1, (t - t1) / 150) : 0; };
    const w = aceno(350) + aceno(4000);
    phi += 5 * w; wr += 22 * w;
    if (t > 1050 && t < 1250) phi += 8 * Math.sin(Math.PI * (t - 1050) / 200);
    if (t > 1800 && t < 2000) wr -= 6 * Math.sin(Math.PI * (t - 1800) / 200);
    if (t > 2380 && t < 2560) wr += 35 * Math.sin(Math.PI * (t - 2380) / 180);
    const s = Math.sin(Math.PI * Rc);
    return { phi, wr, lf: 1 - .4 * s, hs: 1 + .16 * s };
  }

  function desenharBraco(t, agora) {
    const st = estadoDoBraco(t), pr = st.phi * Math.PI / 180, len = LEN * st.lf, dt = Math.max(1, agora - agoraAnterior);
    const om = (st.phi - phiAnterior) / dt;
    phiAnterior = st.phi; agoraAnterior = agora;
    curva = lerp(curva, Math.max(-26, Math.min(26, -om * 70)), .25);
    const bend = -26 + curva, cs = Math.cos(pr), sn = Math.sin(pr);
    const Wx = E[0] + len * cs, Wy = E[1] + len * sn;
    const Cx = (E[0] + Wx) / 2 - sn * bend, Cy = (E[1] + Wy) / 2 + cs * bend;
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1), a1 = (1 - u) * (1 - u), a2 = 2 * (1 - u) * u, a3 = u * u;
      const px = a1 * E[0] + a2 * Cx + a3 * Wx, py = a1 * E[1] + a2 * Cy + a3 * Wy, r = lerp(37, 30, u);
      cO[i].setAttribute("cx", px); cO[i].setAttribute("cy", py); cO[i].setAttribute("r", r + 3);
      cF[i].setAttribute("cx", px); cF[i].setAttribute("cy", py); cF[i].setAttribute("r", r);
    }
    mao.setAttribute("transform", `translate(${Wx} ${Wy}) rotate(${st.phi + st.wr + 90}) scale(${st.hs}) translate(${-W0[0]} ${-W0[1]})`);
  }

  const marcos = {};
  let t0 = 0;

  function quadro(agora) {
    if (encerrada) return;
    if (!t0) t0 = agora;
    const t = agora - t0;
    const H = lina.getBoundingClientRect().height, S = H * .072;
    const F = parseFloat(getComputedStyle(cifrao).fontSize);
    const dr = cifrao.getBoundingClientRect(), tx = dr.left + dr.width / 2, ty = dr.top + dr.height / 2;
    moeda.style.width = moeda.style.height = S + "px";
    simbolo.style.fontSize = S * .62 + "px"; simbolo.style.lineHeight = S + "px";
    const sf = F / (S * .62);

    // Corpo: entrada, inclinação ao pegar a moeda, pequeno pulo no fim.
    const e = clamp(t / 900);
    let sy = 1, sx = 1, py = (1 - eob(e)) * H * .08;
    pose.style.opacity = clamp(t / 500);
    if (t >= 2250 && t < 2500) { const k = ((t - 2250) / 250) ** 2; sy = 1 - .05 * k; sx = 1 + .03 * k; }
    else if (t >= 2500) { const u = (t - 2500) / 1000; sy = 1 - .05 * Math.exp(-5 * u) * Math.cos(u * 14); sx = 1 + (1 - sy) * .6; }
    if (t > 3700 && t < 4300) py -= Math.sin(Math.PI * (t - 3700) / 600) * H * .025;
    const inclina = -1.5 * (e3(clamp((t - 1250) / 550)) - e3(clamp((t - 2000) / 500)));
    pose.style.transform = `translateY(${py}px) rotate(${inclina}deg) scale(${sx},${sy})`;
    desenharBraco(t, agora);
    const gb = pega.getBoundingClientRect(), hx = gb.left + gb.width / 2, hy = gb.top + gb.height / 2;

    // Moeda: surge na mão (abaixo da borda, no bolso), sobe com a mão e voa até o "$".
    let x = 0, y = 0, s = 1, cx = 1, discoO = 1, cor = [140, 64, 30], op = 1;
    if (t < 1850) op = 0;
    else if (t < 2500) {
      x = hx; y = Math.min(hy, innerHeight + S * .2); ultimaMao = [x, y];
      s = Math.max(.01, eob(clamp((t - 1850) / 200)));
      if (!marcos.a && hy < innerHeight) { marcos.a = 1; faisca(x, y, 10, H * .09, 6); }
    } else if (t < 3700) {
      const h0 = ultimaMao;
      if (!marcos.b) { marcos.b = 1; faisca(h0[0], h0[1], 10, H * .1, 7); }
      const u2 = (t - 2500) / 1200, w = eio(u2) * .5 + u2 * .5;
      const cX = h0[0] + (tx - h0[0]) * .35, cY = ty - innerHeight * .16;
      x = (1 - w) * (1 - w) * h0[0] + 2 * (1 - w) * w * cX + w * w * tx;
      y = (1 - w) * (1 - w) * h0[1] + 2 * (1 - w) * w * cY + w * w * ty;
      s = 1 + .2 * Math.sin(Math.PI * w);
      cx = Math.max(.07, Math.abs(Math.cos(8 * Math.PI * eo3(u2))));
    } else {
      const v = clamp((t - 3700) / 650);
      x = tx; y = ty; s = lerp(1, sf, eo3(v));
      discoO = clamp(1 - v * 1.25);
      const m = eo3(v);
      cor = [Math.round(lerp(140, 232, m)), Math.round(lerp(64, 153, m)), Math.round(lerp(30, 106, m))];
      op = v < .6 ? 1 : clamp(1 - (v - .6) / .4);
      if (v >= .5) cifrao.classList.add("on");
      if (v >= 1 && !marcos.c) {
        marcos.c = 1; anel(tx, ty, F); faisca(tx, ty, 22, F * 1.1, 9);
        letras.forEach((l, i) => { l.style.transitionDelay = Math.abs(i - 2) * .07 + "s"; if (i !== 2) l.classList.add("on"); });
      }
    }
    moeda.style.opacity = op; disco.style.opacity = discoO; simbolo.style.color = `rgb(${cor})`;
    moeda.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%) scale(${s * cx},${s})`;

    if (t >= POUSO && !marcos.pouso) { marcos.pouso = 1; pousar(); }
    if (t < DURACAO_TOTAL) requestAnimationFrame(quadro); else encerrar();
  }

  // O logo voa e encolhe até o título do cabeçalho, com as cores do site, enquanto o fundo some.
  function pousar() {
    const alvo = document.querySelector(".marca h1 > span");
    palco.classList.add("saindo");
    if (!alvo) return;
    letras.forEach((l) => { l.style.transitionDelay = "0s"; });
    const de = logo.getBoundingClientRect(), para = alvo.getBoundingClientRect();
    const escala = parseFloat(getComputedStyle(alvo).fontSize) / parseFloat(getComputedStyle(logo).fontSize);
    const corTitulo = getComputedStyle(alvo).color;
    const corCifrao = getComputedStyle(alvo.querySelector(".cifrao") ?? alvo).color;
    // Mede onde as letras começam dentro do bloco centralizado do logo.
    const primeira = letras[0].getBoundingClientRect();
    const dx = para.left - primeira.left, dy = para.top - de.top + (para.height - de.height * escala) / 2;
    logo.style.transition = "transform .75s cubic-bezier(.65,0,.35,1)";
    logo.style.transformOrigin = `${primeira.left - de.left}px 0`;
    logo.style.transform = `translate(${dx}px, ${dy}px) scale(${escala})`;
    letras.forEach((l, i) => { l.style.color = i === 2 ? corCifrao : corTitulo; });
  }

  raiz.classList.add("abertura-ativa");
  requestAnimationFrame(quadro);
})();
