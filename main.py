import base64
import hashlib
import hmac
import json
import os
import time
from pathlib import Path
from typing import List, Optional

from fastapi import Depends, FastAPI, Header, HTTPException, Query
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from sqlalchemy.orm import Session

from database import Base, Ocorrencia, Usuario, engine, get_db

Base.metadata.create_all(bind=engine)

SECRET_KEY = os.getenv("SECRET_KEY", "alterar-esta-chave-no-render")

app = FastAPI(title="Busca Pet API")

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"

app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


def hash_senha(senha: str) -> str:
    salt = os.urandom(16).hex()
    dk = hashlib.pbkdf2_hmac("sha256", senha.encode("utf-8"), salt.encode("utf-8"), 100_000)
    return f"{salt}${dk.hex()}"


def verificar_senha(senha: str, senha_armazenada: str) -> bool:
    try:
        salt, dk_hex = senha_armazenada.split("$", 1)
    except ValueError:
        return False
    dk = hashlib.pbkdf2_hmac("sha256", senha.encode("utf-8"), salt.encode("utf-8"), 100_000)
    return hmac.compare_digest(dk.hex(), dk_hex)


def criar_token(usuario_id: int) -> str:
    payload = {"sub": usuario_id, "exp": int(time.time()) + 60 * 60 * 24 * 7}
    corpo = base64.urlsafe_b64encode(json.dumps(payload).encode("utf-8")).decode("utf-8")
    assinatura = hmac.new(
        SECRET_KEY.encode("utf-8"), corpo.encode("utf-8"), hashlib.sha256
    ).hexdigest()
    return f"{corpo}.{assinatura}"


def ler_usuario_id_token(authorization: Optional[str]) -> Optional[int]:
    if not authorization or not authorization.startswith("Bearer "):
        return None
    token = authorization.removeprefix("Bearer ").strip()
    if "." not in token:
        return None
    corpo, assinatura = token.rsplit(".", 1)
    esperada = hmac.new(
        SECRET_KEY.encode("utf-8"), corpo.encode("utf-8"), hashlib.sha256
    ).hexdigest()
    if not hmac.compare_digest(assinatura, esperada):
        return None
    try:
        payload = json.loads(base64.urlsafe_b64decode(corpo.encode("utf-8")).decode("utf-8"))
        if payload.get("exp", 0) < int(time.time()):
            return None
        return int(payload["sub"])
    except Exception:
        return None


def exigir_dono_ou_sem_dono(
    item: Ocorrencia, authorization: Optional[str]
) -> None:
    if item.usuario_id is None:
        return
    usuario_id = ler_usuario_id_token(authorization)
    if not usuario_id:
        raise HTTPException(
            status_code=401,
            detail="Faça login para alterar esta ocorrência.",
        )
    if item.usuario_id != usuario_id:
        raise HTTPException(
            status_code=403,
            detail="Apenas o usuário que cadastrou esta ocorrência pode alterá-la ou excluí-la.",
        )


class UsuarioRegistro(BaseModel):
    nome: str
    email: str
    senha: str


class UsuarioLogin(BaseModel):
    email: str
    senha: str


class UsuarioResponse(BaseModel):
    id: int
    nome: str
    email: str

    class Config:
        from_attributes = True


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    usuario: UsuarioResponse


class OcorrenciaCreate(BaseModel):
    tipo: str
    nome_pet: str = "Sem nome"
    especie: str = "Cachorro"
    porte: str = ""
    cor: str = ""
    bairro: str
    contato: str
    descricao: str = ""
    foto_url: str = ""


class OcorrenciaUpdate(BaseModel):
    tipo: Optional[str] = None
    nome_pet: Optional[str] = None
    especie: Optional[str] = None
    porte: Optional[str] = None
    cor: Optional[str] = None
    bairro: Optional[str] = None
    contato: Optional[str] = None
    descricao: Optional[str] = None
    foto_url: Optional[str] = None
    status: Optional[str] = None


class OcorrenciaResponse(BaseModel):
    id: int
    usuario_id: Optional[int] = None
    tipo: str
    nome_pet: str
    especie: str
    porte: str
    cor: str
    bairro: str
    contato: str
    descricao: str
    foto_url: str
    status: str

    class Config:
        from_attributes = True


@app.get("/")
def servir_site():
    return FileResponse(STATIC_DIR / "index.html")


@app.post("/api/auth/registrar", response_model=AuthResponse, status_code=201)
def registrar_usuario(dados: UsuarioRegistro, db: Session = Depends(get_db)):
    nome_limpo = dados.nome.strip()
    email_limpo = dados.email.strip().lower()
    if len(nome_limpo) < 2:
        raise HTTPException(status_code=400, detail="Informe seu nome.")
    if "@" not in email_limpo or "." not in email_limpo.split("@")[-1]:
        raise HTTPException(status_code=400, detail="Informe um e-mail válido.")
    if len(dados.senha) < 6:
        raise HTTPException(status_code=400, detail="A senha deve ter pelo menos 6 caracteres.")

    existente = db.query(Usuario).filter(Usuario.email == email_limpo).first()
    if existente:
        raise HTTPException(status_code=400, detail="Este e-mail já está cadastrado.")

    novo_usuario = Usuario(
        nome=nome_limpo,
        email=email_limpo,
        senha_hash=hash_senha(dados.senha),
    )
    db.add(novo_usuario)
    db.commit()
    db.refresh(novo_usuario)

    return AuthResponse(
        access_token=criar_token(novo_usuario.id),
        usuario=novo_usuario,
    )


