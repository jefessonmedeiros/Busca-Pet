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