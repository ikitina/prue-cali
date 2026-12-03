
import "@testing-library/jest-dom/vitest";

import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
  afterEach,
} from "vitest";

import {
  render,
  screen,
  fireEvent,
  waitFor,
  cleanup,
} from "@testing-library/react";

import type { ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";
import type { Reserva } from "../src/types";

import MyReservationsPage from "../src/pages/buyer/MyReservationsPage";

// ------------------------------------------------------
// MOCKS
// ------------------------------------------------------

const mocks = vi.hoisted(() => ({
  obtenerReservas: vi.fn(),
  editarEstadoReserva: vi.fn(),
  crearDisputa: vi.fn(),
  crearCalificacion: vi.fn(),
  obtenerPagos: vi.fn(),
  crearPago: vi.fn(),
  mensajeError: vi.fn(),
  user: { id: 1 },
}));

vi.mock("../src/context/authContexto", () => ({
  useAuth: () => ({
    user: mocks.user,
  }),
}));

vi.mock("../src/services/api", () => ({
  obtenerReservas: mocks.obtenerReservas,
  editarEstadoReserva: mocks.editarEstadoReserva,
  crearDisputa: mocks.crearDisputa,
  crearCalificacion: mocks.crearCalificacion,
  obtenerPagos: mocks.obtenerPagos,
  crearPago: mocks.crearPago,
}));

vi.mock("../src/utils/errores", () => ({
  mensajeError: mocks.mensajeError,
}));

vi.mock("../src/components/common/Alert", () => ({
  default: ({
    type,
    message,
    onClose,
  }: {
    type?: string;
    message?: string;
    onClose?: () => void;
  }) => {
    if (!message) return null;

    return (
      <div role="alert" data-type={type}>
        <span>{message}</span>
        <button type="button" onClick={onClose}>
          Cerrar alerta
        </button>
      </div>
    );
  },
}));

vi.mock("../src/components/common/Modal", () => ({
  default: ({
    children,
    isOpen,
    title,
  }: {
    children: ReactNode;
    isOpen?: boolean;
    title?: string;
  }) => {
    if (!isOpen) return null;

    return (
      <div role="dialog" aria-label={title ?? "Modal"}>
        {children}
      </div>
    );
  },
}));

// ------------------------------------------------------
// DATOS DE PRUEBA
// ------------------------------------------------------

const reservaPrueba: Reserva = {
  id: 1,
  comprador_id: 1,
  comprador: "Comprador de prueba",
  lote_id: 10,
  producto: "Tomate Chonto",
  productor_id: 2,
  productor: "Productor de prueba",
  precio_kg: 2500,
  cantidad: 100,
  fecha: "2026-12-20",
  estado: "Confirmada",
  motivo_cancelacion: null,
  fecha_limite_pago: "2026-12-10",
  estado_cultivo: "Crecimiento",
  fecha_cosecha: "2026-12-20",
  anticipo_pct: 30,
};

const reservaPendiente: Reserva = {
  ...reservaPrueba,
  id: 2,
  estado: "Pendiente",
};

const reservaEntregada: Reserva = {
  ...reservaPrueba,
  id: 3,
  estado: "Entregada",
};

const resumenPago = {
  monto_total_reserva: 250000,
  monto_pagado: 0,
  monto_pendiente: 250000,
  anticipo_pct: 30,
  monto_anticipo: 75000,
};

const pagoCreado = {
  id: 100,
  reserva_id: 1,
  subtotal: 250000,
  costo_envio: 0,
  monto: 75000,
  estado: "Aprobado",
  tipo: "Anticipo",
  referencia_ext: "TEST-100",
  metodo: "Simulado - Tarjeta",
  fecha: "2026-12-02",
  comision_pct: null,
  comision_monto: null,
  monto_neto: 75000,
  monto_total_reserva: 250000,
  monto_pendiente: 175000,
  reserva_completamente_pagada: false,
};

// ------------------------------------------------------
// FUNCIONES AUXILIARES
// ------------------------------------------------------

async function cargarPagina(
  reservas: Reserva[] = [reservaPrueba],
) {
  mocks.user = { id: 1 };

  mocks.obtenerReservas.mockResolvedValue(reservas);

  render(
    <MemoryRouter>
      <MyReservationsPage />
    </MemoryRouter>,
  );

  // Primero comprobamos que el componente consulte la API.
  await waitFor(() => {
    expect(mocks.obtenerReservas).toHaveBeenCalledWith({
      comprador_id: 1,
    });
  });

  // Después esperamos a que termine la carga de la interfaz.
  if (reservas.length > 0) {
    await screen.findByText(reservas[0].producto ?? "");
  } else {
    await screen.findByText("Sin reservas activas");
  }
}

function obtenerFila(producto: string) {
  return screen.getByRole("row", {
    name: new RegExp(producto, "i"),
  });
}

// ------------------------------------------------------
// CONFIGURACIÓN
// ------------------------------------------------------

beforeEach(() => {
  vi.resetAllMocks();

  mocks.user = { id: 1 };

  mocks.obtenerReservas.mockResolvedValue([reservaPrueba]);
  mocks.editarEstadoReserva.mockResolvedValue({});
  mocks.crearDisputa.mockResolvedValue({});
  mocks.crearCalificacion.mockResolvedValue({});
  mocks.obtenerPagos.mockResolvedValue(resumenPago);
  mocks.crearPago.mockResolvedValue(pagoCreado);

  mocks.mensajeError.mockImplementation(
    (_error: unknown, mensajeAlternativo: string) =>
      mensajeAlternativo,
  );
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

// ------------------------------------------------------
// PRUEBAS DE CARGA
// ------------------------------------------------------

describe("MyReservationsPage - Carga de reservas", () => {
  it("consulta las reservas del comprador autenticado", async () => {
    await cargarPagina();

    expect(mocks.obtenerReservas).toHaveBeenCalledWith({
      comprador_id: 1,
    });

    expect(screen.getByText("Tomate Chonto")).toBeInTheDocument();
    expect(screen.getByText("Productor de prueba")).toBeInTheDocument();
  });

  it("muestra el mensaje cuando no existen reservas", async () => {
    await cargarPagina([]);

    expect(
      screen.getByText("Sin reservas activas"),
    ).toBeInTheDocument();
  });

  it("maneja una respuesta que no es un arreglo", async () => {
    mocks.obtenerReservas.mockResolvedValueOnce(null);

    render(
      <MemoryRouter>
        <MyReservationsPage />
      </MemoryRouter>,
    );

    expect(
      await screen.findByText("Sin reservas activas"),
    ).toBeInTheDocument();
  });

  it("muestra una alerta cuando falla la carga", async () => {
    mocks.obtenerReservas.mockRejectedValueOnce(
      new Error("Error de conexión"),
    );

    render(
      <MemoryRouter>
        <MyReservationsPage />
      </MemoryRouter>,
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Error al cargar reservas.",
    );
  });

  it("no consulta reservas cuando no existe un usuario autenticado", async () => {
    mocks.user = { id: 0 };

    render(
      <MemoryRouter>
        <MyReservationsPage />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(mocks.obtenerReservas).not.toHaveBeenCalled();
    });

    expect(
      screen.getByText("Cargando..."),
    ).toBeInTheDocument();
  });
});

// ------------------------------------------------------
// PRUEBAS DE CANCELACIÓN
// ------------------------------------------------------

describe("MyReservationsPage - Cancelación", () => {
  it("abre el modal de cancelación", async () => {
    await cargarPagina([reservaPendiente]);

    fireEvent.click(
      screen.getByRole("button", { name: "Cancelar" }),
    );

    expect(
      screen.getByRole("dialog", {
        name: "Cancelar reserva",
      }),
    ).toBeInTheDocument();
  });

  it("valida que el motivo de cancelación no esté vacío", async () => {
    await cargarPagina([reservaPendiente]);

    fireEvent.click(
      screen.getByRole("button", { name: "Cancelar" }),
    );

    const formulario = screen.getByRole("dialog").querySelector("form");

    expect(formulario).not.toBeNull();

    fireEvent.submit(formulario!);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Escribe el motivo antes de confirmar.",
    );

    expect(mocks.editarEstadoReserva).not.toHaveBeenCalled();
  });

  it("cancela correctamente una reserva", async () => {
    await cargarPagina([reservaPendiente]);

    fireEvent.click(
      screen.getByRole("button", { name: "Cancelar" }),
    );

    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "Cambio de planes" },
    });

    fireEvent.click(
      screen.getByRole("button", {
        name: /Confirmar cancelaci/i,
      }),
    );

    await waitFor(() => {
      expect(mocks.editarEstadoReserva).toHaveBeenCalledWith(2, {
        estado: "Cancelada",
        motivo_cancelacion: "Cambio de planes",
      });
    });

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Reserva cancelada correctamente.",
    );
  });

  it("maneja errores al cancelar una reserva", async () => {
    mocks.editarEstadoReserva.mockRejectedValueOnce(
      new Error("Error del servidor"),
    );

    await cargarPagina([reservaPendiente]);

    fireEvent.click(
      screen.getByRole("button", { name: "Cancelar" }),
    );

    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "Motivo de prueba" },
    });

    fireEvent.click(
      screen.getByRole("button", {
        name: /Confirmar cancelaci/i,
      }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se pudo cancelar la reserva.",
    );
  });

  it("cierra el modal de cancelación al pulsar Volver", async () => {
    await cargarPagina([reservaPendiente]);

    fireEvent.click(
      screen.getByRole("button", { name: "Cancelar" }),
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Volver" }),
    );

    expect(
      screen.queryByRole("dialog", {
        name: "Cancelar reserva",
      }),
    ).not.toBeInTheDocument();
  });
});

