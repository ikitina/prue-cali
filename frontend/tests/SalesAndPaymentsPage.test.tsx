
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
  within,
} from "@testing-library/react";

import SalesAndPaymentsPage from "../src/pages/producer/SalesAndPaymentsPage";

// ============================================================
// MOCKS
// ============================================================

const mocks = vi.hoisted(() => ({
  useAuth: vi.fn(),
  obtenerLotes: vi.fn(),
  obtenerReservas: vi.fn(),
  editarEstadoReserva: vi.fn(),
  crearEntrega: vi.fn(),
  obtenerPagos: vi.fn(),
  obtenerEntregas: vi.fn(),
  actualizarUbicacionEntrega: vi.fn(),
  mensajeError: vi.fn(),
}));

vi.mock("../src/context/authContexto", () => ({
  useAuth: mocks.useAuth,
}));

vi.mock("../src/services/api", () => ({
  obtenerLotes: mocks.obtenerLotes,
  obtenerReservas: mocks.obtenerReservas,
  editarEstadoReserva: mocks.editarEstadoReserva,
  crearEntrega: mocks.crearEntrega,
  obtenerPagos: mocks.obtenerPagos,
  obtenerEntregas: mocks.obtenerEntregas,
  actualizarUbicacionEntrega: mocks.actualizarUbicacionEntrega,
}));

vi.mock("../src/utils/errores", () => ({
  mensajeError: mocks.mensajeError,
}));

vi.mock("../src/components/common/Badge", () => ({
  default: ({ children }: { children: React.ReactNode }) => (
    <span>{children}</span>
  ),
}));

vi.mock("../src/components/common/Alert", () => ({
  default: ({
    message,
    onClose,
  }: {
    message?: string;
    onClose?: () => void;
  }) =>
    message ? (
      <div role="alert">
        <span>{message}</span>
        <button type="button" onClick={onClose}>
          Cerrar alerta
        </button>
      </div>
    ) : null,
}));

vi.mock("../src/components/common/Modal", () => ({
  default: ({
    isOpen,
    title,
    onClose,
    children,
  }: {
    isOpen: boolean;
    title: string;
    onClose: () => void;
    children: React.ReactNode;
  }) =>
    isOpen ? (
      <div role="dialog" aria-label={title}>
        <h2>{title}</h2>
        <button type="button" onClick={onClose}>
          Cerrar modal
        </button>
        {children}
      </div>
    ) : null,
}));

// ============================================================
// DATOS DE PRUEBA
// ============================================================

const lote = {
  id: 10,
  productor_id: 7,
  producto: "Tomate",
};

const reserva = {
  id: 101,
  productor_id: 7,
  lote_id: 10,
  comprador_id: 20,
  comprador: "Carlos Comprador",
  producto: "Tomate",
  cantidad: 50,
  precio_kg: 2000,
  fecha: "2026-12-01",
  estado: "Pendiente",
};

const pago = {
  id: 501,
  reserva_id: 101,
  monto: 100000,
  monto_neto: 95000,
  metodo: "Transferencia",
  tipo: "Abono",
  estado: "Aprobado",
  fecha: "2026-12-01",
};

const entrega = {
  id: 900,
  estado: "En tránsito",
  latitud_actual: 4.6097,
  longitud_actual: -74.0817,
};

// ============================================================
// UTILIDADES
// ============================================================

async function renderPage() {
  render(<SalesAndPaymentsPage />);

  await screen.findByRole("heading", {
    name: "Ventas y Pagos Recibidos",
  });

  await waitFor(() => {
    expect(screen.queryAllByText("...")).toHaveLength(0);
  });
}

function obtenerDialogo(nombre: string) {
  return screen.getByRole("dialog", { name: nombre });
}

// ============================================================
// CONFIGURACIÓN
// ============================================================

