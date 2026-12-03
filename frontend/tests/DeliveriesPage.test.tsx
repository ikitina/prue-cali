import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup, within } from "@testing-library/react";
import DeliveriesPage from "../src/pages/buyer/DeliveriesPage";

const mocks = vi.hoisted(() => ({
  obtenerReservas: vi.fn(),
  actualizarEntrega: vi.fn(),
  obtenerEntregas: vi.fn(),
  obtenerDisputas: vi.fn(),
  crearCalificacion: vi.fn(),
  crearDisputa: vi.fn(),
  mensajeError: vi.fn((error: unknown, fallback: string) =>
    error instanceof Error ? error.message : fallback
  ),
  user: { id: 10 },
}));

vi.mock("../src/context/authContexto", () => ({
  useAuth: () => ({ user: mocks.user }),
}));

vi.mock("../src/services/api", () => ({
  obtenerReservas: mocks.obtenerReservas,
  actualizarEntrega: mocks.actualizarEntrega,
  obtenerEntregas: mocks.obtenerEntregas,
  obtenerDisputas: mocks.obtenerDisputas,
  crearCalificacion: mocks.crearCalificacion,
  crearDisputa: mocks.crearDisputa,
}));

vi.mock("../src/utils/errores", () => ({
  mensajeError: mocks.mensajeError,
}));

vi.mock("../src/components/common/Badge", () => ({
  default: ({ children, texto, label }: any) => (
    <span>{children || texto || label}</span>
  ),
}));

vi.mock("../src/components/common/Alert", () => ({
  default: ({ message, type, onClose }: any) =>
    message ? (
      <div role="alert" data-type={type}>
        {message}
        <button onClick={onClose}>Cerrar alerta</button>
      </div>
    ) : null,
}));

vi.mock("../src/components/common/Modal", () => ({
  default: ({ isOpen, title, children, onClose }: any) =>
    isOpen ? (
      <div role="dialog" aria-label={title}>
        <h2>{title}</h2>
        {children}
        <button onClick={onClose}>Cerrar modal</button>
      </div>
    ) : null,
}));

const reservasBase = [
  {
    id: 1,
    comprador_id: 10,
    lote_id: 101,
    producto: "Tomate",
    productor: "Productor Uno",
    productor_id: 20,
    cantidad: 100,
    precio_kg: 2000,
    fecha: "2026-12-20",
    fecha_cosecha: "2026-12-20",
    estado: "Pagada",
  },
  {
    id: 2,
    comprador_id: 10,
    lote_id: 102,
    producto: "Papa",
    productor: "Productor Dos",
    productor_id: 21,
    cantidad: 200,
    precio_kg: 1500,
    fecha: "2026-12-25",
    fecha_cosecha: "2026-12-25",
    estado: "En tránsito",
  },
  {
    id: 3,
    comprador_id: 10,
    lote_id: 103,
    producto: "Zanahoria",
    productor: "Productor Tres",
    productor_id: 22,
    cantidad: 50,
    precio_kg: 1800,
    fecha: "2026-12-28",
    fecha_cosecha: "2026-12-28",
    estado: "Entregada",
  },
  {
    id: 4,
    comprador_id: 10,
    lote_id: 104,
    producto: "Cebolla",
    productor: "Productor Cuatro",
    productor_id: 23,
    cantidad: 80,
    precio_kg: 1000,
    fecha: "2026-12-30",
    fecha_cosecha: "2026-12-30",
    estado: "Calificada",
  },
];

const entregaTransito = {
  id: 50,
  reserva_id: 2,
  medio: "Transportador",
  estado: "En tránsito",
  fecha_estimada: "2026-12-25",
  fecha_real: null,
  latitud_actual: 4.6097,
  longitud_actual: -74.0817,
  ubicacion_actualizada: "2026-12-02T10:00:00",
};

const disputaBase = {
  id: 70,
  reserva_id: 4,
  comprador_id: 10,
  estado: "Abierta",
  descripcion: "Problema registrado",
  resolucion: null,
  fecha_apertura: "2026-12-01",
  fecha_resolucion: null,
};