// ------------------------------------------------------
// PRUEBAS DE DISPUTAS
// ------------------------------------------------------

describe("MyReservationsPage - Disputas", () => {
  it("abre el modal para reportar una disputa", async () => {
    await cargarPagina([reservaEntregada]);

    fireEvent.click(
      screen.getByRole("button", { name: /Disputar/i }),
    );

    expect(
      screen.getByRole("dialog", {
        name: /Reportar Disputa/i,
      }),
    ).toBeInTheDocument();
  });

  it("valida que la descripción de la disputa no esté vacía", async () => {
    await cargarPagina([reservaEntregada]);

    fireEvent.click(
      screen.getByRole("button", { name: /Disputar/i }),
    );

    const formulario = screen.getByRole("dialog").querySelector("form");

    fireEvent.submit(formulario!);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Describe el problema antes de enviar.",
    );

    expect(mocks.crearDisputa).not.toHaveBeenCalled();
  });

  it("envía correctamente una disputa", async () => {
    await cargarPagina([reservaEntregada]);

    fireEvent.click(
      screen.getByRole("button", { name: /Disputar/i }),
    );

    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "El producto llegó incompleto" },
    });

    fireEvent.click(
      screen.getByRole("button", {
        name: "Reportar Disputa",
      }),
    );

    await waitFor(() => {
      expect(mocks.crearDisputa).toHaveBeenCalledWith({
        reserva_id: 3,
        descripcion: "El producto llegó incompleto",
      });
    });

    expect(await screen.findByRole("alert")).toBeInTheDocument();
  });

  it("maneja errores al enviar una disputa", async () => {
    mocks.crearDisputa.mockRejectedValueOnce(
      new Error("Error de conexión"),
    );

    await cargarPagina([reservaEntregada]);

    fireEvent.click(
      screen.getByRole("button", { name: /Disputar/i }),
    );

    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "Problema con la entrega" },
    });

    fireEvent.click(
      screen.getByRole("button", {
        name: "Reportar Disputa",
      }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se pudo reportar: error desconocido",
    );
  });
});

