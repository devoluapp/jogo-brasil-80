'use strict';
{
const $ = (s, r = document) => r.querySelector(s);
const tela = $('#tela'), fundo = $('#fundo'), hud = $('#hud');
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const calmo = matchMedia('(prefers-reduced-motion:reduce)').matches;
const rnd = (a, b) => a + Math.random() * (b - a), lim = (v, a, b) => Math.max(a, Math.min(b, v));
const img = n => `img/${n}${/^(rua|sala|sala_tv|mercado|gol|ceu|quarto|noite|orelhao|casa|caixa)$/.test(n) ? '.jpg' : '.webp'}`;

/* ---------- estado ---------- */
const CHAVE = 'ultima-ficha-v1';
let S = { nome: '', quem: '', etapa: 0, caixa: [], bom: {}, fim: false };
const salva = () => { try { localStorage.setItem(CHAVE, JSON.stringify(S)); } catch (e) {} };
try { S = { ...S, ...JSON.parse(localStorage.getItem(CHAVE) || '{}') }; } catch (e) {}
const T = s => esc(s.replaceAll('{nome}', S.nome || 'você')).replace(/&#60;(\/?)b&#62;/g, '<$1b>');

/* ---------- imagens, telas, limpeza ---------- */
const IMGS = {};
const carrega = n => IMGS[n] ||= new Promise(r => { const i = new Image(); i.onload = i.onerror = () => { IMGS['$' + n] = i; r(i); }; i.src = img(n); });
const I = n => IMGS['$' + n];
let limpar = [];
const aoSair = f => limpar.push(f);
function tick(ms, f) { const h = setTimeout(f, ms); aoSair(() => clearTimeout(h)); return h; }
function ouve(alvo, ev, f, o) { alvo.addEventListener(ev, f, o); aoSair(() => alvo.removeEventListener(ev, f, o)); }
function mostra(html) { limpar.splice(0).forEach(f => f()); tela.innerHTML = html; tela.scrollTop = 0; tela.className = ''; }
let fundoAtual;
function poeFundo(n, pos = '50% 50%', fosco = false) {
  fundo.classList.toggle('fosco', fosco);
  if (fundoAtual === n) return; fundoAtual = n;
  const i = document.createElement('i'); i.className = n; i.style.cssText = `background-image:url(${img(n)});background-position:${pos}`;
  fundo.append(i); i.offsetWidth; i.classList.add('on');
  setTimeout(() => { while (fundo.children.length > 1 && fundo.firstChild !== i) fundo.firstChild.remove(); }, 1200);
}
let paraMusica = null, musicaAtual = '';
function musica(n) { if (musicaAtual === n) return; paraMusica?.(); musicaAtual = n; paraMusica = n ? Som[n]() : null; }
const diz = t => { $('#leitor').textContent = t; };
function topo(hora, fichas = S.etapa) {
  hud.hidden = false; $('#hora').textContent = hora; $('#bCaixa').hidden = !S.caixa.length;
  $('#fichas').innerHTML = `<img src="${img('ficha')}" alt="Fichas:">${fichas}`;
}
$('#bSom').onclick = e => { const l = Som.alterna(); e.target.textContent = l ? 'Som ligado' : 'Som desligado'; e.target.setAttribute('aria-pressed', l); };
$('#bCaixa').onclick = () => caixa();
addEventListener('pointerdown', () => Som.liga(), true); addEventListener('keydown', () => Som.liga(), true);

/* ---------- capa, abertura, cadastro ---------- */
function capa() {
  hud.hidden = true; poeFundo('rua', '78% 50%'); musica('tema');
  const meio = S.nome && !S.fim;
  mostra(`<section class="capa"><h1>A última ficha</h1>
    <p>Um sábado da sua infância, nos anos 80. Sete fichas no bolso e uma ligação pra casa.</p>
    <div class="linha">${meio ? '<button class="b" id="cont">Voltar pra aquele sábado</button>' : ''}
    <button class="b ${meio ? 'leve' : ''}" id="novo">${meio ? 'Começar de novo' : 'Abrir a caixa'}</button>
    ${S.caixa.length ? '<button class="b leve" id="cx">Rever minhas lembranças</button>' : ''}</div>
    <p style="font-size:16px">Leva uns 15 minutos. Com som é outra coisa.</p></section>`);
  if (meio) $('#cont').onclick = segue;
  $('#novo').onclick = () => narra({ fundo: 'caixa', hora: 'Hoje', titulo: 'A caixa de sapato', texto: [
    'A casa foi vendida. Só faltava esvaziar o quartinho dos fundos.',
    'Atrás das telhas que sobraram, uma caixa de sapato. Na tampa, o seu nome, na letra de alguém que você conhece bem.',
    'Dentro dela cabe um sábado inteiro dos anos 80. Do jeito que a memória guarda: a década toda misturada num dia só.'] }, cadastro);
  if ($('#cx')) $('#cx').onclick = caixa;
}
function cadastro() {
  topo('Hoje', 0);
  mostra(`<section class="cena"><form class="papel" id="f">
    <div><label for="nome">Como te chamavam em casa?</label><input id="nome" type="text" maxlength="18" autocomplete="off" required placeholder="O apelido que só a família usa"></div>
    <fieldset><legend>Se o telefone de casa tocasse agora, quem você queria que atendesse?</legend>
      <div class="opc">${['Mãe', 'Pai', 'Vó', 'Vô', 'Outra pessoa'].map((q, i) => `<label><input type="radio" name="q" id="q${i}" value="${q}" ${i ? '' : 'checked'}><span>${q}</span></label>`).join('')}</div></fieldset>
    <div id="outra" hidden><label for="qn">Como você chama essa pessoa?</label><input id="qn" type="text" maxlength="18" autocomplete="off"></div>
    <button class="b">Voltar pra lá</button><p class="miudo">Isso fica só neste aparelho.</p></form></section>`);
  const f = $('#f');
  f.onchange = () => { const o = f.q.value === 'Outra pessoa'; $('#outra').hidden = !o; $('#qn').required = o; };
  f.onsubmit = e => {
    e.preventDefault(); const n = $('#nome').value.trim(), q = f.q.value === 'Outra pessoa' ? $('#qn').value.trim() : f.q.value;
    if (!n || !q) return;
    S = { nome: n, quem: q, etapa: 0, caixa: [], bom: {}, fim: false }; salva(); Som.ficha(); segue();
  };
}

/* ---------- narração ---------- */
function narra({ fundo: f, pos, hora, titulo, texto, botao = 'Continuar', som = 'tema', fichas }, depois) {
  topo(hora, fichas); poeFundo(f, pos); musica(som);
  mostra(`<section class="cena"><div class="papel"><h2>${esc(titulo)}</h2><div class="fala" id="fala"></div><button class="b" id="vai">Continuar</button></div></section>`);
  let i = 0; const fala = $('#fala'), vai = $('#vai');
  const prox = () => {
    if (i >= texto.length) return depois();
    fala.innerHTML = `<p>${T(texto[i])}</p>`; diz(fala.textContent);
    if (!calmo) fala.firstChild.animate([{ opacity: 0 }, { opacity: 1 }], 600);
    if (++i === texto.length) vai.textContent = botao;
  };
  vai.onclick = () => { Som.clique(); prox(); }; prox(); vai.focus({ preventScroll: true });
}
function segue() {
  if (S.etapa >= ETAPAS.length) return S.fim ? caixa() : orelhao();
  const e = ETAPAS[S.etapa]; abre(e, S.etapa);
}
function abre(e, n) {
  narra({ fundo: e.fundo, pos: e.pos, hora: e.hora, titulo: e.nome, texto: e.texto, botao: 'Vamos', som: e.id === 'noite' ? 'grilos' : 'tema' }, () => joga(e, n));
}
function joga(e, n) {
  topo(e.hora); poeFundo(e.fundo, e.pos, true); musica(e.id === 'noite' ? 'grilos' : '');
  JOGOS[e.id](e, bom => { limpar.splice(0).forEach(f => f()); fecha(e, n, bom); });
}
function fecha(e, n, bom) {
  const nova = n === S.etapa;
  if (nova) S.etapa++;
  for (const a of e.achados) if (!S.caixa.includes(a)) S.caixa.push(a);
  if (bom) S.bom[e.id] = 1; salva();
  topo(e.hora); musica(e.id === 'noite' ? 'grilos' : 'tema'); poeFundo(e.fundo, e.pos, true);
  bom ? Som.ganho() : Som.perda(); if (nova) setTimeout(Som.ficha, 700);
  mostra(`<section class="larga"><div class="papel"><h2>${T(bom ? e.bom : e.ruim)}</h2>
    <p>${nova ? 'Você achou uma ficha no bolso. E isto aqui foi pra caixa:' : 'Isto aqui já mora na sua caixa:'}</p>
    <div class="achados">${e.achados.map(coisa).join('')}</div>
    <div class="recorte"><b>${esc(e.recorte[0])}</b>${esc(e.recorte[1])}</div>
    <div class="linha"><button class="b" id="vai">${nova ? (S.etapa < ETAPAS.length ? 'O dia continua' : 'Ir até o orelhão') : 'Voltar pra caixa'}</button>
    <button class="b leve" id="dnv">${bom ? 'Mais uma vez' : 'Tentar de novo'}</button></div></div></section>`);
  diz(bom ? e.bom : e.ruim);
  $('#vai').onclick = () => { Som.clique(); nova ? segue() : caixa(); };
  $('#dnv').onclick = () => joga(e, n);
}
const coisa = id => `<div class="coisa"><img src="${img(id)}" alt=""><b>${COISAS[id][0]}</b><span>${COISAS[id][1]}</span></div>`;

function caixa() {
  musica('tema'); poeFundo('caixa', '50% 50%', true); topo('A caixa de sapato');
  const ids = Object.keys(COISAS), falta = ids.length - S.caixa.length;
  mostra(`<section class="larga caixa"><div class="papel"><h2>A caixa de ${esc(S.nome)}</h2>
    <p>${falta ? `${S.caixa.length} lembranças guardadas. Ainda faltam ${falta}.` : 'As 24 lembranças estão aqui. Mostre pra quem viveu isso com você.'}</p>
    <div class="linha"><button class="b" id="v">${S.etapa < ETAPAS.length ? 'Continuar o dia' : S.fim ? 'Ligar de novo' : 'Ir até o orelhão'}</button><button class="b leve" id="ini">Tela inicial</button></div>
    <div class="achados">${ids.map(i => S.caixa.includes(i) ? coisa(i) : `<div class="coisa falta"><img src="${img(i)}" alt=""><b>Ainda não achei</b></div>`).join('')}</div>
    ${S.etapa ? `<div><p style="margin-bottom:8px"><b>Reviver um pedaço do dia</b></p><div class="opc">${ETAPAS.slice(0, S.etapa).map((e, i) => `<button class="b leve" data-e="${i}">${e.nome}</button>`).join('')}</div></div>` : ''}
  </div></section>`);
  $('#v').onclick = () => S.etapa >= ETAPAS.length ? orelhao() : segue(); $('#ini').onclick = capa;
  tela.querySelectorAll('[data-e]').forEach(b => b.onclick = () => abre(ETAPAS[b.dataset.e], +b.dataset.e));
}

/* ---------- palco: canvas dentro de uma foto. Mundo com 900 de altura ---------- */
function palco(e, { bg, cx = 800, extra = '' }) {
  mostra(`<section class="jogo"><div class="foto"><canvas tabindex="0" aria-label="${e.nome}. ${e.dica.replace(/<.*?>/g, '')}"></canvas></div><p class="dica" id="dica">${e.dica}</p>${extra}</section>`);
  const cv = $('canvas'), x = cv.getContext('2d'), p = { cv, x, t: 0 };
  const sobra = 62 + 14 + 22 + 74 + (extra ? 66 : 0);
  const mede = () => {
    const w = innerWidth - 44, h = Math.max(200, innerHeight - sobra), largo = w / h > 1.15;
    p.W = largo ? 1600 : 818; p.H = 900; p.x0 = lim(cx - p.W / 2, 0, 1600 - p.W); p.largo = largo;
    const k = Math.min(w / p.W, h / p.H); p.k = k; const d = Math.min(devicePixelRatio || 1, 2);
    cv.style.width = p.W * k + 'px'; cv.style.height = p.H * k + 'px'; cv.width = p.W * k * d; cv.height = p.H * k * d; p.s = k * d;
    p.mudou?.();
  };
  mede(); ouve(window, 'resize', mede);
  p.fundo = () => { x.setTransform(p.s, 0, 0, p.s, -p.x0 * p.s, 0); x.globalAlpha = 1; const b = I(bg); if (b?.width) x.drawImage(b, p.x0, 0, p.W, 900, p.x0, 0, p.W, 900); };
  p.ponto = ev => { const r = cv.getBoundingClientRect(); return [p.x0 + (ev.clientX - r.left) / p.k, (ev.clientY - r.top) / p.k]; };
  p.sprite = (n, X, Y, h, { rot = 0, flip = 1, a = 1, base = .5, w } = {}) => {
    const i = I(n); if (!i?.width) return; const W = w || h * i.width / i.height, H = w ? w * i.height / i.width : h;
    x.save(); x.globalAlpha = a; x.translate(X, Y); x.rotate(rot); x.scale(flip, 1); x.drawImage(i, -W / 2, -H * base, W, H); x.restore();
  };
  p.sombra = (X, Y, w) => { x.fillStyle = '#2a150855'; x.beginPath(); x.ellipse(X, Y, w, w * .2, 0, 0, 7); x.fill(); };
  p.txt = (t, X, Y, tam = 54, cor = '#ffcb2e', al = 'center') => { x.font = `${tam}px Shrikhand, Georgia, serif`; x.textAlign = al; x.lineJoin = 'round'; x.lineWidth = tam * .2; x.strokeStyle = '#2a1508'; x.strokeText(t, X, Y); x.fillStyle = cor; x.fillText(t, X, Y); };
  let aviso = '', ate = 0; p.avisa = (t, s = 1.4) => { aviso = t; ate = p.t + s; diz(t); };
  p.roda = f => { let ant = performance.now(), h; const q = n => { h = requestAnimationFrame(q); const dt = Math.min(.05, (n - ant) / 1000); ant = n; p.t += dt; p.fundo(); f(dt); if (p.t < ate) p.txt(aviso, p.x0 + p.W / 2, 190, p.largo ? 74 : 58); }; h = requestAnimationFrame(q); aoSair(() => cancelAnimationFrame(h)); };
  p.barra = (v, cor = '#ffcb2e') => { const w = p.W * .5, X = p.x0 + p.W * .25; x.fillStyle = '#2a1508cc'; x.beginPath(); x.roundRect(X - 6, 34, w + 12, 32, 16); x.fill(); if (v > .03) { x.fillStyle = cor; x.beginPath(); x.roundRect(X, 40, w * v, 20, 10); x.fill(); } };
  cv.focus({ preventScroll: true });
  return p;
}
const teclas = f => ouve(window, 'keydown', e => { if (e.target.closest?.('button,input,textarea')) return; if ([' ', 'Enter', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) { e.preventDefault(); f(e.key, e.repeat); } });

const JOGOS = {
/* 1. antena da TV */
tv(e, fim) {
  const p = palco(e, { bg: 'sala_tv', cx: 830, extra: '<input type="range" id="ant" min="-100" max="100" value="-80" aria-label="Girar a antena">' });
  const { x, cv } = p, r = $('#ant'); let alvo = 40, vai = 40, prox = 0, ok = 0, acabou = false;
  const ch = Som.continuo('chiado', 5000); aoSair(ch.para);
  const chuv = document.createElement('canvas'); chuv.width = 96; chuv.height = 68; const cx2 = chuv.getContext('2d'), px = cx2.createImageData(96, 68);
  const mira = ev => { r.value = ((p.ponto(ev)[0] - p.x0) / p.W * 200 - 100); };
  let ap = false; ouve(cv, 'pointerdown', ev => { ap = true; mira(ev); }); ouve(window, 'pointermove', ev => ap && mira(ev)); ouve(window, 'pointerup', () => ap = false);
  teclas(k => { r.value = +r.value + (k === 'ArrowLeft' ? -5 : k === 'ArrowRight' ? 5 : 0); });
  const NOTAS = [72, 76, 79, 76, 77, 74, 71, 67]; let nt = 0, ni = 0;
  p.roda(dt => {
    if (p.t > prox) { vai = rnd(-85, 85); prox = p.t + rnd(3.5, 5.5); }
    alvo += (vai - alvo) * dt * .9;
    const s = lim(1.25 - Math.abs(r.value - alvo) / 34, 0, 1); ch.vol(.1 * (1 - s));
    if (s > .75) ok += dt; if ((nt -= dt) < 0 && s > .6) { nt = .22; Som.nota(Som.hz(NOTAS[ni++ % 8]), .2, { t: 'square', v: .03 }); }
    // tela: desenho animado original, um balão sobre morros
    const X = 632, Y = 326, w = 380, h = 274, t = p.t;
    x.save(); x.beginPath(); x.roundRect(X, Y, w, h, 26); x.clip();
    x.translate((1 - s) * Math.sin(t * 31) * 26, 0);
    x.fillStyle = '#7cc8e8'; x.fillRect(X - 40, Y, w + 80, h);
    x.fillStyle = '#fff3b8'; x.beginPath(); x.arc(X + 312, Y + 62, 32, 0, 7); x.fill();
    x.fillStyle = '#fff'; for (let i = 0; i < 3; i++) { const c = X + ((i * 170 + t * 22) % 520) - 60; x.beginPath(); x.ellipse(c, Y + 70 + i * 34, 42, 14, 0, 0, 7); x.ellipse(c + 14, Y + 60 + i * 34, 24, 16, 0, 0, 7); x.fill(); }
    x.fillStyle = '#4fa35a'; x.beginPath(); x.ellipse(X + 90, Y + 290, 210, 76, 0, 0, 7); x.fill(); x.fillStyle = '#2f8450'; x.beginPath(); x.ellipse(X + 320, Y + 300, 190, 84, 0, 0, 7); x.fill();
    const bx = X + 180 + Math.sin(t * .7) * 50, by = Y + 112 + Math.sin(t * 1.3) * 14;
    ['#e8392b', '#ffcb2e', '#2b62c9', '#ffcb2e', '#e8392b'].forEach((c, i) => { x.fillStyle = c; x.beginPath(); x.ellipse(bx, by, 62 - i * 14 + (i === 4 ? 2 : 0), 66, 0, 0, 7); x.fill(); });
    x.strokeStyle = '#5a3418'; x.lineWidth = 3; x.beginPath(); x.moveTo(bx - 34, by + 55); x.lineTo(bx - 16, by + 98); x.moveTo(bx + 34, by + 55); x.lineTo(bx + 16, by + 98); x.stroke();
    x.fillStyle = '#9c6236'; x.fillRect(bx - 20, by + 96, 40, 26); [['#5a3418', -10], ['#f2c46b', 9]].forEach(([c, d]) => { x.fillStyle = '#e8b48a'; x.beginPath(); x.arc(bx + d, by + 90, 9, 0, 7); x.fill(); x.fillStyle = c; x.beginPath(); x.arc(bx + d, by + 86, 9, 3.1, 6.3); x.fill(); });
    x.restore();
    for (let i = 0; i < px.data.length; i += 4) { const v = Math.random() * 235; px.data[i] = px.data[i + 1] = px.data[i + 2] = v; px.data[i + 3] = 255; } cx2.putImageData(px, 0, 0);
    x.save(); x.beginPath(); x.roundRect(X, Y, w, h, 26); x.clip(); x.globalAlpha = lim(1.02 - s * 1.0, .06, 1); x.drawImage(chuv, X, Y, w, h);
    x.globalAlpha = .22; x.fillStyle = '#000'; for (let l = 0; l < h; l += 6) x.fillRect(X, Y + l, w, 2); x.globalAlpha = .12; x.fillStyle = '#fff'; x.fillRect(X, Y + ((t * 90) % (h + 60)) - 60, w, 40); x.restore();
    p.sprite('antena', 985, 285, 230, { rot: r.value / 100 * .9, base: 1 });
    p.barra(ok / 9, s > .75 ? '#ffcb2e' : '#c98a3a');
    if (!acabou && (ok >= 9 || p.t > 55)) { acabou = true; p.avisa(ok >= 9 ? 'Pegou!' : 'Acabou o desenho…', 2); tick(1300, () => fim(ok >= 9)); }
  });
},

/* 2. mercado da remarcação */
mercado(e, fim) {
  const ids = Object.keys(PRODUTOS), preco = Object.fromEntries(ids.map(i => [i, PRODUTOS[i][1]]));
  let din = 480, pedidos = ids.filter(i => i !== 'biscoito').sort(() => Math.random() - .5), ordem = [...ids], atual = null, comprou = 0, pos = 0, acabou = false;
  mostra(`<section class="jogo"><div class="foto"><div class="painel"><span id="ped"></span><span id="din"></span></div><div class="gondola" id="g"></div></div><p class="dica">${e.dica}</p></section>`);
  const g = $('#g'); g.innerHTML = ids.map(i => `<button type="button" data-p="${i}" aria-label="${PRODUTOS[i][0]}"><img src="${img(i)}" alt=""><span class="preco"></span></button>`).join('') + `<img id="fiscal" src="${img('fiscal')}" alt="">`;
  const bt = i => $(`[data-p=${i}]`, g);
  const pinta = () => { ids.forEach(i => { $('.preco', bt(i)).textContent = `Cz$ ${preco[i]}`; bt(i).style.order = ordem.indexOf(i); }); $('#din').textContent = `Cz$ ${din}`; };
  const pede = () => { atual = pedidos.shift(); if (!atual) return acaba(); ordem.sort(() => Math.random() - .5); pinta(); $('#ped').textContent = `“Pega o ${PRODUTOS[atual][0]}!”`; diz($('#ped').textContent); };
  const fiscal = () => {
    if (acabou) return; const livres = ids.filter(i => i !== 'biscoito' || Math.random() < .3).filter(i => i === atual || pedidos.includes(i) || i === 'biscoito');
    const i = livres[Math.floor(Math.random() * livres.length)]; if (!i) return;
    pos = ordem.indexOf(i); const f = $('#fiscal'); f.style.left = `calc(${pos % 4 * 25}% + 6%)`; f.style.top = pos < 4 ? '2%' : '52%';
    tick(600, () => { if (acabou) return; preco[i] = Math.ceil(preco[i] * 1.22); Som.tec(); pinta(); const t = $('.preco', bt(i)); t.classList.add('sobe'); tick(500, () => t.classList.remove('sobe')); });
    tick(Math.max(950, 1700 - comprou * 100), fiscal);
  };
  const acaba = () => { if (acabou) return; acabou = true; const s = din >= preco.biscoito && comprou === 7; $('#ped').textContent = s ? 'Sobrou dinheiro!' : 'Deu a conta certinha.'; tick(1300, () => fim(s)); };
  g.onclick = ev => {
    const b = ev.target.closest('[data-p]'); if (!b || acabou || !atual) return; const i = b.dataset.p;
    if (i !== atual) { Som.perda(); $('#ped').textContent = i === 'biscoito' ? '“Biscoito, só se sobrar.”' : `“Não! O ${PRODUTOS[atual][0]}!”`; return; }
    if (preco[i] > din) { $('#ped').textContent = 'Não deu o dinheiro.'; return acaba(); }
    din -= preco[i]; comprou++; atual = null; Som.nota(880, .1); Som.nota(1320, .25, { em: .08 }); pinta(); $('#ped').textContent = 'No carrinho!'; tick(650, pede);
  };
  pede(); tick(1200, fiscal);
},

/* 3. gol de chinelo */
gol(e, fim) {
  const p = palco(e, { bg: 'gol', cx: 780 }), { x, cv } = p;
  let L, R; p.mudou = () => { if (p.largo) { L = 235; R = 1345; } else { L = p.x0 + 90; R = p.x0 + p.W - 90; } }; p.mudou();
  const chao = 612; let gols = 0, chutes = 0, bola = null, gx = 780, mx = 780, carro = null, proxCarro = 5, cao = null, proxCao = 11, espera = 0, acabou = false, voa = 0;
  const chuta = () => {
    if (bola || espera > 0 || acabou || p.t < .4) return; chutes++; Som.chute();
    bola = { t: 0, x0: p.x0 + p.W / 2, tx: mx, ty: rnd(350, 520), carro: !!carro };
    const d = mx - gx, alc = (R - L) * .23; bola.pega = Math.abs(d) < alc && mx > L && mx < R; bola.gx = gx; bola.dx = lim(d, -alc, alc);
  };
  ouve(cv, 'pointerdown', ev => { ev.preventDefault(); chuta(); }); teclas((k, rep) => !rep && (k === ' ' || k === 'Enter' || k === 'ArrowUp') && chuta());
  const fecha = (t, g) => { bola = null; espera = 1.1; if (g) { gols++; Som.ganho(); } else Som.perda(); p.avisa(t, 1.2); if (gols >= 3 || chutes >= 7) { acabou = true; tick(1500, () => fim(gols >= 3)); } };
  p.roda(dt => {
    espera -= dt; const t = p.t, m = (L + R) / 2, a = (R - L) / 2;
    mx = m + Math.sin(t * 1.55) * a * 1.12; if (!bola) gx = m + Math.sin(t * 1.02 + 1) * a * .55 + Math.sin(t * 2.3) * a * .15;
    if (!p.largo) for (const X of [L, R]) { p.sombra(X, chao + 6, 40); x.fillStyle = '#f4f0e4'; x.beginPath(); x.ellipse(X, chao - 52, 27, 62, 0, 0, 7); x.fill(); x.strokeStyle = '#2b62c9'; x.lineWidth = 9; x.lineCap = 'round'; x.beginPath(); x.moveTo(X - 21, chao - 38); x.quadraticCurveTo(X - 14, chao - 74, X, chao - 90); x.quadraticCurveTo(X + 14, chao - 74, X + 21, chao - 38); x.stroke(); }
    // goleiro
    if (bola && bola.t > .12) { voa = Math.min(1, (bola.t - .12) / .3); const s = Math.sign(bola.dx) || 1; gx = bola.gx + bola.dx * voa * .8; p.sombra(gx, chao, 90); p.sprite('voando', gx, chao - 60 - Math.sin(voa * 2.6) * 110, 0, { w: 330, flip: s, rot: -s * .25 }); }
    else { p.sombra(gx, chao, 80); p.sprite('goleiro', gx, chao + 4 + Math.abs(Math.sin(t * 5)) * -9, 265, { base: 1 }); }
    // mira
    if (!bola && !acabou) { x.strokeStyle = mx > L && mx < R ? '#fff' : '#ff6a4a'; x.lineWidth = 8; x.beginPath(); x.arc(mx, 430, 34, 0, 7); x.moveTo(mx - 52, 430); x.lineTo(mx - 20, 430); x.moveTo(mx + 20, 430); x.lineTo(mx + 52, 430); x.stroke(); }
    // cachorro e carro passam na frente
    if (!cao && !carro && t > proxCao) cao = { x: p.x0 - 160 }; if (cao) { cao.x += 330 * dt; p.sombra(cao.x, 716, 90); p.sprite('cachorro', cao.x, 716 - Math.abs(Math.sin(t * 9)) * 12, 170, { base: 1 }); if (cao.x > p.x0 + p.W + 200) { cao = null; proxCao = t + rnd(9, 14); } }
    if (!carro && !cao && !bola && t > proxCarro - 1.2 && t > proxCarro) { carro = { x: p.x0 - 900 }; p.avisa('Olha o carro!', 2); Som.buzina(); }
    if (carro) { carro.x += (p.largo ? 760 : 560) * dt; p.sombra(carro.x, 742, 260); p.sprite('carro', carro.x, 748 + Math.sin(t * 30) * 2, 0, { w: 540, base: 1 }); if (carro.x > p.x0 + p.W + 300) { carro = null; proxCarro = t + rnd(7, 11); } }
    // bola
    if (bola) {
      bola.t += dt; const k = Math.min(1, bola.t / .55), bx = bola.x0 + (bola.tx - bola.x0) * k, by = 800 + (bola.ty - 800) * k - Math.sin(k * 3.1) * 60; p.sprite('bola', bx, by, 110 - 52 * k, { rot: t * 14 });
      if (carro && k > .2 && k < .5 && Math.abs(carro.x - bx) < 270) fecha('No Fusca do seu Zé!');
      else if (cao && k > .2 && k < .5 && Math.abs(cao.x - bx) < 110) fecha('O Caramelo defendeu!');
      else if (k >= 1) bola.pega ? fecha(['Betinho pegou!', 'Na mão dele!', '“Aqui não!”'][chutes % 3]) : mx && (bola.tx < L || bola.tx > R) ? fecha('No quintal da vizinha!') : fecha(['GOOOL!', 'É GOL!', 'QUE GOLAÇO!'][gols % 3], 1);
    } else if (!acabou) { p.sombra(p.x0 + p.W / 2, 852, 58); p.sprite('bola', p.x0 + p.W / 2, 800, 110); }
    p.txt(`${gols} gol${gols === 1 ? '' : 's'}`, p.x0 + 30, 76, 50, '#ffcb2e', 'left'); p.txt(`${7 - chutes} chute${7 - chutes === 1 ? '' : 's'}`, p.x0 + p.W - 30, 76, 50, '#fff', 'right');
  });
},

/* 4. pipa */
pipa(e, fim) {
  const p = palco(e, { bg: 'ceu', cx: 800 }), { x, cv } = p, DUR = 34;
  let y = 420, vy = 0, seg = false, obs = [], prox = 1.6, vidas = 3, inv = 0, acabou = false, ventos = 0, rabo = [];
  ouve(cv, 'pointerdown', ev => { ev.preventDefault(); seg = true; }); ouve(window, 'pointerup', () => seg = false); ouve(window, 'pointercancel', () => seg = false);
  teclas(k => { if (k === ' ' || k === 'ArrowUp') seg = true; }); ouve(window, 'keyup', () => seg = false);
  const ch = Som.continuo('chiado', 500); aoSair(ch.para);
  p.roda(dt => {
    const t = p.t, KX = p.x0 + p.W * .27, vel = (p.largo ? 400 : 300) + t * 5;
    if (!acabou) { vy += (seg ? -900 : 720) * dt; vy = lim(vy, -420, 420); y += vy * dt; if (y < 90) { y = 90; vy = 0; } if (y > 780) { y = 780; vy = -260; } }
    ch.vol(.05 + Math.abs(vy) / 6000);
    if (!acabou && t > prox && t < DUR - 2.5) { prox = t + rnd(1.15, 1.7) * (p.largo ? 1 : 1.12); const q = Math.random(), X = p.x0 + p.W + 120; obs.push(q < .42 ? { k: 'poste', x: X, y: rnd(480, 640) } : q < .74 ? { k: 'urubu', x: X, y: rnd(130, 430), f: rnd(0, 6) } : { k: 'vento', x: X, y: rnd(180, 620) }); }
    inv -= dt;
    for (const o of obs) {
      o.x -= vel * dt * (o.k === 'urubu' ? 1.2 : 1);
      if (o.k === 'poste') { x.fillStyle = '#4a2f22'; x.fillRect(o.x - 13, o.y, 26, 900 - o.y); x.fillStyle = '#6b4631'; x.fillRect(o.x - 13, o.y, 8, 900 - o.y); x.fillStyle = '#3a241a'; x.fillRect(o.x - 84, o.y + 26, 168, 14); x.fillRect(o.x - 60, o.y + 74, 120, 12); x.fillStyle = '#d9e2d6'; [-74, -30, 24, 66].forEach(d => x.fillRect(o.x + d, o.y + 10, 9, 17)); }
      else if (o.k === 'urubu') { o.y += Math.sin(t * 2 + o.f) * 40 * dt; const b = Math.sin(t * 6 + o.f) * 26; x.fillStyle = '#241a22'; x.beginPath(); x.moveTo(o.x - 88, o.y - b); x.quadraticCurveTo(o.x - 40, o.y - 34, o.x, o.y - 6); x.quadraticCurveTo(o.x + 40, o.y - 34, o.x + 88, o.y - b); x.quadraticCurveTo(o.x + 36, o.y + 2, o.x + 14, o.y + 20); x.lineTo(o.x + 30, o.y + 36); x.lineTo(o.x - 4, o.y + 24); x.quadraticCurveTo(o.x - 36, o.y + 4, o.x - 88, o.y - b); x.fill(); x.fillStyle = '#b8482f'; x.beginPath(); x.arc(o.x - 22, o.y + 6, 10, 0, 7); x.fill(); }
      else if (!o.foi) { x.strokeStyle = '#fffbe8'; x.lineWidth = 8; x.lineCap = 'round'; for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(o.x - 54 + i * 10, o.y - 22 + i * 22); x.bezierCurveTo(o.x - 10, o.y - 40 + i * 22, o.x + 10, o.y + i * 22, o.x + 54 - i * 12, o.y - 24 + i * 22); x.stroke(); } }
      const bate = o.k === 'poste' ? Math.abs(o.x - KX) < 62 && y > o.y - 20 : Math.hypot(o.x - KX, o.y - y) < (o.k === 'urubu' ? 78 : 95);
      if (bate && !o.foi && !acabou) {
        if (o.k === 'vento') { o.foi = 1; ventos++; vy = -180; Som.nota(Som.hz(72 + ventos % 8 * 2), .4, { t: 'sine', v: .12 }); }
        else if (inv <= 0) { o.foi = 1; vidas--; inv = 1.5; Som.perda(); p.avisa(o.k === 'poste' ? 'Cuidado com o fio!' : 'Sai, urubu!', 1); if (vidas <= 0) { acabou = true; tick(1500, () => fim(false)); } }
      }
    }
    obs = obs.filter(o => o.x > p.x0 - 200);
    if (acabou && vidas <= 0) y += 260 * dt;
    // linha e pipa
    x.strokeStyle = '#fffbe8aa'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(KX, y); x.quadraticCurveTo(KX - 60, y + 300, p.x0 - 20, 920); x.stroke();
    if (inv <= 0 || Math.sin(t * 30) > 0) p.sprite('pipa', KX, y, 210, { rot: lim(vy / 900, -.4, .4) + Math.sin(t * 3) * .06, base: .3 });
    p.barra(lim(t / DUR, 0, 1)); for (let i = 0; i < vidas; i++) p.sprite('pipa', p.x0 + 44 + i * 52, 56, 74);
    // o sol baixando
    x.globalAlpha = lim(t / DUR, 0, 1) * .3; x.fillStyle = '#e0572a'; x.globalCompositeOperation = 'multiply'; x.fillRect(p.x0, 0, p.W, 900); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
    if (!acabou && t > DUR) { acabou = true; p.avisa('Que altura!', 2); tick(1500, () => fim(true)); }
  });
},

/* 5. rebobinar com lápis e gravar do rádio */
fita(e, fim) {
  const p = palco(e, { bg: 'quarto', cx: 560, extra: '<button class="b" id="rec" hidden>Gravar</button>' }), { x, cv } = p, rec = $('#rec'), VOLTAS = 6;
  let fase = 0, ang = 0, ult = null, giro = 0, t0 = 0, grav = false, bons = 0, ruins = 0, tot = 0, acabou = false, toca = null, tipoAnt = '', clk = 0;
  aoSair(() => toca?.());
  const roda = d => { ang += d; giro += Math.abs(d); clk += Math.abs(d); if (clk > .8) { clk = 0; Som.chiado(.03, { v: .12, f: 1800 }); } if (fase === 0 && giro > VOLTAS * Math.PI * 2) grava(); };
  const a = ev => { const [X, Y] = p.ponto(ev); return Math.atan2(Y - 450, X - (p.x0 + p.W / 2)); };
  ouve(cv, 'pointerdown', ev => { ult = a(ev); }); ouve(window, 'pointerup', () => ult = null);
  ouve(window, 'pointermove', ev => { if (ult === null || fase) return; const n = a(ev); let d = n - ult; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; ult = n; roda(d); });
  const alterna = () => { if (fase !== 1 || acabou) return; grav = !grav; rec.textContent = grav ? 'Pausar' : 'Gravar'; rec.classList.toggle('leve', grav); Som.chiado(.05, { v: .25, f: 900 }); };
  rec.onclick = alterna; ouve(cv, 'pointerdown', () => fase && alterna()); teclas((k, rep) => fase ? !rep && alterna() : roda(.5));
  // trilha: fala, música, fala... (duração em segundos)
  const TR = []; let ac = 0; const add = (k, d, m) => { TR.push({ k, a: ac, b: ac += d, m }); };
  add('fala', 3); add('mus', rnd(6, 8), 0); add('fala', rnd(2, 3.2)); add('mus', rnd(6, 8.5), 1); add('fala', rnd(1.6, 3)); add('mus', rnd(5.5, 8), 2); add('fala', 2);
  const FALAS = ['“Alô você que está em casa…”', '“…e essa foi pra Sandra, do Jardim América!”', '“Dezoito horas e doze minutos!”', '“Fica aí que tem mais!”'];
  const grava = () => { fase = 1; t0 = p.t + 1; Som.ganho(); rec.hidden = false; $('#dica').innerHTML = 'Grave <b>só a música</b>. Quando o locutor abrir a boca, pause.'; diz($('#dica').textContent); };
  p.roda(() => {
    x.fillStyle = '#1c122077'; x.fillRect(p.x0, 0, p.W, 900); const mx = p.x0 + p.W / 2, my = 450, q = p.t - t0;
    const pr = fase ? 1 - lim(q / ac, 0, 1) : lim(giro / (VOLTAS * Math.PI * 2), 0, 1); if (fase && q > 0) ang += .05;
    // fita
    x.save(); x.translate(mx, my - (fase ? 90 : 0)); x.scale(1.05, 1.05);
    x.fillStyle = '#0007'; x.beginPath(); x.roundRect(-330, -196, 676, 430, 26); x.fill(); x.fillStyle = '#e9dfc8'; x.beginPath(); x.roundRect(-340, -212, 680, 424, 26); x.fill();
    x.fillStyle = '#f0642a'; x.fillRect(-300, -178, 600, 250); x.fillStyle = '#ffcb2e'; x.fillRect(-300, -30, 600, 36); x.fillStyle = '#fffaf0'; x.fillRect(-280, -164, 560, 62);
    x.fillStyle = '#2a1508'; x.font = '700 40px Kalam, cursive'; x.textAlign = 'center'; x.fillText('Só as melhores · lado A', 0, -120);
    x.fillStyle = '#241a22'; x.beginPath(); x.roundRect(-210, -84, 420, 134, 67); x.fill();
    [[-130, pr], [130, 1 - pr]].forEach(([X, v]) => { x.fillStyle = '#5a3a26'; x.beginPath(); x.arc(X, -17, 38 + v * 26, 0, 7); x.fill(); x.fillStyle = '#fdf6e3'; x.beginPath(); x.arc(X, -17, 32, 0, 7); x.fill(); x.save(); x.translate(X, -17); x.rotate(ang); x.fillStyle = '#241a22'; for (let i = 0; i < 6; i++) { x.rotate(Math.PI / 3); x.fillRect(-4, 14, 8, 14); } x.restore(); });
    x.fillStyle = '#cfc3a6'; x.beginPath(); x.moveTo(-210, 212); x.lineTo(-180, 120); x.lineTo(180, 120); x.lineTo(210, 212); x.fill();
    if (!fase) { x.save(); x.translate(-130, -17); x.rotate(ang); x.fillStyle = '#ffcb2e'; x.fillRect(-13, -15, 26, 290); x.fillStyle = '#e8a21c'; x.fillRect(4, -15, 9, 290); x.fillStyle = '#c9240f'; x.beginPath(); x.roundRect(-13, 262, 26, 34, 8); x.fill(); x.restore(); }
    x.restore();
    if (!fase) { p.barra(pr); return; }
    // faixa do rádio passando pela agulha
    const Y = 670, H = 120, ag = p.x0 + p.W * .7, PX = 95; x.fillStyle = '#1c1220ee'; x.fillRect(p.x0, Y - 14, p.W, H + 28);
    for (const s of TR) { const A = ag + (s.a - q) * PX, B = ag + (s.b - q) * PX; if (B < p.x0 || A > p.x0 + p.W) continue; x.fillStyle = s.k === 'mus' ? ['#1f9a5a', '#2b78d9', '#d9438a'][s.m] : '#6e5d55'; x.fillRect(A, Y, B - A - 4, H); x.save(); x.beginPath(); x.rect(A, Y, B - A - 4, H); x.clip(); x.fillStyle = '#fff8'; for (let i = 0; i < (B - A) / 16; i++) { const h = s.k === 'mus' ? 24 + 60 * Math.abs(Math.sin(i * 1.7 + s.a)) : 10 + 26 * Math.abs(Math.sin(i * 2.9)); x.fillRect(A + i * 16, Y + H / 2 - h / 2, 7, h); } x.restore(); }
    x.fillStyle = grav ? '#ff3b1f' : '#ffcb2e'; x.fillRect(ag - 4, Y - 26, 8, H + 52);
    if (grav) { x.beginPath(); x.arc(p.x0 + 56, 60, 18 + Math.sin(p.t * 6) * 4, 0, 7); x.fill(); p.txt('REC', p.x0 + 92, 77, 46, '#fff', 'left'); }
    const s = q < 0 ? null : TR.find(s => q >= s.a && q < s.b), tipo = s ? s.k + s.a : '';
    if (tipo !== tipoAnt) { tipoAnt = tipo; toca?.(); toca = s ? (s.k === 'mus' ? Som.radio(s.m) : Som.locutor()) : null; }
    const dt = Math.min(.05, p.t - (p.ta ?? p.t)); p.ta = p.t;
    if (s?.k === 'mus') { tot += dt; if (grav) bons += dt; } else if (s) { p.txt(FALAS[TR.indexOf(s) / 2], mx, 615, p.largo ? 40 : 30, '#fff'); if (grav) ruins += dt; }
    if (!acabou && q >= ac) { acabou = true; const n = lim((bons - ruins) / tot, 0, 1); p.avisa(`${Math.round(n * 100)}% limpa`, 2); tick(1700, () => fim(n >= .7)); }
  });
},

/* 6. quatro cores */
luzes(e, fim) {
  const COR = ['#17a34a', '#e02a1f', '#f5c518', '#1f6fe0'], NOME = ['verde', 'vermelho', 'amarelo', 'azul'], NT = [64, 69, 73, 57];
  mostra(`<section class="jogo"><div class="luzes">${COR.map((c, i) => `<button type="button" style="--c:${c}" aria-label="${NOME[i]}"></button>`).join('')}<div><b id="n">1</b><span id="st"></span></div></div><p class="dica" style="margin-top:18px">${e.dica}</p></section>`);
  const bs = [...tela.querySelectorAll('.luzes button')], seq = []; let vez = false, i = 0, erros = 0; const st = t => { $('#st').textContent = t; };
  const acende = (k, d = 380) => { bs[k].classList.add('on'); Som.nota(Som.hz(NT[k]), d / 1000 + .1, { t: 'square', v: .06 }); setTimeout(() => bs[k].classList.remove('on'), d); };
  const mostraSeq = () => { vez = false; i = 0; st('olhe'); $('#n').textContent = seq.length; const pa = Math.max(430, 680 - seq.length * 35); seq.forEach((k, j) => tick(700 + j * pa, () => { acende(k, pa * .65); diz(NOME[k]); })); tick(700 + seq.length * pa, () => { vez = true; st('repita'); }); };
  const nova = () => { let k; do k = Math.floor(Math.random() * 4); while (seq.length > 1 && seq.at(-1) === k && seq.at(-2) === k); seq.push(k); mostraSeq(); };
  const aperta = k => {
    if (!vez) return; acende(k, 230);
    if (k !== seq[i]) { vez = false; erros++; Som.perda(); st('ih, errou'); return tick(1100, () => erros > 2 ? fim(false) : mostraSeq()); }
    if (++i === seq.length) { vez = false; st('isso!'); tick(700, () => seq.length >= 6 ? fim(true) : nova()); }
  };
  bs.forEach((b, k) => b.onpointerdown = () => aperta(k)); bs.forEach((b, k) => b.onclick = ev => ev.detail === 0 && aperta(k)); tick(500, nova);
},

/* 7. vaga-lumes */
noite(e, fim) {
  const p = palco(e, { bg: 'noite', cx: 900, extra: '<button class="b" id="solta" hidden>Soltar os vaga-lumes</button>' }), { x, cv } = p; let n = 0, solto = 0;
  const V = VAGALUMES.map((_, i) => ({ x: rnd(p.x0 + 90, p.x0 + p.W - 90), y: rnd(120, 640), a: rnd(0, 6), v: rnd(.5, 1), f: rnd(0, 6), i }));
  const jar = () => [p.x0 + p.W - 120, 770];
  const pega = v => { if (!v || v.p) return; v.p = 1; const [q, t] = VAGALUMES[n++]; Som.nota(Som.hz(72 + n * 2), 1.4, { t: 'sine', v: .12 }); Som.nota(Som.hz(84 + n * 2), 1, { t: 'sine', v: .04, em: .1 }); $('#dica').innerHTML = `<b>${T(q)}:</b> ${T(t)}`; diz($('#dica').textContent); if (n === V.length) tick(3200, () => { $('#solta').hidden = false; }); };
  ouve(cv, 'pointerdown', ev => { const [X, Y] = p.ponto(ev); const v = V.filter(v => !v.p).sort((a, b) => Math.hypot(a.x - X, a.y - Y) - Math.hypot(b.x - X, b.y - Y))[0]; if (v && Math.hypot(v.x - X, v.y - Y) < (p.largo ? 80 : 95)) pega(v); });
  teclas((k, rep) => !rep && (k === ' ' || k === 'Enter') && pega(V.find(v => !v.p)));
  $('#solta').onclick = () => { solto = p.t; $('#solta').hidden = true; $('#dica').textContent = 'E eles foram, um por um, brincar de estrela.'; Som.ganho(); tick(4600, () => fim(true)); };
  p.roda(dt => {
    const [jx, jy] = jar(), t = p.t;
    p.sprite('pote', jx, jy, 210, { a: .85 });
    for (const v of V) {
      if (solto) { v.y -= (90 + v.i * 26) * dt; v.x += Math.sin(t * 2 + v.f) * 60 * dt - 40 * dt; }
      else if (v.p) { v.x += (jx + Math.sin(t * v.v * 2 + v.f) * 42 - v.x) * dt * 4; v.y += (jy + 25 + Math.cos(t * v.v * 2.6 + v.f) * 48 - v.y) * dt * 4; }
      else { v.a += rnd(-3, 3) * dt; v.x += Math.cos(v.a) * 75 * v.v * dt; v.y += Math.sin(v.a) * 60 * v.v * dt; if (v.x < p.x0 + 60 || v.x > p.x0 + p.W - 60) { v.a = Math.PI - v.a; v.x = lim(v.x, p.x0 + 61, p.x0 + p.W - 61); } if (v.y < 90 || v.y > 660) { v.a = -v.a; v.y = lim(v.y, 91, 659); } }
      const b = .55 + .45 * Math.sin(t * 2.4 + v.f), r = 60, g = x.createRadialGradient(v.x, v.y, 0, v.x, v.y, r); g.addColorStop(0, `rgba(226,255,120,${b})`); g.addColorStop(.25, `rgba(190,240,70,${b * .45})`); g.addColorStop(1, 'rgba(160,220,40,0)'); x.fillStyle = g; x.fillRect(v.x - r, v.y - r, r * 2, r * 2); x.fillStyle = '#fbffd8'; x.beginPath(); x.arc(v.x, v.y, 6, 0, 7); x.fill();
    }
  });
},
};

/* ---------- final: o orelhão ---------- */
function orelhao() {
  narra({ fundo: 'orelhao', pos: '71% 50%', hora: '9 da noite', titulo: 'O orelhão', som: 'grilos', fichas: 7, botao: 'Pôr a primeira ficha', texto: [
    'A luz voltou, a rua esvaziou, e você está aqui, com sete fichas na mão.',
    'Cada ficha paga um pedacinho de conversa. Depois da última, a linha cai.',
    'Do outro lado, um telefone vai tocar numa casa que você conhece de olhos fechados.'] }, discar);
}
function discar() {
  Som.ficha(); topo('9 da noite', 7);
  const NUM = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0], at = i => { const a = (-60 + i * -28) * Math.PI / 180; return [100 + 68 * Math.cos(a), 100 + 68 * Math.sin(a)]; };
  mostra(`<section class="fone"><div class="papel"><p>Disque o número de casa. <b>Aquele que você ainda sabe de cor.</b></p></div><p class="visor" id="vis" aria-live="polite"></p>
    <svg class="disco" viewBox="0 0 200 200" role="group" aria-label="Disco do telefone"><circle cx="100" cy="100" r="98" fill="#0f0d12"/><circle cx="100" cy="100" r="93" fill="#cfd3d6"/>
      ${NUM.map((n, i) => { const [X, Y] = at(i); return `<text x="${X}" y="${Y + 6}" text-anchor="middle" font-size="17" font-weight="700" font-family="Asap,sans-serif" fill="#1c1220">${n}</text>`; }).join('')}
      <g class="r" id="rod"><path fill="#1f1b22" fill-opacity=".28" fill-rule="evenodd" d="M100 9a91 91 0 1 0 .1 0z${NUM.map((_, i) => { const [X, Y] = at(i); return `M${X - 13} ${Y}a13 13 0 1 0 26 0a13 13 0 1 0 -26 0z`; }).join('')}"/>${NUM.map((n, i) => { const [X, Y] = at(i); return `<g class="furo" data-n="${n}" tabindex="0" role="button" aria-label="${n}"><circle cx="${X}" cy="${Y}" r="14.5" fill="#fff" fill-opacity="0" stroke="#1f1b22" stroke-width="2"/></g>`; }).join('')}<circle cx="100" cy="100" r="36" fill="#f0642a"/><text x="100" y="105" text-anchor="middle" font-size="13" font-weight="700" font-family="Asap,sans-serif" fill="#2a1508">casa</text></g>
      <path d="M176 142l-20-9" stroke="#8b9196" stroke-width="7" stroke-linecap="round"/></svg>
    <div class="linha" style="justify-content:center"><button class="b" id="lig" disabled>Ligar</button><button class="b leve" id="esq">Não lembro mais</button></div></section>`);
  poeFundo('orelhao', '71% 50%', true);
  let num = '', gira = false; const rod = $('#rod'), vis = $('#vis'), lig = $('#lig');
  const mostraN = () => { vis.textContent = num.length > 4 ? num.slice(0, -4) + '-' + num.slice(-4) : num; lig.disabled = num.length < 5; };
  const disca = n => new Promise(ok => {
    if (gira || num.length >= 9) return ok(); gira = true; const i = NUM.indexOf(+n), g = 70 + i * 28, ida = 160 + i * 34, volta = 220 + i * 75;
    rod.style.transition = `transform ${ida}ms ease-in`; rod.style.transform = `rotate(${g}deg)`;
    tick(ida, () => { rod.style.transition = `transform ${volta}ms linear`; rod.style.transform = 'rotate(0deg)'; for (let k = 0; k <= i; k++) tick(k * 75, () => Som.chiado(.03, { v: .14, f: 2200 })); tick(volta, () => { gira = false; num += n; mostraN(); ok(); }); });
  });
  tela.querySelectorAll('.furo').forEach(f => { f.onclick = () => disca(f.dataset.n); f.onkeydown = ev => (ev.key === 'Enter' || ev.key === ' ') && (ev.preventDefault(), disca(f.dataset.n)); });
  ouve(window, 'keydown', ev => /^\d$/.test(ev.key) && disca(ev.key));
  $('#esq').onclick = async ev => { ev.target.disabled = true; ev.target.textContent = 'Os dedos lembram…'; num = ''; mostraN(); for (const d of '2741986') await disca(d); };
  lig.onclick = ligacao;
}
function ligacao() {
  musica(''); let f = 7;
  mostra('<section class="fone"><div class="voz" id="voz" aria-live="polite"></div><div class="esc" id="esc"></div></section>'); poeFundo('orelhao', '71% 50%');
  const voz = $('#voz'), op = $('#esc'), linha = Som.continuo('chiado', 1400); linha.vol(.006); aoSair(linha.para);
  const fala = (t, c) => { const p = document.createElement('p'); p.className = c; p.textContent = t.replaceAll('{nome}', S.nome); voz.append(p); while (voz.children.length > 7) voz.firstChild.remove(); voz.scrollTop = 1e5; if (c === 'ela') [0, 1, 2].forEach(i => Som.nota(rnd(210, 260), .12, { t: 'sine', v: .035, em: i * .14 })); };
  const pausa = ms => new Promise(r => tick(ms, r));
  const escolhe = ops => new Promise(r => { op.innerHTML = ops.map((o, i) => `<button class="b leve" data-i="${i}">${esc(o)}</button>`).join(''); op.querySelectorAll('button').forEach(b => b.onclick = () => { op.innerHTML = ''; r(+b.dataset.i); }); });
  const escreve = () => new Promise(r => { op.innerHTML = '<div class="papel"><label for="carta"><b>Escreva aqui.</b> Ninguém mais vai ler: isto não é salvo em lugar nenhum.</label><textarea id="carta" maxlength="600"></textarea><button class="b" id="diz">Dizer</button></div>'; $('#carta').focus(); $('#diz').onclick = () => { const v = $('#carta').value.trim(); op.innerHTML = ''; r(v); }; });
  (async () => {
    for (let i = 0; i < 3; i++) { fala(i ? 'tuuu…' : 'Chamando. tuuu…', 'ruido'); Som.chama(); await pausa(2300); }
    Som.chiado(.08, { v: .3, f: 700 }); await pausa(600); fala('Alô?', 'ela'); await pausa(1900); fala('… {nome}? É você?', 'ela'); await pausa(1300);
    for (const c of LIGACAO) {
      if (c.ultima) { Som.ocupado(2); fala('É a última ficha.', 'ruido'); await pausa(1600); }
      const e = await escolhe(c.op); fala(c.op[e], 'eu'); topo(S.quem, --f); Som.ficha();
      if (c.escreve) { const v = await escreve(); fala(v || '(silêncio)', 'eu'); await pausa(1200); }
      await pausa(1400);
      for (const r of c['r' + (e + 1)] && e ? c['r' + (e + 1)] : c.r) { fala(r, 'ela'); await pausa(calmo ? 800 : 900 + r.length * 32); }
    }
    linha.vol(0); Som.ocupado(6); fala('tu, tu, tu, tu…', 'ruido'); await pausa(3800); final();
  })();
  topo(S.quem, 7);
}
function final() {
  S.fim = true; salva(); poeFundo('casa', '56% 50%'); musica('tema'); hud.hidden = true;
  mostra(`<section class="fim surge"><h2>Você foi correndo.</h2><p>A porta estava aberta, a mesa estava posta, e tinha um lugar com o seu nome.</p>
    <p>Naquele tempo, pra ouvir a voz de casa, era preciso ter ficha, achar um orelhão e torcer pra alguém atender.</p>
    <p>Se essa pessoa ainda atende, <b>liga pra ela hoje</b>. Se não atende mais, conta pra alguém como ela era. É assim que a linha não cai.</p>
    <div class="linha"><button class="b" id="cx">Abrir minha caixa</button><button class="b leve" id="cop">Copiar um convite</button><button class="b leve" id="ini">Voltar ao começo</button></div></section>`);
  $('#cx').onclick = caixa; $('#ini').onclick = capa;
  $('#cop').onclick = async ev => { try { await navigator.clipboard.writeText(`Voltei pros anos 80 por 15 minutos e terminei ligando pra casa de um orelhão. Joga “A última ficha” e me conta quem atendeu.${/^http/.test(location.href) && top === self ? ' ' + location.href : ''}`); ev.target.textContent = 'Copiado. Agora é só colar'; } catch (e) { ev.target.textContent = 'Não consegui copiar'; } };
}

/* ---------- início ---------- */
window.jogo = { estado: () => S, ir: n => { S.etapa = n; S.nome ||= 'Teste'; S.quem ||= 'Mãe'; joga(ETAPAS[n], n); }, final, ligacao, discar, caixa };
['rua', 'caixa'].forEach(carrega);
Promise.all([carrega('rua'), document.fonts?.load('40px Shrikhand').catch(() => {})].filter(Boolean)).then(() => {
  capa();
  ['sala', 'sala_tv', 'mercado', 'gol', 'ceu', 'quarto', 'noite', 'orelhao', 'casa', 'fiscal', 'goleiro', 'voando', 'carro', 'cachorro', 'pote', ...Object.keys(COISAS), ...Object.keys(PRODUTOS)].forEach(carrega);
});
}
