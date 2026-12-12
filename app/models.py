
from datetime import datetime

from sqlalchemy import Column, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship

from app.database import Base


class Service(Base):
    __tablename__ = "services"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    url = Column(String(2048), nullable=False)
    description = Column(Text, nullable=True)
    check_interval = Column(Integer, default=60, nullable=False)
    created_at = Column(DateTime, default=datetime.now)

    checks = relationship(
        "Check",
        back_populates="service",
        cascade="all, delete-orphan"
    )


class Check(Base):
    __tablename__ = "checks"

    id = Column(Integer, primary_key=True, index=True)
    service_id = Column(Integer, ForeignKey("services.id"), nullable=False)
    status = Column(String(10), nullable=False)
    status_code = Column(Integer, nullable=True)
    response_time = Column(Float, nullable=True)
    error = Column(Text, nullable=True)
    checked_at = Column(DateTime, default=datetime.now)

    service = relationship("Service", back_populates="checks")
