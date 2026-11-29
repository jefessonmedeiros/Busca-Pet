const API_BASE = "/api/ocorrencias";

const filtroStatus = document.getElementById("filtro-status");
const filtroTipo = document.getElementById("filtro-tipo");
const filtroBairro = document.getElementById("filtro-bairro");
const btnLimparFiltros = document.getElementById("btn-limpar-filtros");

const listaOcorrencias = document.getElementById("lista-ocorrencias");
const estadoVazio = document.getElementById("estado-vazio");
const avisoGlobal = document.getElementById("aviso-global");

const modal = document.getElementById("modal-ocorrencia");
const tituloModal = document.getElementById("titulo-modal");
const btnNovaOcorrencia = document.getElementById("btn-nova-ocorrencia");
const btnFecharModal = document.getElementById("btn-fechar-modal");
const btnCancelarModal = document.getElementById("btn-cancelar-modal");
const btnSalvar = document.getElementById("btn-salvar-ocorrencia");

const form = document.getElementById("form-ocorrencia");
const erroFormulario = document.getElementById("erro-formulario");
const campoId = document.getElementById("ocorrencia-id");
const campoTipo = document.getElementById("campo-tipo");
const blocoStatus = document.getElementById("bloco-status");
const campoStatus = document.getElementById("campo-status");
const campoNomePet = document.getElementById("campo-nome-pet");
const campoEspecie = document.getElementById("campo-especie");
const campoPorte = document.getElementById("campo-porte");
const campoCor = document.getElementById("campo-cor");
const campoBairro = document.getElementById("campo-bairro");
const campoContato = document.getElementById("campo-contato");
const campoFotoUrl = document.getElementById("campo-foto-url");
const campoDescricao = document.getElementById("campo-descricao");
const blocoPreview = document.getElementById("pre-visualizacao-foto");
const imgPreview = document.getElementById("img-preview");

let ocorrenciasAtuais = [];
let debounceBairro = null;

function mostrarAviso(mensagem, tipo = "sucesso") {
  avisoGlobal.textContent = mensagem;
  avisoGlobal.className = `aviso aviso-${tipo}`;
  avisoGlobal.classList.remove("oculto");
  clearTimeout(mostrarAviso._timer);
  mostrarAviso._timer = setTimeout(() => {
    avisoGlobal.classList.add("oculto");
  }, 4000);
}

function mostrarErroForm(mensagem) {
  erroFormulario.textContent = mensagem;
  erroFormulario.classList.remove("oculto");
}

function limparErroForm() {
  erroFormulario.textContent = "";
  erroFormulario.classList.add("oculto");
}

function atualizarPreviewFoto() {
  const url = campoFotoUrl.value.trim();
  if (!url) {
    blocoPreview.classList.add("oculto");
    imgPreview.removeAttribute("src");
    return;
  }
  imgPreview.src = url;
  blocoPreview.classList.remove("oculto");
}

imgPreview.addEventListener("error", () => {
  blocoPreview.classList.add("oculto");
});

function abrirModalParaCriar() {
  form.reset();
  campoId.value = "";
  campoTipo.value = "PERDIDO";
  campoEspecie.value = "Cachorro";
  campoStatus.value = "ATIVO";
  blocoStatus.classList.add("oculto");
  tituloModal.textContent = "Nova ocorrência";
  btnSalvar.textContent = "Guardar ocorrência";
  limparErroForm();
  atualizarPreviewFoto();
  modal.classList.remove("oculto");
  campoNomePet.focus();
}

function abrirModalParaEditar(item) {
  form.reset();
  campoId.value = String(item.id);
  campoTipo.value = item.tipo || "PERDIDO";
  campoStatus.value = item.status || "ATIVO";
  blocoStatus.classList.remove("oculto");
  campoNomePet.value = item.nome_pet || "";
  campoEspecie.value = item.especie || "Cachorro";
  campoPorte.value = item.porte || "";
  campoCor.value = item.cor || "";
  campoBairro.value = item.bairro || "";
  campoContato.value = item.contato || "";
  campoFotoUrl.value = item.foto_url || "";
  campoDescricao.value = item.descricao || "";

  tituloModal.textContent = `Editar ocorrência — ${item.nome_pet || "Sem nome"}`;
  btnSalvar.textContent = "Guardar alterações";
  limparErroForm();
  atualizarPreviewFoto();
  modal.classList.remove("oculto");
  campoNomePet.focus();
}

function fecharModal() {
  modal.classList.add("oculto");
  limparErroForm();
}

