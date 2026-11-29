# Busca-Pet

Plataforma web comunitária para registro, consulta e acompanhamento de ocorrências de animais perdidos e encontrados, com controle de acesso por conta e persistência em banco de dados.

## Visão geral

O **Busca-Pet** permite que moradores e responsáveis registrem ocorrências com informações essenciais do animal (situação, nome, espécie, porte, cor, bairro, contato, foto e descrição), filtrem os registros exibidos na tela e atualizem o estado das próprias publicações (como marcar como reencontrado, editar ou excluir).

Antes da tela de cadastro e login, a aplicação apresenta uma landing page informativa com o fluxo de uso, boas práticas de publicação, cenários do dia a dia e perguntas frequentes, mantendo a área de autenticação em uma visualização separada e o painel principal acessível após o login.

## Principais funcionalidades

- **Landing page inicial:** apresenta a proposta da plataforma, passo a passo, recursos, boas práticas para divulgar ocorrências, exemplos de uso e perguntas frequentes antes do acesso à conta.
- **Cadastro e autenticação:** criação de conta e login com tokens assinados via HMAC utilizando `SECRET_KEY` configurada por variável de ambiente.
- **Gestão de ocorrências:** criação, consulta, edição, exclusão e marcação de ocorrências como `REENCONTRADO`.
- **Filtros dinâmicos:** filtragem por estado (`Ativos`, `Reencontrados` ou `Todos`), tipo (`Perdido`, `Encontrado` ou `Todos`) e busca por bairro.
- **Controle de permissão por autor:** cada conta gerencia apenas as ocorrências associadas ao próprio usuário.

## Ferramentas e tecnologias utilizadas

- **Backend:** Python e FastAPI para exposição das rotas da API e entrega dos arquivos estáticos.
- **ORM e banco de dados:** SQLAlchemy com PostgreSQL hospedado no Render (`DATABASE_URL`).
- **Segurança e sessão:** tokens assinados com HMAC e `SECRET_KEY` gerenciada via variáveis de ambiente no Render.
- **Frontend:** HTML5, CSS3 e JavaScript puro (`static/index.html`, `static/style.css` e `static/app.js`).
- **Ambiente de desenvolvimento e deploy:** VS Code, Git e GitHub para versionamento e Render para hospedagem do serviço web e do banco de dados.

## Como publicar atualizações

1. Salve as alterações nos arquivos do projeto no editor.
2. Adicione os arquivos modificados ao índice do Git:
   ```bash
   git add .