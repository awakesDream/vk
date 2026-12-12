
import time

import httpx
from sqlalchemy.orm import Session

from app.models import Service, Check


def check_service(db: Session, service: Service):
    start_time = time.perf_counter()

    status = "down"
    status_code = None
    error = None
    response_time = None

    try:
        response = httpx.get(
            service.url,
            timeout=10,
            follow_redirects=True
        )

        response_time = (time.perf_counter() - start_time) * 1000
        status_code = response.status_code

        if response.status_code < 400:
            status = "up"
        else:
            error = f"HTTP error: {response.status_code}"

    except httpx.RequestError as e:
        response_time = (time.perf_counter() - start_time) * 1000
        error = str(e)

    check = Check(
        service_id=service.id,
        status=status,
        status_code=status_code,
        response_time=response_time,
        error=error
    )

    db.add(check)
    db.commit()
    db.refresh(check)

    return check


def get_service_stats(db: Session, service: Service):
    checks = db.query(Check).filter(
        Check.service_id == service.id
    ).order_by(
        Check.checked_at.desc()
    ).all()

    total_checks = len(checks)
    successful_checks = sum(
        1 for check in checks if check.status == "up"
    )

    if total_checks > 0:
        availability = successful_checks / total_checks * 100
        last_check = checks[0]
    else:
        availability = 0
        last_check = None

    return {
        "service_id": service.id,
        "name": service.name,
        "status": last_check.status if last_check else "unknown",
        "response_time": last_check.response_time if last_check else None,
        "last_checked": last_check.checked_at if last_check else None,
        "availability": round(availability, 2),
        "total_checks": total_checks
    }