function criarCartao(item) {
  const cartao = document.createElement("article");
  cartao.className = "cartao";

  const wrapImg = document.createElement("div");
  wrapImg.className = "cartao-imagem-wrap";

  if (item.foto_url) {
    const img = document.createElement("img");
    img.className = "cartao-imagem";
    img.src = item.foto_url;
    img.alt = item.nome_pet || "Foto do animal";
    img.loading = "lazy";
    img.addEventListener("error", () => {
      wrapImg.innerHTML = `<div class="cartao-sem-foto">Sem foto disponível</div>`;
    });
    wrapImg.appendChild(img);
  } else {
    wrapImg.innerHTML = `<div class="cartao-sem-foto">Sem foto disponível</div>`;
  }

  const corpo = document.createElement("div");
  corpo.className = "cartao-corpo";

  const etiquetas = document.createElement("div");
  etiquetas.className = "etiquetas";

  const tagTipo = document.createElement("span");
  const ehPerdido = item.tipo === "PERDIDO";
  tagTipo.className = `etiqueta ${ehPerdido ? "etiqueta-perdido" : "etiqueta-encontrado"}`;
  tagTipo.textContent = ehPerdido ? "PERDIDO" : "ENCONTRADO";

  const tagStatus = document.createElement("span");
  const ehReencontrado = item.status === "REENCONTRADO";
  tagStatus.className = `etiqueta ${ehReencontrado ? "etiqueta-reencontrado" : "etiqueta-ativo"}`;
  tagStatus.textContent = ehReencontrado ? "REENCONTRADO" : "ATIVO";

  etiquetas.append(tagTipo, tagStatus);

  const titulo = document.createElement("h2");
  titulo.className = "cartao-titulo";
  titulo.textContent = item.nome_pet || "Sem nome";

  const bairroLinha = document.createElement("p");
  bairroLinha.className = "cartao-meta";
  bairroLinha.innerHTML = `<strong>Bairro:</strong> `;
  bairroLinha.append(document.createTextNode(item.bairro || "Não informado"));

  const detalhes = [item.especie, item.porte, item.cor].filter(Boolean).join(" • ");
  const detalhesLinha = document.createElement("p");
  detalhesLinha.className = "cartao-meta";
  detalhesLinha.textContent = detalhes || "Detalhes não informados";

  const contatoLinha = document.createElement("p");
  contatoLinha.className = "cartao-meta";
  contatoLinha.innerHTML = `<strong>Contacto:</strong> `;
  contatoLinha.append(document.createTextNode(item.contato || "Não informado"));

  corpo.append(etiquetas, titulo, bairroLinha, detalhesLinha, contatoLinha);

  if (item.descricao) {
    const descLinha = document.createElement("p");
    descLinha.className = "cartao-descricao";
    descLinha.textContent = item.descricao;
    corpo.appendChild(descLinha);
  }

  const acoes = document.createElement("div");
  acoes.className = "cartao-acoes";

  if (!ehReencontrado) {
    const btnReencontrado = document.createElement("button");
    btnReencontrado.type = "button";
    btnReencontrado.className = "btn btn-sucesso btn-sm";
    btnReencontrado.textContent = "Marcar reencontrado";
    btnReencontrado.addEventListener("click", () => marcarReencontrado(item.id));
    acoes.appendChild(btnReencontrado);
  }

  const btnEditar = document.createElement("button");
  btnEditar.type = "button";
  btnEditar.className = "btn btn-secundario btn-sm";
  btnEditar.textContent = "Editar";
  btnEditar.addEventListener("click", () => abrirModalParaEditar(item));

  const btnExcluir = document.createElement("button");
  btnExcluir.type = "button";
  btnExcluir.className = "btn btn-perigo btn-sm";
  btnExcluir.textContent = "Excluir";
  btnExcluir.addEventListener("click", () => excluirOcorrencia(item.id, item.nome_pet));

  acoes.append(btnEditar, btnExcluir);
  corpo.appendChild(acoes);

  cartao.append(wrapImg, corpo);
  return cartao;
}

function renderizarLista(itens) {
  ocorrenciasAtuais = itens;
  listaOcorrencias.innerHTML = "";

  if (!itens || itens.length === 0) {
    estadoVazio.classList.remove("oculto");
    return;
  }

  estadoVazio.classList.add("oculto");
  const fragmento = document.createDocumentFragment();
  itens.forEach((item) => fragmento.appendChild(criarCartao(item)));
  listaOcorrencias.appendChild(fragmento);
}

