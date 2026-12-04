
from datetime import date
from typing import Annotated, Optional
from pydantic import BaseModel, AfterValidator, field_validator, model_validator

# Orden fijo del ciclo de vida del cultivo (RF-13).
ESTADOS_CULTIVO_VALIDOS = ["Siembra", "Crecimiento", "Listo", "Cosechado"]


# ================= VALIDACIONES REUTILIZABLES =================

def validar_cantidad(v: Optional[int]) -> Optional[int]:
    if v is not None and v <= 0:
        raise ValueError("La cantidad debe ser mayor a 0")
    return v


def validar_estado(v: Optional[str]) -> Optional[str]:
    if v is not None and v not in ("Activo", "Inactivo"):
        raise ValueError("El estado debe ser 'Activo' o 'Inactivo'")
    return v


def validar_precio(v: Optional[float]) -> Optional[float]:
    if v is not None and v < 0:
        raise ValueError("El precio por kg no puede ser negativo")
    return v


def validar_anticipo(v: Optional[int]) -> Optional[int]:
    if v is not None and not (1 <= v <= 99):
        raise ValueError("El anticipo debe ser un porcentaje entre 1 y 99")
    return v


def validar_horas(v: Optional[int]) -> Optional[int]:
    if v is not None and v <= 0:
        raise ValueError("Las horas límite deben ser mayores a 0")
    return v


# Tipos reutilizables para evitar validadores duplicados.
CantidadLote = Annotated[int, AfterValidator(validar_cantidad)]
CantidadLoteOpcional = Annotated[Optional[int], AfterValidator(validar_cantidad)]

EstadoLote = Annotated[str, AfterValidator(validar_estado)]
EstadoLoteOpcional = Annotated[Optional[str], AfterValidator(validar_estado)]

PrecioKg = Annotated[Optional[float], AfterValidator(validar_precio)]
AnticipoPct = Annotated[Optional[int], AfterValidator(validar_anticipo)]
HorasLimitePago = Annotated[Optional[int], AfterValidator(validar_horas)]


# ================= LOTES =================

class LoteCrear(BaseModel):
    producto: str
    cantidad: CantidadLote
    categoria: str
    productor_id: int
    estado: EstadoLote = "Activo"
    fecha_siembra: Optional[date] = None
    fecha_cosecha: Optional[date] = None
    precio_kg: PrecioKg = None
    imagen_url: Optional[str] = None  # RF-07
    anticipo_pct: AnticipoPct = None  # RF-27
    horas_limite_pago: HorasLimitePago = None

    @field_validator("productor_id")
    @classmethod
    def ids_positivos(cls, v: int) -> int:
        if v <= 0:
            raise ValueError("Los ids deben ser números positivos")
        return v

    @model_validator(mode="after")
    def horas_limite_requiere_anticipo(self):
        if self.horas_limite_pago is not None and self.anticipo_pct is None:
            raise ValueError(
                "Para poner un plazo límite de pago, primero hay que configurar el % de anticipo de este lote"
            )
        return self


class LoteEditar(BaseModel):
    producto: Optional[str] = None
    cantidad: CantidadLoteOpcional = None
    categoria: Optional[str] = None
    estado: EstadoLoteOpcional = None
    precio_kg: PrecioKg = None
    imagen_url: Optional[str] = None  # RF-07
    fecha_siembra: Optional[date] = None
    fecha_cosecha: Optional[date] = None
    anticipo_pct: AnticipoPct = None
    horas_limite_pago: HorasLimitePago = None


# ================= RF-13: ESTADO DEL CULTIVO =================

class EstadoCultivoActualizar(BaseModel):
    estado_cultivo: str

    @field_validator("estado_cultivo")
    @classmethod
    def estado_cultivo_valido(cls, v: str) -> str:
        if v not in ESTADOS_CULTIVO_VALIDOS:
            raise ValueError(f"Estado inválido. Opciones: {ESTADOS_CULTIVO_VALIDOS}")
        return v
