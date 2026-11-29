import os
from sqlalchemy import Column, ForeignKey, Integer, String, create_engine
from sqlalchemy.orm import declarative_base, relationship, sessionmaker

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./busca_pet.db")

if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql://", 1)

connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}

engine = create_engine(DATABASE_URL, connect_args=connect_args)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


class Usuario(Base):
    __tablename__ = "usuarios"

    id = Column(Integer, primary_key=True, index=True)
    nome = Column(String(120), nullable=False)
    email = Column(String(180), unique=True, index=True, nullable=False)
    senha_hash = Column(String(256), nullable=False)

    ocorrencias = relationship("Ocorrencia", back_populates="usuario")


class Ocorrencia(Base):
    __tablename__ = "ocorrencias"

    id = Column(Integer, primary_key=True, index=True)
    usuario_id = Column(Integer, ForeignKey("usuarios.id"), nullable=True, index=True)
    tipo = Column(String(20), nullable=False)
    nome_pet = Column(String(100), nullable=False, default="Sem nome")
    especie = Column(String(50), nullable=False, default="Cachorro")
    porte = Column(String(50), nullable=True, default="")
    cor = Column(String(80), nullable=True, default="")
    bairro = Column(String(100), nullable=False)
    contato = Column(String(100), nullable=False)
    descricao = Column(String(500), nullable=True, default="")
    foto_url = Column(String(500), nullable=True, default="")
    status = Column(String(20), nullable=False, default="ATIVO")

    usuario = relationship("Usuario", back_populates="ocorrencias")


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()