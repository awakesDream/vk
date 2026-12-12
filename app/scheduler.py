
from apscheduler.schedulers.background import BackgroundScheduler

from app.database import SessionLocal
from app.models import Service
from app.monitor import check_service


scheduler = BackgroundScheduler()


def check_service_by_id(service_id: int):
    db = SessionLocal()

    try:
        service = db.query(Service).filter(
            Service.id == service_id
        ).first()

        if service is not None:
            check = check_service(db, service)

            print(
                f"Проверка {service.name}: "
                f"{check.status}, "
                f"{check.response_time:.2f} мс"
            )

    finally:
        db.close()


def add_service_job(service: Service):
    scheduler.add_job(
        check_service_by_id,
        trigger="interval",
        seconds=service.check_interval,
        args=[service.id],
        id=f"service_{service.id}",
        replace_existing=True,
        max_instances=1
    )


def remove_service_job(service_id: int):
    job_id = f"service_{service_id}"

    if scheduler.get_job(job_id):
        scheduler.remove_job(job_id)


def start_scheduler():
    if not scheduler.running:
        scheduler.start()

    db = SessionLocal()

    try:
        services = db.query(Service).all()

        for service in services:
            add_service_job(service)

    finally:
        db.close()


def stop_scheduler():
    if scheduler.running:
        scheduler.shutdown()
