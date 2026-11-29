const listaEl = document.getElementById("lista-ocorrencias");
const filtroStatusEl = document.getElementById("filtro-status");
const filtroTipoEl = document.getElementById("filtro-tipo");
const filtroBairroEl = document.getElementById("filtro-bairro");

const modalEl = document.getElementById("modal-form");
const formEl = document.getElementById("form-ocorrencia");
const modalTituloEl = document.getElementById("modal-titulo");
const btnNovoEl = document.getElementById("btn-novo");
const btnFecharModalEl = document.getElementById("btn-fechar-modal");
const btnCancelarEl = document.getElementById("btn-cancelar");

const campos = {
  id: document.getElementById("ocorrencia-id"),
  tipo: document.getElementById("tipo"),
  nome_pet: document.getElementById("nome_pet"),
  especie: document.getElementById("especie"),
  porte: document.getElementById("porte"),
  cor: document.getElementById("cor"),
  bairro: document.getElementById("bairro"),
  contato: document.getElementById("contato"),
  foto_url: document.getElementById("foto_url"),
  descricao: document.getElementById("descricao"),
};

function escaparTexto(valor) {
  const div = document.createElement("div");
  div.textContent = valor ?? "";
  return div.innerHTML;
}

function abrirModal(item = null) {
  formEl.reset();
  if (item) {
    modalTituloEl.textContent = "Editar ocorrência";
    campos.id.value = item.id;
    campos.tipo.value = item.tipo;
    campos.nome_pet.value = item.nome_pet || "";
    campos.especie.value = item.especie || "Cachorro";
    campos.porte.value = item.porte || "";
    campos.cor.value = item.cor || "";
    campos.bairro.value = item.bairro || "";
    campos.contato.value = item.contato || "";
    campos.foto_url.value = item.foto_url || "";
    campos.descricao.value = item.descricao || "";
  } else {
    modalTituloEl.textContent = "Nova ocorrência";
    campos.id.value = "";
    campos.especie.value = "Cachorro";
  }
  modalEl.showModal();
}

function fecharModal() {
  modalEl.close();
}

async function carregarOcorrencias() {
  const params = new URLSearchParams({
    status: filtroStatusEl.value,
    tipo: filtroTipoEl.value,
    bairro: filtroBairroEl.value,
  });

  const resposta = await fetch(`/api/ocorrencias?${params.toString()}`);
  if (!resposta.ok) {
    listaEl.innerHTML = `<div class="vazio">Não foi possível carregar as ocorrências.</div>`;
    return;
  }

  const dados = await resposta.json();
  renderizarCards(dados);
}

function renderizarCards(itens) {
  if (!itens.length) {
    listaEl.innerHTML = `<div class="vazio">Nenhuma ocorrência encontrada com estes filtros.</div>`;
    return;
  }

  listaEl.innerHTML = itens
    .map((item) => {
      const badgeTipoClasse = item.tipo === "ENCONTRADO" ? "badge badge-encontrado" : "badge";
      const badgeStatus =
        item.status === "REENCONTRADO"
          ? `<span class="badge badge-reencontrado">REENCONTRADO</span>`
          : `<span class="badge">ATIVO</span>`;

      const imagemHtml = item.foto_url
        ? `<img class="card-img" src="${escaparTexto(item.foto_url)}" alt="Foto de ${escaparTexto(item.nome_pet)}" onerror="this.style.display='none'" />`
        : "";

      const detalhes = [item.especie, item.porte, item.cor].filter(Boolean).join(" • ");

      const botaoReencontrado =
        item.status !== "REENCONTRADO"
          ? `<button type="button" class="btn btn-sm btn-sucesso" data-acao="reencontrar" data-id="${item.id}">Marcar reencontrado</button>`
          : "";

      return `
        <article class="card">
          ${imagemHtml}
          <div class="card-corpo">
            <div class="badges">
              <span class="${badgeTipoClasse}">${escaparTexto(item.tipo)}</span>
              ${badgeStatus}
            </div>
            <h3 class="card-titulo">${escaparTexto(item.nome_pet)}</h3>
            <p class="card-info"><strong>Bairro:</strong> ${escaparTexto(item.bairro)}</p>
            ${detalhes ? `<p class="card-info">${escaparTexto(detalhes)}</p>` : ""}
            <p class="card-info"><strong>Contacto:</strong> ${escaparTexto(item.contato)}</p>
            ${item.descricao ? `<p class="card-info">${escaparTexto(item.descricao)}</p>` : ""}
            <div class="card-acoes">
              ${botaoReencontrado}
              <button type="button" class="btn btn-sm btn-secundario" data-acao="editar" data-id="${item.id}">Editar</button>
              <button type="button" class="btn btn-sm btn-perigo" data-acao="excluir" data-id="${item.id}">Excluir</button>
            </div>
          </div>
        </article>
      `;
    })
    .join("");

  listaEl.dataset.cache = JSON.stringify(itens);
}

formEl.addEventListener("submit", async (evento) => {
  evento.preventDefault();

  const id = campos.id.value;
  const corpo = {
    tipo: campos.tipo.value,
    nome_pet: campos.nome_pet.value,
    especie: campos.especie.value,
    porte: campos.porte.value,
    cor: campos.cor.value,
    bairro: campos.bairro.value,
    contato: campos.contato.value,
    foto_url: campos.foto_url.value,
    descricao: campos.descricao.value,
  };

  const url = id ? `/api/ocorrencias/${id}` : "/api/ocorrencias";
  const metodo = id ? "PUT" : "POST";

  const resposta = await fetch(url, {
    method: metodo,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(corpo),
  });

  if (resposta.ok) {
    fecharModal();
    carregarOcorrencias();
  }
});

listaEl.addEventListener("click", async (evento) => {
  const botao = evento.target.closest("button[data-acao]");
  if (!botao) return;

  const acao = botao.dataset.acao;
  const id = Number(botao.dataset.id);
  const itens = JSON.parse(listaEl.dataset.cache || "[]");
  const item = itens.find((entry) => entry.id === id);

  if (acao === "editar" && item) {
    abrirModal(item);
  } else if (acao === "reencontrar") {
    await fetch(`/api/ocorrencias/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "REENCONTRADO" }),
    });
    carregarOcorrencias();
  } else if (acao === "excluir") {
    const confirmou = window.confirm("Deseja realmente excluir esta ocorrência?");
    if (!confirmou) return;
    await fetch(`/api/ocorrencias/${id}`, { method: "DELETE" });
    carregarOcorrencias();
  }
});

btnNovoEl.addEventListener("click", () => abrirModal(null));
btnFecharModalEl.addEventListener("click", fecharModal);
btnCancelarEl.addEventListener("click", fecharModal);

filtroStatusEl.addEventListener("change", carregarOcorrencias);
filtroTipoEl.addEventListener("change", carregarOcorrencias);
filtroBairroEl.addEventListener("input", carregarOcorrencias);

carregarOcorrencias();