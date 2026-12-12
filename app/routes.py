from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Service, Check
from app.schemas import ServiceCreate, ServiceResponse, CheckResponse, ServiceStatsResponse
from app.monitor import check_service, get_service_stats
from app.scheduler import add_service_job, remove_service_job


router = APIRouter(prefix="/api/services", tags=["Services"])


@router.post("/", response_model=ServiceResponse)
def create_service(
    service_data: ServiceCreate,
    db: Session = Depends(get_db)
):
    service = Service(
        name=service_data.name,
        url=str(service_data.url),
        description=service_data.description,
        check_interval=service_data.check_interval
    )

    db.add(service)
    db.commit()
    db.refresh(service)
    add_service_job(service)
    return service


@router.get("/", response_model=list[ServiceResponse])
def get_services(db: Session = Depends(get_db)):
    services = db.query(Service).all()
    return services


@router.put("/{service_id}", response_model=ServiceResponse)
def update_service(
    service_id: int,
    service_data: ServiceCreate,
    db: Session = Depends(get_db)
):
    service = db.query(Service).filter(
        Service.id == service_id
    ).first()

    if service is None:
        raise HTTPException(
            status_code=404,
            detail="Сервис не найден"
        )

    service.name = service_data.name
    service.url = str(service_data.url)
    service.description = service_data.description
    service.check_interval = service_data.check_interval

    db.commit()
    db.refresh(service)
    add_service_job(service)

    return service


@router.delete("/{service_id}")
def delete_service(
    service_id: int,
    db: Session = Depends(get_db)
):
    service = db.query(Service).filter(
        Service.id == service_id
    ).first()

    if service is None:
        raise HTTPException(
            status_code=404,
            detail="Сервис не найден"
        )

    remove_service_job(service_id)

    db.delete(service)
    db.commit()

    return {"message": "Сервис успешно удалён"}


@router.post("/{service_id}/check", response_model=CheckResponse)
def run_service_check(
    service_id: int,
    db: Session = Depends(get_db)
):
    service = db.query(Service).filter(
        Service.id == service_id
    ).first()

    if service is None:
        raise HTTPException(
            status_code=404,
            detail="Сервис не найден"
        )

    check = check_service(db, service)

    return check


@router.get("/{service_id}/checks", response_model=list[CheckResponse])
def get_service_checks(
    service_id: int,
    db: Session = Depends(get_db)
):
    service = db.query(Service).filter(
        Service.id == service_id
    ).first()

    if service is None:
        raise HTTPException(
            status_code=404,
            detail="Сервис не найден"
        )

    checks = db.query(Check).filter(
        Check.service_id == service_id
    ).order_by(
        Check.checked_at.desc()
    ).all()

    return checks


@router.get("/{service_id}/status", response_model=ServiceStatsResponse)
def get_service_status(
    service_id: int,
    db: Session = Depends(get_db)
):
    service = db.query(Service).filter(
        Service.id == service_id
    ).first()

    if service is None:
        raise HTTPException(
            status_code=404,
            detail="Сервис не найден"
        )

    return get_service_stats(db, service)