@app.post("/api/auth/login", response_model=AuthResponse)
def login_usuario(dados: UsuarioLogin, db: Session = Depends(get_db)):
    email_limpo = dados.email.strip().lower()
    usuario = db.query(Usuario).filter(Usuario.email == email_limpo).first()
    if not usuario or not verificar_senha(dados.senha, usuario.senha_hash):
        raise HTTPException(status_code=401, detail="E-mail ou senha inválidos.")

    return AuthResponse(
        access_token=criar_token(usuario.id),
        usuario=usuario,
    )


@app.get("/api/auth/me", response_model=UsuarioResponse)
def usuario_atual(
    authorization: Optional[str] = Header(default=None),
    db: Session = Depends(get_db),
):
    usuario_id = ler_usuario_id_token(authorization)
    if not usuario_id:
        raise HTTPException(status_code=401, detail="Não autenticado.")
    usuario = db.query(Usuario).filter(Usuario.id == usuario_id).first()
    if not usuario:
        raise HTTPException(status_code=401, detail="Usuário não encontrado.")
    return usuario


@app.get("/api/ocorrencias", response_model=List[OcorrenciaResponse])
def listar_ocorrencias(
    status: str = Query("ATIVO"),
    tipo: str = Query("TODOS"),
    bairro: str = Query(""),
    db: Session = Depends(get_db),
):
    query = db.query(Ocorrencia)

    if status and status.upper() != "TODOS":
        query = query.filter(Ocorrencia.status == status.upper())

    if tipo and tipo.upper() != "TODOS":
        query = query.filter(Ocorrencia.tipo == tipo.upper())

    if bairro.strip():
        query = query.filter(Ocorrencia.bairro.ilike(f"%{bairro.strip()}%"))

    return query.order_by(Ocorrencia.id.desc()).all()


@app.post("/api/ocorrencias", response_model=OcorrenciaResponse, status_code=201)
def criar_ocorrencia(
    dados: OcorrenciaCreate,
    authorization: Optional[str] = Header(default=None),
    db: Session = Depends(get_db),
):
    tipo_limpo = dados.tipo.strip().upper()
    if tipo_limpo not in {"PERDIDO", "ENCONTRADO"}:
        raise HTTPException(status_code=400, detail="Tipo deve ser PERDIDO ou ENCONTRADO.")

    usuario_id = ler_usuario_id_token(authorization)

    nova = Ocorrencia(
        usuario_id=usuario_id,
        tipo=tipo_limpo,
        nome_pet=dados.nome_pet.strip() or "Sem nome",
        especie=dados.especie.strip() or "Cachorro",
        porte=dados.porte.strip(),
        cor=dados.cor.strip(),
        bairro=dados.bairro.strip(),
        contato=dados.contato.strip(),
        descricao=dados.descricao.strip(),
        foto_url=dados.foto_url.strip(),
        status="ATIVO",
    )
    db.add(nova)
    db.commit()
    db.refresh(nova)
    return nova


@app.put("/api/ocorrencias/{ocorrencia_id}", response_model=OcorrenciaResponse)
def atualizar_ocorrencia(
    ocorrencia_id: int,
    dados: OcorrenciaUpdate,
    authorization: Optional[str] = Header(default=None),
    db: Session = Depends(get_db),
):
    item = db.query(Ocorrencia).filter(Ocorrencia.id == ocorrencia_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Ocorrência não encontrada.")

    exigir_dono_ou_sem_dono(item, authorization)

    payload = dados.model_dump(exclude_unset=True)
    if "tipo" in payload and payload["tipo"] is not None:
        tipo_limpo = payload["tipo"].strip().upper()
        if tipo_limpo not in {"PERDIDO", "ENCONTRADO"}:
            raise HTTPException(status_code=400, detail="Tipo inválido.")
        payload["tipo"] = tipo_limpo

    if "status" in payload and payload["status"] is not None:
        status_limpo = payload["status"].strip().upper()
        if status_limpo not in {"ATIVO", "REENCONTRADO"}:
            raise HTTPException(status_code=400, detail="Status inválido.")
        payload["status"] = status_limpo

    for campo, valor in payload.items():
        if isinstance(valor, str):
            setattr(item, campo, valor.strip())
        else:
            setattr(item, campo, valor)

    db.commit()
    db.refresh(item)
    return item


@app.delete("/api/ocorrencias/{ocorrencia_id}")
def excluir_ocorrencia(
    ocorrencia_id: int,
    authorization: Optional[str] = Header(default=None),
    db: Session = Depends(get_db),
):
    item = db.query(Ocorrencia).filter(Ocorrencia.id == ocorrencia_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Ocorrência não encontrada.")

    exigir_dono_ou_sem_dono(item, authorization)

    db.delete(item)
    db.commit()
    return {"mensagem": "Ocorrência removida com sucesso."}