async function carregarOcorrencias() {
  const params = new URLSearchParams({
    status: filtroStatus.value,
    tipo: filtroTipo.value,
    bairro: filtroBairro.value.trim(),
  });

  try {
    const resposta = await fetch(`${API_BASE}?${params.toString()}`);
    if (!resposta.ok) {
      throw new Error("Não foi possível carregar as ocorrências.");
    }
    const dados = await resposta.json();
    renderizarLista(dados);
  } catch (erro) {
    mostrarAviso(erro.message || "Erro ao comunicar com o servidor.", "erro");
  }
}

async function marcarReencontrado(id) {
  try {
    const resposta = await fetch(`${API_BASE}/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "REENCONTRADO" }),
    });
    if (!resposta.ok) {
      throw new Error("Não foi possível atualizar o estado.");
    }
    mostrarAviso("Ocorrência marcada como reencontrada.");
    await carregarOcorrencias();
  } catch (erro) {
    mostrarAviso(erro.message || "Erro ao atualizar ocorrência.", "erro");
  }
}

async function excluirOcorrencia(id, nome) {
  const alvo = nome ? `"${nome}"` : "esta ocorrência";
  if (!confirm(`Tem a certeza de que pretende excluir ${alvo}?`)) {
    return;
  }

  try {
    const resposta = await fetch(`${API_BASE}/${id}`, { method: "DELETE" });
    if (!resposta.ok) {
      throw new Error("Não foi possível excluir a ocorrência.");
    }
    mostrarAviso("Ocorrência removida com sucesso.");
    await carregarOcorrencias();
  } catch (erro) {
    mostrarAviso(erro.message || "Erro ao excluir ocorrência.", "erro");
  }
}

form.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  limparErroForm();

  const bairro = campoBairro.value.trim();
  const contato = campoContato.value.trim();

  if (!bairro) {
    mostrarErroForm("Informe o bairro da ocorrência.");
    campoBairro.focus();
    return;
  }

  if (!contato) {
    mostrarErroForm("Informe um contacto para retorno.");
    campoContato.focus();
    return;
  }

  const idEdicao = campoId.value.trim();
  const payload = {
    tipo: campoTipo.value,
    nome_pet: campoNomePet.value.trim() || "Sem nome",
    especie: campoEspecie.value,
    porte: campoPorte.value.trim(),
    cor: campoCor.value.trim(),
    bairro,
    contato,
    foto_url: campoFotoUrl.value.trim(),
    descricao: campoDescricao.value.trim(),
  };

  if (idEdicao) {
    payload.status = campoStatus.value;
  }

  btnSalvar.disabled = true;
  const textoOriginal = btnSalvar.textContent;
  btnSalvar.textContent = "A guardar...";

  try {
    const url = idEdicao ? `${API_BASE}/${idEdicao}` : API_BASE;
    const metodo = idEdicao ? "PUT" : "POST";

    const resposta = await fetch(url, {
      method: metodo,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!resposta.ok) {
      const detalhe = await resposta.json().catch(() => null);
      throw new Error(detalhe?.detail || "Falha ao guardar a ocorrência.");
    }

    fecharModal();
    mostrarAviso(
      idEdicao ? "Ocorrência atualizada com sucesso." : "Nova ocorrência registada."
    );
    await carregarOcorrencias();
  } catch (erro) {
    mostrarErroForm(erro.message || "Erro inesperado ao guardar.");
  } finally {
    btnSalvar.disabled = false;
    btnSalvar.textContent = textoOriginal;
  }
});

btnNovaOcorrencia.addEventListener("click", abrirModalParaCriar);
btnFecharModal.addEventListener("click", fecharModal);
btnCancelarModal.addEventListener("click", fecharModal);

modal.addEventListener("click", (evento) => {
  if (evento.target === modal) {
    fecharModal();
  }
});

document.addEventListener("keydown", (evento) => {
  if (evento.key === "Escape" && !modal.classList.contains("oculto")) {
    fecharModal();
  }
});

campoFotoUrl.addEventListener("input", atualizarPreviewFoto);
filtroStatus.addEventListener("change", carregarOcorrencias);
filtroTipo.addEventListener("change", carregarOcorrencias);

filtroBairro.addEventListener("input", () => {
  clearTimeout(debounceBairro);
  debounceBairro = setTimeout(carregarOcorrencias, 250);
});

btnLimparFiltros.addEventListener("click", () => {
  filtroStatus.value = "ATIVO";
  filtroTipo.value = "TODOS";
  filtroBairro.value = "";
  carregarOcorrencias();
});

carregarOcorrencias();