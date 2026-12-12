
from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field, HttpUrl


class ServiceCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    url: HttpUrl
    description: Optional[str] = None
    check_interval: int = Field(default=60, gt=0)


class ServiceResponse(BaseModel):
    id: int
    name: str
    url: str
    description: Optional[str]
    check_interval: int
    created_at: datetime

    class Config:
        from_attributes = True


class CheckResponse(BaseModel):
    id: int
    service_id: int
    status: str
    status_code: Optional[int]
    response_time: Optional[float]
    error: Optional[str]
    checked_at: datetime

    class Config:
        from_attributes = True


class ServiceStatsResponse(BaseModel):
    service_id: int
    name: str
    status: str
    response_time: Optional[float]
    last_checked: Optional[datetime]
    availability: float
    total_checks: int