beforeEach(() => {
  vi.clearAllMocks();

  mocks.useAuth.mockReturnValue({
    user: {
      id: 7,
      nombre: "Productor de prueba",
      rol: "Productor",
    },
  });

  mocks.obtenerLotes.mockResolvedValue([]);
  mocks.obtenerReservas.mockResolvedValue([]);
  mocks.obtenerPagos.mockResolvedValue({ pagos: [] });
  mocks.obtenerEntregas.mockResolvedValue([]);

  mocks.editarEstadoReserva.mockResolvedValue({});
  mocks.crearEntrega.mockResolvedValue({
    codigo_confirmacion: "ABC123",
  });
  mocks.actualizarUbicacionEntrega.mockResolvedValue({});

  mocks.mensajeError.mockReturnValue("Error desconocido");
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

// ============================================================
// CARGA DE VENTAS Y PAGOS
// ============================================================

describe("SalesAndPaymentsPage - Carga inicial", () => {
  it("muestra el encabezado y los indicadores de carga", () => {
    mocks.obtenerLotes.mockReturnValue(new Promise(() => {}));
    mocks.obtenerReservas.mockReturnValue(new Promise(() => {}));

    render(<SalesAndPaymentsPage />);

    expect(
      screen.getByRole("heading", {
        name: "Ventas y Pagos Recibidos",
      })
    ).toBeInTheDocument();

    expect(screen.getAllByText("...")).toHaveLength(3);
  });

  it("muestra el estado vacío cuando no hay reservas ni pagos", async () => {
    await renderPage();

    expect(
      screen.getByText(
        "Aún no has recibido reservas de compradores."
      )
    ).toBeInTheDocument();

    expect(
      screen.getByText(
        "No hay pagos procesados en tus reservas todavía."
      )
    ).toBeInTheDocument();

    expect(screen.getByText("Total Reservas")).toBeInTheDocument();
    expect(screen.getByText("Pendientes de Confirmar")).toBeInTheDocument();
  });

  it("no consulta información cuando no existe un usuario autenticado", () => {
    mocks.useAuth.mockReturnValue({ user: null });

    render(<SalesAndPaymentsPage />);

    expect(mocks.obtenerLotes).not.toHaveBeenCalled();
    expect(mocks.obtenerReservas).not.toHaveBeenCalled();
  });

  it("carga solamente las reservas pertenecientes al productor", async () => {
    mocks.obtenerLotes.mockResolvedValue([
      lote,
      {
        id: 20,
        productor_id: 8,
        producto: "Papa",
      },
    ]);

    mocks.obtenerReservas.mockResolvedValue([
      reserva,
      {
        ...reserva,
        id: 102,
        productor_id: 8,
        lote_id: 20,
      },
    ]);

    await renderPage();

    expect(await screen.findByText("Carlos Comprador")).toBeInTheDocument();
    expect(screen.getByText("Tomate")).toBeInTheDocument();
    expect(screen.queryByText("Comprador #20")).not.toBeInTheDocument();

    expect(mocks.obtenerLotes).toHaveBeenCalledWith({
      productor_id: 7,
    });
  });

  it("utiliza los datos del lote cuando la reserva no trae producto ni comprador", async () => {
    mocks.obtenerLotes.mockResolvedValue([lote]);

    mocks.obtenerReservas.mockResolvedValue([
      {
        ...reserva,
        producto: "",
        comprador: "",
      },
    ]);

    await renderPage();

    expect(await screen.findByText("Comprador #20")).toBeInTheDocument();
    expect(screen.getByText("Tomate")).toBeInTheDocument();
  });

  it("utiliza valores alternativos cuando no encuentra el lote", async () => {
    mocks.obtenerLotes.mockResolvedValue([]);

    mocks.obtenerReservas.mockResolvedValue([
      {
        ...reserva,
        lote_id: 999,
        producto: "",
        comprador: "",
      },
    ]);

    await renderPage();

    expect(await screen.findByText("Lote #999")).toBeInTheDocument();
    expect(screen.getByText("Comprador #20")).toBeInTheDocument();
  });

  it("carga los pagos asociados a cada reserva", async () => {
    mocks.obtenerReservas.mockResolvedValue([
      reserva,
      { ...reserva, id: 102 },
    ]);

    mocks.obtenerPagos
      .mockResolvedValueOnce({
        pagos: [pago],
      })
      .mockResolvedValueOnce({
        pagos: [],
      });

    await renderPage();

    expect(mocks.obtenerPagos).toHaveBeenCalledWith(101);
    expect(mocks.obtenerPagos).toHaveBeenCalledWith(102);

    expect(await screen.findByText("Reserva #101")).toBeInTheDocument();
    expect(screen.getByText("Transferencia")).toBeInTheDocument();
  });

  it("calcula correctamente el total de pagos recibidos", async () => {
    mocks.obtenerReservas.mockResolvedValue([reserva]);

    mocks.obtenerPagos.mockResolvedValue({
      pagos: [
        pago,
        { ...pago, id: 502, monto: 50000 },
      ],
    });

    await renderPage();

    expect(await screen.findByText("$150.000")).toBeInTheDocument();
  });

  it("tolera errores parciales al consultar lotes y reservas", async () => {
    mocks.obtenerLotes.mockRejectedValue(new Error("Error de lotes"));
    mocks.obtenerReservas.mockResolvedValue([reserva]);

    await renderPage();

    expect(await screen.findByText("Carlos Comprador")).toBeInTheDocument();
  });

  it("tolera errores al consultar reservas aunque los lotes carguen", async () => {
    mocks.obtenerLotes.mockResolvedValue([lote]);
    mocks.obtenerReservas.mockRejectedValue(
      new Error("Error de reservas")
    );

    await renderPage();

    expect(
      screen.getByText(
        "Aún no has recibido reservas de compradores."
      )
    ).toBeInTheDocument();
  });

  it("ignora respuestas de pagos que no contienen un arreglo", async () => {
    mocks.obtenerReservas.mockResolvedValue([reserva]);
    mocks.obtenerPagos.mockResolvedValue({ pagos: null });

    await renderPage();

    expect(
      screen.getByText(
        "No hay pagos procesados en tus reservas todavía."
      )
    ).toBeInTheDocument();
  });

  it("tolera el rechazo de una consulta individual de pagos", async () => {
    mocks.obtenerReservas.mockResolvedValue([
      reserva,
      { ...reserva, id: 102 },
    ]);

    mocks.obtenerPagos
      .mockRejectedValueOnce(new Error("Pago no disponible"))
      .mockResolvedValueOnce({ pagos: [pago] });

    await renderPage();

    expect(await screen.findByText("Reserva #101")).toBeInTheDocument();
  });
});

// ============================================================
// INFORMACIÓN DE RESERVAS
// ============================================================

describe("SalesAndPaymentsPage - Información de reservas", () => {
  beforeEach(() => {
    mocks.obtenerReservas.mockResolvedValue([reserva]);
  });

  it("abre el modal con la información de la reserva", async () => {
    await renderPage();

    fireEvent.click(
      await screen.findByRole("button", { name: /Info/i })
    );

    const dialogo = obtenerDialogo("Información de la Reserva");

    expect(dialogo).toHaveTextContent("Carlos Comprador");
    expect(dialogo).toHaveTextContent("Tomate");
    expect(dialogo).toHaveTextContent("50 kg");
    expect(dialogo).toHaveTextContent("$100.000");
  });

  it("permite cerrar el modal de información", async () => {
    await renderPage();

    fireEvent.click(
      await screen.findByRole("button", { name: /Info/i })
    );

    fireEvent.click(
      within(obtenerDialogo("Información de la Reserva"))
        .getByRole("button", { name: "Cerrar" })
    );

    expect(
      screen.queryByRole("dialog", {
        name: "Información de la Reserva",
      })
    ).not.toBeInTheDocument();
  });

  it("muestra el motivo de cancelación cuando existe", async () => {
    mocks.obtenerReservas.mockResolvedValue([
      {
        ...reserva,
        motivo_cancelacion: "Producto agotado",
      },
    ]);

    await renderPage();

    fireEvent.click(
      await screen.findByRole("button", { name: /Info/i })
    );

    expect(
      obtenerDialogo("Información de la Reserva")
    ).toHaveTextContent("Producto agotado");
  });

  it("muestra N/A cuando la fecha de la reserva está vacía", async () => {
    mocks.obtenerReservas.mockResolvedValue([
      { ...reserva, fecha: "" },
    ]);

    await renderPage();

    expect(await screen.findByText("N/A")).toBeInTheDocument();
  });

  it("conserva una fecha inválida como texto", async () => {
    mocks.obtenerReservas.mockResolvedValue([
      { ...reserva, fecha: "fecha-invalida" },
    ]);

    await renderPage();

    expect(
      await screen.findByText("fecha-invalida")
    ).toBeInTheDocument();
  });
});

// ============================================================
// CONFIRMACIÓN DE RESERVAS
// ============================================================

describe("SalesAndPaymentsPage - Confirmación de reservas", () => {
  beforeEach(() => {
    mocks.obtenerReservas.mockResolvedValue([reserva]);
  });

  it("confirma una reserva correctamente", async () => {
    await renderPage();

    fireEvent.click(
      await screen.findByRole("button", { name: /Confirmar/i })
    );

    await waitFor(() => {
      expect(mocks.editarEstadoReserva).toHaveBeenCalledWith(
        101,
        { estado: "Confirmada" }
      );
    });

    expect(
      await screen.findByText(
        "Reserva confirmada exitosamente."
      )
    ).toBeInTheDocument();
  });

  it("muestra un error cuando falla la confirmación", async () => {
    mocks.editarEstadoReserva.mockRejectedValue(
      new Error("No se pudo confirmar")
    );

    await renderPage();

    fireEvent.click(
      await screen.findByRole("button", { name: /Confirmar/i })
    );

    expect(
      await screen.findByText(
        /No se pudo confirmar la reserva/
      )
    ).toBeInTheDocument();

    expect(mocks.mensajeError).toHaveBeenCalled();
  });
});

// ============================================================
// CANCELACIÓN DE RESERVAS
// ============================================================

describe("SalesAndPaymentsPage - Cancelación de reservas", () => {
  beforeEach(() => {
    mocks.obtenerReservas.mockResolvedValue([reserva]);
  });

  it("abre el modal para cancelar una reserva", async () => {
    await renderPage();

    fireEvent.click(
      await screen.findByRole("button", { name: /Cancelar/i })
    );

    expect(
      screen.getByRole("dialog", {
        name: "Motivo de Cancelación",
      })
    ).toBeInTheDocument();
  });

  it("valida que el motivo de cancelación no esté vacío", async () => {
    await renderPage();

    fireEvent.click(
      await screen.findByRole("button", { name: /Cancelar/i })
    );

    const dialogo = obtenerDialogo("Motivo de Cancelación");

    fireEvent.change(
      within(dialogo).getByPlaceholderText(
        "Ej: No tengo stock suficiente..."
      ),
      { target: { value: "   " } }
    );

    fireEvent.click(
      within(dialogo).getByRole("button", {
        name: "Cancelar Reserva",
      })
    );

    expect(
      await within(dialogo).findByText(
        "Escribe el motivo antes de confirmar."
      )
    ).toBeInTheDocument();

    expect(mocks.editarEstadoReserva).not.toHaveBeenCalled();
  });

  it("cancela correctamente una reserva con motivo", async () => {
    await renderPage();

    fireEvent.click(
      await screen.findByRole("button", { name: /Cancelar/i })
    );

    const dialogo = obtenerDialogo("Motivo de Cancelación");

    fireEvent.change(
      within(dialogo).getByPlaceholderText(
        "Ej: No tengo stock suficiente..."
      ),
      { target: { value: "No hay inventario disponible" } }
    );

    fireEvent.click(
      within(dialogo).getByRole("button", {
        name: "Cancelar Reserva",
      })
    );

    await waitFor(() => {
      expect(mocks.editarEstadoReserva).toHaveBeenCalledWith(
        101,
        {
          estado: "Cancelada",
          motivo_cancelacion: "No hay inventario disponible",
        }
      );
    });

    expect(
      await screen.findByText(
        "Reserva cancelada correctamente."
      )
    ).toBeInTheDocument();
  });

  it("muestra un error cuando falla la cancelación", async () => {
    mocks.editarEstadoReserva.mockRejectedValue(
      new Error("Error de cancelación")
    );

    await renderPage();

    fireEvent.click(
      await screen.findByRole("button", { name: /Cancelar/i })
    );

    const dialogo = obtenerDialogo("Motivo de Cancelación");

    fireEvent.change(
      within(dialogo).getByPlaceholderText(
        "Ej: No tengo stock suficiente..."
      ),
      { target: { value: "Motivo de prueba" } }
    );

    fireEvent.click(
      within(dialogo).getByRole("button", {
        name: "Cancelar Reserva",
      })
    );

    expect(
      await within(dialogo).findByText(/No se pudo cancelar/)
    ).toBeInTheDocument();

    expect(mocks.mensajeError).toHaveBeenCalled();
  });

  it("permite cerrar el modal de cancelación", async () => {
    await renderPage();

    fireEvent.click(
      await screen.findByRole("button", { name: /Cancelar/i })
    );

    fireEvent.click(
      within(obtenerDialogo("Motivo de Cancelación"))
        .getByRole("button", { name: "Cerrar modal" })
    );

    expect(
      screen.queryByRole("dialog", {
        name: "Motivo de Cancelación",
      })
    ).not.toBeInTheDocument();
  });
});

// ============================================================
// DESPACHO DE RESERVAS
// ============================================================

describe("SalesAndPaymentsPage - Despacho", () => {
  beforeEach(() => {
    mocks.obtenerReservas.mockResolvedValue([
      { ...reserva, estado: "Pagada" },
    ]);
  });

  async function abrirDespacho() {
    await renderPage();

    fireEvent.click(
      await screen.findByRole("button", { name: /Despachar/i })
    );

    return obtenerDialogo("Despachar Reserva");
  }

  it("abre el modal de despacho", async () => {
    const dialogo = await abrirDespacho();

    expect(dialogo).toBeInTheDocument();
    expect(
      within(dialogo).getByPlaceholderText(
        "Ej: Camión placa XYZ-123"
      )
    ).toBeInTheDocument();
  });

  it("valida que se indique el medio de transporte", async () => {
    const dialogo = await abrirDespacho();

    const formulario = within(dialogo)
      .getByRole("button", {
        name: "Confirmar Despacho",
      })
      .closest("form");

    expect(formulario).not.toBeNull();

    // Se dispara el evento submit directamente para comprobar
    // la validación implementada por el componente.
    fireEvent.submit(formulario!);

    expect(
      await within(dialogo).findByText(
        "Indica el medio de transporte."
      )
    ).toBeInTheDocument();

    expect(mocks.crearEntrega).not.toHaveBeenCalled();
  });

  it("registra el despacho y muestra el código generado", async () => {
    const dialogo = await abrirDespacho();

    fireEvent.change(
      within(dialogo).getByPlaceholderText(
        "Ej: Camión placa XYZ-123"
      ),
      { target: { value: "Camión ABC123" } }
    );

    fireEvent.click(
      within(dialogo).getByRole("button", {
        name: "Confirmar Despacho",
      })
    );

    await waitFor(() => {
      expect(mocks.crearEntrega).toHaveBeenCalledWith(
        expect.objectContaining({
          reserva_id: 101,
          medio: "Camión ABC123",
        })
      );
    });

    expect(
      await within(dialogo).findByText("ABC123")
    ).toBeInTheDocument();

    expect(
      within(dialogo).getByText(/¡Despachado!/)
    ).toBeInTheDocument();
  });

  it("utiliza No disponible cuando la API no devuelve código", async () => {
    mocks.crearEntrega.mockResolvedValue({});

    const dialogo = await abrirDespacho();

    fireEvent.change(
      within(dialogo).getByPlaceholderText(
        "Ej: Camión placa XYZ-123"
      ),
      { target: { value: "Camión de prueba" } }
    );

    fireEvent.click(
      within(dialogo).getByRole("button", {
        name: "Confirmar Despacho",
      })
    );

    expect(
      await within(dialogo).findByText("No disponible")
    ).toBeInTheDocument();
  });

  it("muestra un error cuando falla el despacho", async () => {
    mocks.crearEntrega.mockRejectedValue(
      new Error("Error de despacho")
    );

    const dialogo = await abrirDespacho();

    fireEvent.change(
      within(dialogo).getByPlaceholderText(
        "Ej: Camión placa XYZ-123"
      ),
      { target: { value: "Camión de prueba" } }
    );

    fireEvent.click(
      within(dialogo).getByRole("button", {
        name: "Confirmar Despacho",
      })
    );

    expect(
      await within(dialogo).findByText(/No se pudo despachar/)
    ).toBeInTheDocument();

    expect(mocks.mensajeError).toHaveBeenCalled();
  });

  it("permite cerrar el modal de despacho", async () => {
    const dialogo = await abrirDespacho();

    fireEvent.click(
      within(dialogo).getByRole("button", {
        name: "Cancelar",
      })
    );

    expect(
      screen.queryByRole("dialog", {
        name: "Despachar Reserva",
      })
    ).not.toBeInTheDocument();
  });
});

// ============================================================
// ACTUALIZACIÓN DE UBICACIÓN
// ============================================================

describe("SalesAndPaymentsPage - Ubicación de entrega", () => {
  beforeEach(() => {
    mocks.obtenerReservas.mockResolvedValue([
      { ...reserva, estado: "En tránsito" },
    ]);
  });

  async function abrirUbicacion() {
    await renderPage();

    fireEvent.click(
      await screen.findByRole("button", { name: /Ubicación/i })
    );

    return obtenerDialogo("Actualizar Ubicación de Entrega");
  }

  it("abre el modal de ubicación y carga las coordenadas", async () => {
    mocks.obtenerEntregas.mockResolvedValue([entrega]);

    const dialogo = await abrirUbicacion();

    await waitFor(() => {
      const inputs = within(dialogo).getAllByRole("textbox");

      expect(inputs[0]).toHaveValue("4.6097");
      expect(inputs[1]).toHaveValue("-74.0817");
    });
  });

  it("muestra un error cuando no existe una entrega en tránsito", async () => {
    mocks.obtenerEntregas.mockResolvedValue([]);

    const dialogo = await abrirUbicacion();

    expect(
      await within(dialogo).findByText(
        "No se encontró un envío en tránsito para esta reserva."
      )
    ).toBeInTheDocument();
  });

  it("muestra un error cuando falla la consulta de entregas", async () => {
    mocks.obtenerEntregas.mockRejectedValue(
      new Error("Error consultando entregas")
    );

    const dialogo = await abrirUbicacion();

    expect(
      await within(dialogo).findByText(
        /No se pudo cargar la entrega/
      )
    ).toBeInTheDocument();

    expect(mocks.mensajeError).toHaveBeenCalled();
  });

  it("valida que las coordenadas sean numéricas", async () => {
    mocks.obtenerEntregas.mockResolvedValue([entrega]);

    const dialogo = await abrirUbicacion();

    const inputs = within(dialogo).getAllByRole("textbox");

    fireEvent.change(inputs[0], {
      target: { value: "latitud inválida" },
    });

    fireEvent.change(inputs[1], {
      target: { value: "-74.0817" },
    });

    fireEvent.click(
      within(dialogo).getByRole("button", {
        name: "Actualizar Ubicación",
      })
    );

    expect(
      await within(dialogo).findByText(
        "Ingresa latitud y longitud válidas."
      )
    ).toBeInTheDocument();

    expect(
      mocks.actualizarUbicacionEntrega
    ).not.toHaveBeenCalled();
  });

  it("actualiza correctamente la ubicación de la entrega", async () => {
    mocks.obtenerEntregas.mockResolvedValue([entrega]);

    const dialogo = await abrirUbicacion();

    const inputs = within(dialogo).getAllByRole("textbox");

    fireEvent.change(inputs[0], {
      target: { value: "4.650000" },
    });

    fireEvent.change(inputs[1], {
      target: { value: "-74.100000" },
    });

    fireEvent.click(
      within(dialogo).getByRole("button", {
        name: "Actualizar Ubicación",
      })
    );

    await waitFor(() => {
      expect(
        mocks.actualizarUbicacionEntrega
      ).toHaveBeenCalledWith(900, 4.65, -74.1);
    });

    expect(
      await within(dialogo).findByText(
        "¡Ubicación actualizada!"
      )
    ).toBeInTheDocument();
  });

  it("muestra un error cuando falla la actualización de ubicación", async () => {
    mocks.obtenerEntregas.mockResolvedValue([entrega]);

    mocks.actualizarUbicacionEntrega.mockRejectedValue(
      new Error("Error actualizando ubicación")
    );

    const dialogo = await abrirUbicacion();

    const inputs = within(dialogo).getAllByRole("textbox");

    fireEvent.change(inputs[0], {
      target: { value: "4.650000" },
    });

    fireEvent.change(inputs[1], {
      target: { value: "-74.100000" },
    });

    fireEvent.click(
      within(dialogo).getByRole("button", {
        name: "Actualizar Ubicación",
      })
    );

    expect(
      await within(dialogo).findByText(/No se pudo actualizar/)
    ).toBeInTheDocument();

    expect(mocks.mensajeError).toHaveBeenCalled();
  });

  it("permite cerrar el modal de ubicación", async () => {
    mocks.obtenerEntregas.mockResolvedValue([entrega]);

    const dialogo = await abrirUbicacion();

    fireEvent.click(
      within(dialogo).getByRole("button", {
        name: "Cancelar",
      })
    );

    expect(
      screen.queryByRole("dialog", {
        name: "Actualizar Ubicación de Entrega",
      })
    ).not.toBeInTheDocument();
  });
});

// ============================================================
// ESTADOS Y ACCIONES SEGÚN LA RESERVA
// ============================================================

describe("SalesAndPaymentsPage - Estados de las reservas", () => {
  it("muestra acciones de ubicación para reservas En camino", async () => {
    mocks.obtenerReservas.mockResolvedValue([
      { ...reserva, estado: "En camino" },
    ]);

    await renderPage();

    expect(
      await screen.findByRole("button", { name: /Ubicación/i })
    ).toBeInTheDocument();
  });

  it("muestra acciones de ubicación para reservas Entregada", async () => {
    mocks.obtenerReservas.mockResolvedValue([
      { ...reserva, estado: "Entregada" },
    ]);

    await renderPage();

    expect(
      await screen.findByRole("button", { name: /Ubicación/i })
    ).toBeInTheDocument();
  });

  it("no muestra acciones de confirmación para reservas pagadas", async () => {
    mocks.obtenerReservas.mockResolvedValue([
      { ...reserva, estado: "Pagada" },
    ]);

    await renderPage();

    expect(
      screen.queryByRole("button", { name: /Confirmar$/i })
    ).not.toBeInTheDocument();

    expect(
      screen.getByRole("button", { name: /Despachar/i })
    ).toBeInTheDocument();
  });

  it("muestra el valor cero cuando la cantidad no está definida", async () => {
    mocks.obtenerReservas.mockResolvedValue([
      { ...reserva, cantidad: null },
    ]);

    await renderPage();

    expect(await screen.findByText("0")).toBeInTheDocument();
  });
});