// ------------------------------------------------------
// PRUEBAS DE LÍNEA DE TIEMPO
// ------------------------------------------------------

describe("MyReservationsPage - Línea de tiempo", () => {
  it("abre la línea de tiempo de una reserva", async () => {
    await cargarPagina();

    fireEvent.click(
      screen.getByRole("button", { name: /tiempo/i }),
    );

    expect(
      screen.getByRole("dialog", {
        name: /L.*nea de Tiempo/i,
      }),
    ).toBeInTheDocument();

    expect(screen.getByText("Siembra")).toBeInTheDocument();
    expect(screen.getByText("Crecimiento")).toBeInTheDocument();
    expect(screen.getByText("Listo")).toBeInTheDocument();
    expect(screen.getByText("Cosechado")).toBeInTheDocument();
  });

  it("muestra el estado de cultivo como Siembra cuando no está definido", async () => {
    const reserva = {
      ...reservaPrueba,
      estado_cultivo: null,
    };

    await cargarPagina([reserva]);

    fireEvent.click(
      screen.getByRole("button", { name: /tiempo/i }),
    );

    expect(screen.getByText("Siembra")).toBeInTheDocument();
  });

  it("muestra un aviso cuando la cosecha está retrasada", async () => {
    const reservaRetrasada = {
      ...reservaPrueba,
      estado_cultivo: "Crecimiento",
      fecha_cosecha: "2020-01-01",
    };

    await cargarPagina([reservaRetrasada]);

    fireEvent.click(
      screen.getByRole("button", { name: /tiempo/i }),
    );

    expect(
      screen.getByText(/Se estimaba para el/),
    ).toBeInTheDocument();
  });

  it("muestra la línea de tiempo dentro del modal", async () => {
    await cargarPagina();

    fireEvent.click(
      screen.getByRole("button", { name: /tiempo/i }),
    );

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText("Crecimiento")).toBeInTheDocument();
  });
});