function prepararDatos() {
  mocks.obtenerReservas.mockResolvedValue(reservasBase);
  mocks.obtenerDisputas.mockResolvedValue([disputaBase]);
  mocks.obtenerEntregas.mockResolvedValue([entregaTransito]);
  mocks.actualizarEntrega.mockResolvedValue({ id: 50 });
  mocks.crearCalificacion.mockResolvedValue({ id: 80 });
  mocks.crearDisputa.mockResolvedValue({ id: 90 });
}

async function renderPagina() {
  render(<DeliveriesPage />);
  await waitFor(() => {
    expect(mocks.obtenerReservas).toHaveBeenCalled();
  });
}

describe("DeliveriesPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useRealTimers();
    prepararDatos();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("renderiza la página y carga las entregas", async () => {
    await renderPagina();

    expect(await screen.findByText("Tomate")).toBeTruthy();
    expect(screen.getByText("Papa")).toBeTruthy();
    expect(screen.getByText("Zanahoria")).toBeTruthy();
    expect(screen.getByText("Cebolla")).toBeTruthy();
  });

  it("consulta las reservas del comprador autenticado", async () => {
    await renderPagina();

    expect(mocks.obtenerReservas).toHaveBeenCalledWith({
      comprador_id: 10,
    });
  });

  it("muestra el mensaje cuando no hay entregas", async () => {
    mocks.obtenerReservas.mockResolvedValue([]);

    await renderPagina();

    await waitFor(() => {
      expect(mocks.obtenerReservas).toHaveBeenCalled();
    });

    expect(screen.queryByText("Tomate")).toBeNull();
  });

  it("continúa cargando aunque falle la consulta de disputas", async () => {
    const advertencia = vi.spyOn(console, "warn").mockImplementation(() => {});
    mocks.obtenerDisputas.mockRejectedValue(new Error("Error disputas"));

    await renderPagina();

    expect(await screen.findByText("Tomate")).toBeTruthy();
    expect(advertencia).toHaveBeenCalled();
  });

  it("muestra un error cuando falla la carga de reservas", async () => {
    mocks.obtenerReservas.mockRejectedValue(new Error("Error de conexión"));

    render(<DeliveriesPage />);

    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getByText(/Error de conexión/)).toBeTruthy();
  });

  it("permite abrir el modal de confirmación de recepción", async () => {
    await renderPagina();

    fireEvent.click(
      await screen.findByRole("button", { name: /Confirmar recepción/i })
    );

    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(screen.getByText("Código de confirmación")).toBeTruthy();
  });

  it("permite cancelar el modal de recepción", async () => {
    await renderPagina();

    fireEvent.click(
      await screen.findByRole("button", { name: /Confirmar recepción/i })
    );

    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));

    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("no confirma la recepción si el código está vacío", async () => {
    await renderPagina();

    fireEvent.click(
      await screen.findByRole("button", { name: /Confirmar recepción/i })
    );

    const dialog = screen.getByRole("dialog");
    const boton = within(dialog).getByRole("button", {
      name: /Confirmar Recepción/i,
    });

    fireEvent.click(boton);

    expect(mocks.actualizarEntrega).not.toHaveBeenCalled();
  });

  it("confirma la recepción con el código ingresado", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });

    await renderPagina();

    fireEvent.click(
      await screen.findByRole("button", { name: /Confirmar recepción/i })
    );

    fireEvent.change(screen.getByPlaceholderText(/6 dígitos/i), {
      target: { value: "123456" },
    });

    const dialog = screen.getByRole("dialog");
    fireEvent.click(
      within(dialog).getByRole("button", { name: /Confirmar Recepción/i })
    );

    await waitFor(() => {
      expect(mocks.actualizarEntrega).toHaveBeenCalledWith(50, {
        codigo_confirmacion: "123456",
      });
    });
  });

  it("muestra error si la reserva todavía no tiene entrega despachada", async () => {
    mocks.obtenerEntregas.mockResolvedValue([]);

    await renderPagina();

    fireEvent.click(
      await screen.findByRole("button", { name: /Confirmar recepción/i })
    );

    fireEvent.change(screen.getByPlaceholderText(/6 dígitos/i), {
      target: { value: "123456" },
    });

    const dialog = screen.getByRole("dialog");
    fireEvent.click(
      within(dialog).getByRole("button", { name: /Confirmar Recepción/i })
    );

    expect(
      await screen.findByText(/aún no tiene una entrega despachada/i)
    ).toBeTruthy();
  });

  it("permite abrir el modal de seguimiento", async () => {
    await renderPagina();

    fireEvent.click(
      await screen.findByRole("button", { name: /Ver ubicación/i })
    );

    expect(await screen.findByRole("dialog")).toBeTruthy();
    expect(
      await screen.findByText(/Ubicación reportada manualmente/i)
    ).toBeTruthy();
  });

  it("muestra el mapa cuando existe ubicación de entrega", async () => {
    await renderPagina();

    fireEvent.click(
      await screen.findByRole("button", { name: /Ver ubicación/i })
    );

    await waitFor(() => {
      expect(document.querySelector("iframe")).toBeTruthy();
    });

    const src = document.querySelector("iframe")?.getAttribute("src") ?? "";
    expect(src).toContain("://www.google.com/maps");
    expect(src).toContain("4.6097,-74.0817");
  });

  it("muestra un aviso si el productor no compartió ubicación", async () => {
    mocks.obtenerEntregas.mockResolvedValue([
      { ...entregaTransito, latitud_actual: null, longitud_actual: null },
    ]);

    await renderPagina();

    fireEvent.click(
      await screen.findByRole("button", { name: /Ver ubicación/i })
    );

    expect(
      await screen.findByText(/no ha compartido la ubicación/i)
    ).toBeTruthy();
  });

  it("permite abrir el modal de calificación", async () => {
    await renderPagina();

    fireEvent.click(
      await screen.findByRole("button", { name: /Calificar entrega/i })
    );

    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(screen.getByText(/Califica de 1 a 5 estrellas/i)).toBeTruthy();
  });

  it("muestra validación cuando no se seleccionan estrellas", async () => {
    await renderPagina();

    fireEvent.click(
      await screen.findByRole("button", { name: /Calificar entrega/i })
    );

    fireEvent.click(
      screen.getByRole("button", { name: /Guardar calificación/i })
    );

    expect(await screen.findByText("Seleccione una calificación.")).toBeTruthy();
    expect(mocks.crearCalificacion).not.toHaveBeenCalled();
  });

  it("allows you to save a rating", async () => {
  await renderPagina();

  fireEvent.click(
    await screen.findByRole("button", { name: /Calificar entrega/i })
  );

  const dialog = screen.getByRole("dialog");
  const estrellas = within(dialog).getAllByText("★");

  fireEvent.click(estrellas[4]);

  const comentarioInput = within(dialog).getByPlaceholderText(
    /Cuéntanos cómo fue tu experiencia/i
  );

  fireEvent.change(comentarioInput, {
    target: { value: "Excelente calidad y entrega puntual" },
  });

  fireEvent.click(
    within(dialog).getByRole("button", {
      name: /Guardar calificación/i,
    })
  );

  await waitFor(() => {
    expect(mocks.crearCalificacion).toHaveBeenCalledTimes(1);

    expect(mocks.crearCalificacion).toHaveBeenCalledWith({
      reserva_id: 3,
      estrellas: 5,
      comentario: "Excelente calidad y entrega puntual",
    });
  });
});

  it("filters deliveries by pending and overdue status", async () => {
    const ayer = new Date();
    ayer.setDate(ayer.getDate() - 1);
    const fechaVencida = ayer.toISOString().split("T")[0];

    mocks.obtenerReservas.mockResolvedValue([
      ...reservasBase,
      {
        id: 5,
        comprador_id: 10,
        lote_id: 105,
        producto: "Arveja",
        productor: "Productor Cinco",
        productor_id: 24,
        cantidad: 40,
        precio_kg: 3000,
        fecha: fechaVencida,
        fecha_cosecha: fechaVencida,
        estado: "Pagada",
      },
    ]);

    await renderPagina();
    await screen.findByText("Arveja");

    const selectEstado = screen.getByRole("combobox");
    fireEvent.change(selectEstado, { target: { value: "vencida" } });

    expect(screen.getByText("Arveja")).toBeTruthy();
    expect(screen.queryByText("Tomate")).toBeNull();
  });
});