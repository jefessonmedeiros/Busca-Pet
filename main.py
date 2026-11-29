from pathlib import Path
from typing import List, Optional

from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from sqlalchemy.orm import Session

from database import Base, Ocorrencia, engine, get_db

Base.metadata.create_all(bind=engine)

app = FastAPI(title="Busca Pet API")

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"

app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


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
def criar_ocorrencia(dados: OcorrenciaCreate, db: Session = Depends(get_db)):
    tipo_limpo = dados.tipo.strip().upper()
    if tipo_limpo not in {"PERDIDO", "ENCONTRADO"}:
        raise HTTPException(status_code=400, detail="Tipo deve ser PERDIDO ou ENCONTRADO.")

    nova = Ocorrencia(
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
    ocorrencia_id: int, dados: OcorrenciaUpdate, db: Session = Depends(get_db)
):
    item = db.query(Ocorrencia).filter(Ocorrencia.id == ocorrencia_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Ocorrência não encontrada.")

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
def excluir_ocorrencia(ocorrencia_id: int, db: Session = Depends(get_db)):
    item = db.query(Ocorrencia).filter(Ocorrencia.id == ocorrencia_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Ocorrência não encontrada.")

    db.delete(item)
    db.commit()
    return {"mensagem": "Ocorrência removida com sucesso."}