// ------------------------------------------------------
// PRUEBAS DE PAGOS
// ------------------------------------------------------

describe("MyReservationsPage - Pagos", () => {
  it("abre el modal de pago y consulta el resumen", async () => {
    await cargarPagina();

    fireEvent.click(
      screen.getByRole("button", { name: /^.*Pagar$/i }),
    );

    expect(
      screen.getByRole("dialog", {
        name: /Pagar reserva/i,
      }),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(mocks.obtenerPagos).toHaveBeenCalledWith(1);
    });

    expect(
      await screen.findByText(/Total:/),
    ).toBeInTheDocument();
  });

  it("muestra la opción de abonar anticipo", async () => {
    await cargarPagina();

    fireEvent.click(
      screen.getByRole("button", { name: /^.*Pagar$/i }),
    );

    expect(
      await screen.findByRole("button", {
        name: "Abonar anticipo",
      }),
    ).toBeInTheDocument();
  });

  it("permite mostrar la información del anticipo", async () => {
    await cargarPagina();

    fireEvent.click(
      screen.getByRole("button", { name: /^.*Pagar$/i }),
    );

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Abonar anticipo",
      }),
    );

    expect(
      screen.getByText(/anticipo del 30%/i),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("button", {
        name: "Pagar anticipo",
      }),
    ).toBeInTheDocument();
  });

  it("registra correctamente un anticipo", async () => {
    await cargarPagina();

    fireEvent.click(
      screen.getByRole("button", { name: /^.*Pagar$/i }),
    );

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Abonar anticipo",
      }),
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: "Pagar anticipo",
      }),
    );

    await waitFor(() => {
      expect(mocks.crearPago).toHaveBeenCalledWith({
        reserva_id: 1,
        metodo: "Simulado - Tarjeta",
        monto: 75000,
      });
    });

    expect(await screen.findByRole("alert")).toBeInTheDocument();
  });

  it("permite pagar el total de la reserva", async () => {
    await cargarPagina();

    fireEvent.click(
      screen.getByRole("button", { name: /^.*Pagar$/i }),
    );

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Pagar todo",
      }),
    );

    await waitFor(() => {
      expect(mocks.crearPago).toHaveBeenCalledWith({
        reserva_id: 1,
        metodo: "Simulado - Tarjeta",
      });
    });

    expect(await screen.findByRole("alert")).toBeInTheDocument();
  });

  it("maneja errores al consultar el resumen de pagos", async () => {
    mocks.obtenerPagos.mockRejectedValueOnce(
      new Error("No se pudo consultar el pago"),
    );

    await cargarPagina();

    fireEvent.click(
      screen.getByRole("button", { name: /^.*Pagar$/i }),
    );

    await waitFor(() => {
      expect(mocks.obtenerPagos).toHaveBeenCalledWith(1);
    });

    expect(
      screen.getByRole("dialog"),
    ).toBeInTheDocument();
  });

  it("maneja errores al procesar un pago", async () => {
    mocks.crearPago.mockRejectedValueOnce(
      new Error("Error de pago"),
    );

    await cargarPagina();

    fireEvent.click(
      screen.getByRole("button", { name: /^.*Pagar$/i }),
    );

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Pagar todo",
      }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /No se pudo procesar el pago/,
    );
  });

  it("no muestra la opción de pagar en reservas pendientes", async () => {
    await cargarPagina([reservaPendiente]);

    expect(
      screen.queryByRole("button", { name: /^.*Pagar$/i }),
    ).not.toBeInTheDocument();
  });
});

// ------------------------------------------------------
// PRUEBAS DE ESTADOS Y ACCIONES
// ------------------------------------------------------

describe("MyReservationsPage - Estados y acciones", () => {
  it("muestra las acciones correspondientes a una reserva pendiente", async () => {
    await cargarPagina([reservaPendiente]);

    const fila = obtenerFila("Tomate Chonto");

    expect(
      fila.querySelector("button.btn-eliminar"),
    ).not.toBeNull();

    expect(
      screen.queryByRole("button", { name: /Disputar/i }),
    ).not.toBeInTheDocument();
  });

  it("muestra la acción de disputa para una reserva entregada", async () => {
    await cargarPagina([reservaEntregada]);

    expect(
      screen.getByRole("button", { name: /Disputar/i }),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole("button", { name: "Cancelar" }),
    ).not.toBeInTheDocument();
  });

  it("muestra el enlace para explorar lotes", async () => {
    await cargarPagina();

    expect(
      screen.getByRole("link", {
        name: /Explorar Lotes/i,
      }),
    ).toHaveAttribute("href", "/comprador/explorar-lotes");
  });
});
